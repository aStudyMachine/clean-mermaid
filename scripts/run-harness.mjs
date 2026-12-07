import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { startHarnessServer } from "../tests/browser/serve.mjs";

// 仅开发期用：用无头 Chrome / Edge 跑 tests/browser 的验证页，把每页的检查结果读回来，
// 用退出码给出结论。验证页自己不汇总断言，以前只能开着页面读 window.__cm*Results；
// 这个脚本把「开页面、等结果、判对错」做成一条命令。目检观感仍要开 `npm run test:browser`。
//
// 用法：node scripts/run-harness.mjs [render|cache|pele …]      不传则三页都跑
// 浏览器可用环境变量 CHROME_PATH 指定；pele 页需要本机 Obsidian 1.15+（缺提取物时自动提取）。

const PAGES = {
	render: { done: "__cmDone", results: "__cmResults" },
	cache: { done: "__cmCacheDone", results: "__cmCacheResults" },
	pele: { done: "__cmPeleDone", results: "__cmPeleResults" },
};

const PAGE_TIMEOUT_MS = 180_000;

function findBrowser() {
	const candidates = process.env.CHROME_PATH ? [process.env.CHROME_PATH] : [];
	if (process.platform === "win32") {
		const roots = [process.env["PROGRAMFILES"], process.env["PROGRAMFILES(X86)"], process.env.LOCALAPPDATA].filter(
			Boolean,
		);
		for (const root of roots) {
			candidates.push(
				path.join(root, "Google", "Chrome", "Application", "chrome.exe"),
				path.join(root, "Microsoft", "Edge", "Application", "msedge.exe"),
			);
		}
	} else if (process.platform === "darwin") {
		candidates.push(
			"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
			"/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
		);
	} else {
		candidates.push("/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser", "/usr/bin/microsoft-edge");
	}
	return candidates.find((candidate) => existsSync(candidate));
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** 连到一个页面标签，拿到执行表达式的能力。 */
async function openSession(debugPort, url) {
	const response = await fetch(`http://127.0.0.1:${debugPort}/json/new?${encodeURIComponent(url)}`, {
		method: "PUT",
	});
	if (!response.ok) {
		throw new Error(`无法新建验证页标签：HTTP ${response.status}`);
	}
	const target = await response.json();
	const socket = new WebSocket(target.webSocketDebuggerUrl);
	const pending = new Map();
	let seq = 0;
	await new Promise((resolve, reject) => {
		socket.onopen = resolve;
		socket.onerror = () => reject(new Error("连不上浏览器的调试端口"));
	});
	socket.onmessage = ({ data }) => {
		const message = JSON.parse(data);
		const call = pending.get(message.id);
		if (!call) {
			return;
		}
		pending.delete(message.id);
		if (message.error) {
			call.reject(new Error(message.error.message));
		} else {
			call.resolve(message.result);
		}
	};
	const send = (method, params = {}) =>
		new Promise((resolve, reject) => {
			pending.set(++seq, { resolve, reject });
			socket.send(JSON.stringify({ id: seq, method, params }));
		});
	const evaluate = async (expression) => {
		const { result, exceptionDetails } = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
		if (exceptionDetails) {
			throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
		}
		return result.value;
	};
	return {
		target,
		evaluate,
		close: async () => {
			socket.close();
			await fetch(`http://127.0.0.1:${debugPort}/json/close/${target.id}`);
		},
	};
}

async function readPage(debugPort, name, url) {
	const page = PAGES[name];
	const session = await openSession(debugPort, url);
	try {
		const deadline = Date.now() + PAGE_TIMEOUT_MS;
		while (Date.now() < deadline) {
			// 页面还在加载时没有执行上下文，评估会抛错，等下一轮再读。
			let done;
			try {
				done = await session.evaluate(`window.${page.done}`);
			} catch {
				done = undefined;
			}
			if (done !== undefined && done !== null) {
				return {
					done,
					results: await session.evaluate(`window.${page.results} ?? null`),
					text: await session.evaluate(`document.getElementById("out")?.textContent ?? ""`),
				};
			}
			await sleep(200);
		}
		return { done: "timeout", results: null, text: "" };
	} finally {
		await session.close();
	}
}

async function main() {
	const requested = process.argv.slice(2).filter(Boolean);
	const unknown = requested.filter((name) => !(name in PAGES));
	if (unknown.length) {
		console.error(`未知验证页：${unknown.join("、")}，可选：${Object.keys(PAGES).join(" / ")}`);
		process.exit(2);
	}
	const names = requested.length ? requested : Object.keys(PAGES);
	const browser = findBrowser();
	if (!browser) {
		console.error("找不到 Chrome 或 Edge；可用环境变量 CHROME_PATH 指定浏览器路径。");
		process.exit(2);
	}

	console.log("构建验证页…");
	execFileSync(process.execPath, ["tests/browser/build.mjs", "verify"], { stdio: "inherit" });
	if (names.includes("pele") && !existsSync("tests/browser/obsidian-pele.min.js")) {
		execFileSync(process.execPath, ["scripts/extract-obsidian-pele.mjs"], { stdio: "inherit" });
	}

	const server = await startHarnessServer(0);
	await new Promise((resolve) => server.on("listening", resolve));
	const origin = `http://127.0.0.1:${server.address().port}`;

	const profile = mkdtempSync(path.join(tmpdir(), "clean-mermaid-harness-"));
	const child = spawn(
		browser,
		[
			"--headless=new",
			"--remote-debugging-port=0",
			`--user-data-dir=${profile}`,
			"--no-first-run",
			"--no-default-browser-check",
			"--disable-gpu",
			"--window-size=1280,1000",
			"about:blank",
		],
		{ stdio: "ignore" },
	);

	let failed = false;
	try {
		const portFile = path.join(profile, "DevToolsActivePort");
		for (let attempt = 0; attempt < 80 && !existsSync(portFile); attempt++) {
			await sleep(250);
		}
		if (!existsSync(portFile)) {
			throw new Error("浏览器没有写出 DevToolsActivePort，起不来无头实例");
		}
		const debugPort = readFileSync(portFile, "utf8").split(/\r?\n/)[0];

		for (const name of names) {
			console.log(`\n=== ${name}.html ===`);
			const outcome = await readPage(debugPort, name, `${origin}/${name}.html`);
			for (const row of Array.isArray(outcome.results) ? outcome.results : []) {
				console.log(JSON.stringify(row));
			}
			if (outcome.done === "failed") {
				console.log(`页面报错：${outcome.text}`);
			}
			// 验证页的约定：硬断言不过就以 failed 收尾；软检查把失败记成 pass:false 或 error。
			const bad =
				outcome.done !== true ||
				(Array.isArray(outcome.results) &&
					outcome.results.some((row) => row?.pass === false || Object.hasOwn(row ?? {}, "error")));
			console.log(bad ? "FAIL" : "PASS");
			failed = failed || bad;
		}
	} finally {
		child.kill();
		server.close();
		for (let attempt = 0; attempt < 20 && child.exitCode === null && child.signalCode === null; attempt++) {
			await sleep(250);
		}
		rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
	}
	process.exitCode = failed ? 1 : 0;
}

main().catch((error) => {
	console.error(error);
	process.exitCode = 1;
});
