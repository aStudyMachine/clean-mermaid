export type CaptureLanguage = "zh" | "en";

export interface CaptureDiagram {
	/** 决定文件名：`compare-<slug>-<lang>-<side>.png`。 */
	slug: string;
	/** 插件与原生渲染共用同一份源码，每种语言各一套。 */
	codes: Record<CaptureLanguage, string>;
}

export const CAPTURE_LANGUAGES = ["zh", "en"] as const;

/**
 * README 对比图选材口径 —— 改示例前先读。
 *
 * 1. **只留插件不吃亏的场面。** 读者看到的第一印象是「哪边被拉得更长」，不是「哪边排得更清楚」。
 *    实测 `flowchart TD` + 子图是插件的劣势面：ELK 给子图之间留的纵向间距比 Dagre 大，
 *    同一张两子图示例插件的长宽比只有 0.35–0.48，原生能到 0.63–0.68，缩略图高度差 400px 以上，
 *    看了只会觉得插件更松散。横向子图（`LR`）比例能对齐，但在两栏宽度下只有 50–80px 高，字看不清。
 * 2. **优先用判断节点多的图。** 这是插件唯一能明显赢的地方，而且机制可解释：原生把菱形
 *    固定画成正方形（边长 = 文字宽 + 高 + 2×padding），一行短标签就裹进一大片空白；插件按文字量
 *    等比贴着画（`src/decision-shape.ts`），省下来的纵向空间让整图更矮更紧凑。
 *    实测三分支判断、判断 + 并行分支这两类，插件两栏显示高度都比原生矮 20–70px。
 * 3. **场景按日常写作规模取**（6–8 个节点），不堆节点制造难度 —— 节点越密，ELK 的留白越显眼。
 *
 * 改文案时还要守住三处**不报错、只在成图里现形**的文法约束（判据是渲染出来的图，不是 `mermaid.parse`
 * 是否通过）：
 * - **状态图的状态名只能是一个词**：stateDiagram-v2 的词法 `/^(?:[^:\n\s\-\{]+)/i` 遇到空格或连字符
 *   会切 token 报错；确需多词只走 `state "Pending payment" as s1` 的引号别名形式。
 * - **ER 图的关系标签同样只能是一个词**：标签与实体名共用
 *   `[A-Za-z_\u00C0-\uFFFF][A-Za-z0-9\-_\[\]().,\u00C0-\uFFFF*]*`（不含空白），多写的词会被静默当成
 *   新实体画成孤立方框（曾因此画出名为 `with` 的框）—— 写 `tagged`，不要写 `tagged with`。
 * - **时序图的 `as` 是「id as 显示名」**：写反了不报错，而是让消息里引用的 id 找不到声明、被当成新
 *   参与者补出一条生命线（曾因此画出 4 条）。
 */
export const CAPTURE_DIAGRAMS: readonly CaptureDiagram[] = [
	{
		slug: "approval-flow",
		codes: {
			zh: `flowchart TD
  Start[提交入库申请] --> Audit{资质与目录齐全？}
  Audit -->|缺少材料| Fix[补充材料后重新提交]
  Audit -->|需人工复核| Manual[转交人工复核]
  Audit -->|通过| Notify[通知申请人并归档]
  Fix --> Audit
  Manual --> Notify
  Notify --> Close[关闭工单]`,
			en: `flowchart TD
  Start[Submit request] --> Audit{Complete?}
  Audit -->|Missing docs| Fix[Add documents and resubmit]
  Audit -->|Needs review| Manual[Escalate to manual review]
  Audit -->|Approved| Notify[Notify requester and archive]
  Fix --> Audit
  Manual --> Notify
  Notify --> Close[Close ticket]`,
		},
	},
	{
		slug: "sky-survey",
		codes: {
			zh: `flowchart TD
  Plan[制定观测计划] --> Weather{天气适合？}
  Weather -->|否| Reschedule[改期]
  Weather -->|是| Camera[校准相机]
  Weather -->|是| Telescope[调整望远镜]
  Camera --> Ready[联机检查]
  Telescope --> Ready
  Ready --> Capture[拍摄星野]
  Capture --> Focus[检查焦点]
  Capture --> Coverage[检查覆盖范围]
  Focus --> Report{质检通过？}
  Coverage --> Report
  Report -->|是| Archive[归档星图]
  Report -->|否| Adjust[调整参数]
  Adjust --> Capture`,
			en: `flowchart TD
  Plan[Plan the session] --> Weather{Weather OK?}
  Weather -->|No| Reschedule[Reschedule]
  Weather -->|Yes| Camera[Calibrate camera]
  Weather -->|Yes| Telescope[Align telescope]
  Camera --> Ready[Check link]
  Telescope --> Ready
  Ready --> Capture[Capture frames]
  Capture --> Focus[Check focus]
  Capture --> Coverage[Check coverage]
  Focus --> Report{Quality OK?}
  Coverage --> Report
  Report -->|Yes| Archive[Archive image]
  Report -->|No| Adjust[Adjust params]
  Adjust --> Capture`,
		},
	},
];
