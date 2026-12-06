import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));

/** 托管 tests/browser 下的验证页。`scripts/run-harness.mjs` 也会用它，在随机端口上起一份。 */
export function startHarnessServer(port = Number(process.env.PORT ?? 8787)) {
	return createServer(async (request, response) => {
		const url = request.url === "/" ? "/render.html" : (request.url ?? "/");
		const file = path.join(here, path.normalize(url).replace(/^([/\\])+/, ""));
		try {
			const data = await readFile(file);
			response.writeHead(200, {
				"Content-Type": file.endsWith(".js")
					? "text/javascript"
					: file.endsWith(".html")
						? "text/html"
						: "application/octet-stream",
			});
			response.end(data);
		} catch {
			response.writeHead(404);
			response.end("not found");
		}
	}).listen(port);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
	startHarnessServer().on("listening", function () {
		console.log(
			`harness: http://localhost:${this.address().port}/render.html, http://localhost:${this.address().port}/cache.html and http://localhost:${this.address().port}/pele.html`,
		);
	});
}
