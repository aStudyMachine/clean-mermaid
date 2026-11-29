export type CaptureLanguage = "zh" | "en";

export interface CaptureDiagram {
	/** 决定文件名：`compare-<slug>-<lang>-<side>.png`。 */
	slug: string;
	/** 插件与原生渲染共用同一份源码，每种语言各一套。 */
	codes: Record<CaptureLanguage, string>;
}

export const CAPTURE_LANGUAGES = ["zh", "en"] as const;

/**
 * README 对比图使用虚构场景，分别覆盖多分支汇合、跨子图连线和状态回路。
 * 状态图的多词名称用带引号的显示名和独立 ID，如 `state "Safe mode" as Safe`。
 */
export const CAPTURE_DIAGRAMS: readonly CaptureDiagram[] = [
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
  Plan[Plan survey] --> Weather{Clear skies?}
  Weather -->|No| Reschedule[Reschedule]
  Weather -->|Yes| Camera[Calibrate camera]
  Weather -->|Yes| Telescope[Aim telescope]
  Camera --> Ready[Check setup]
  Telescope --> Ready
  Ready --> Capture[Capture sky]
  Capture --> Focus[Check focus]
  Capture --> Coverage[Check coverage]
  Focus --> Report{Checks pass?}
  Coverage --> Report
  Report -->|Yes| Archive[Archive images]
  Report -->|No| Adjust[Adjust settings]
  Adjust --> Capture`,
		},
	},
	{
		slug: "map-digitization",
		codes: {
			zh: `flowchart TD
  subgraph Intake[采集]
    Select[领取地图] --> Scan[扫描原件]
    Scan --> Crop[裁切图像]
  end
  subgraph Review[校验]
    Image[检查画质] --> Approval[确认入库]
    Catalog[核对目录] --> Approval
  end
  subgraph Library[发布]
    Master[保存母版] --> Viewer[上线阅览]
    Index[生成索引] --> Viewer
  end
  Select --> Catalog
  Crop --> Image
  Image -.->|重扫| Scan
  Catalog -.->|补录| Select
  Approval --> Master
  Approval --> Index`,
			en: `flowchart TD
  subgraph Intake[Capture]
    Select[Pick a map] --> Scan[Scan original]
    Scan --> Crop[Crop image]
  end
  subgraph Review[Review]
    Image[Check image] --> Approval[Approve map]
    Catalog[Check catalog] --> Approval
  end
  subgraph Library[Publish]
    Master[Save master] --> Viewer[Publish map]
    Index[Build index] --> Viewer
  end
  Select --> Catalog
  Crop --> Image
  Image -.->|Rescan| Scan
  Catalog -.->|Add details| Select
  Approval --> Master
  Approval --> Index`,
		},
	},
	{
		slug: "greenhouse-control",
		codes: {
			zh: `stateDiagram-v2
  state "待机" as Idle
  state "采样" as Sample
  state "灌溉" as Water
  state "通风" as Vent
  state "告警" as Alarm
  state "保护模式" as Safe
  state "自检" as Check
  [*] --> Idle
  Idle --> Sample : 定时触发
  Sample --> Idle : 环境正常
  Sample --> Water : 土壤过干
  Sample --> Vent : 温度过高
  Water --> Sample : 灌溉完毕
  Vent --> Sample : 温度回落
  Sample --> Alarm : 探头离线
  Water --> Alarm : 水流中断
  Vent --> Alarm : 风机故障
  Alarm --> Safe : 暂停控制
  Safe --> Check : 人工复位
  Check --> Safe : 自检失败
  Check --> Idle : 自检通过`,
			en: `stateDiagram-v2
  state "Idle" as Idle
  state "Sampling" as Sample
  state "Watering" as Water
  state "Venting" as Vent
  state "Alarm" as Alarm
  state "Safe mode" as Safe
  state "Self-test" as Check
  [*] --> Idle
  Idle --> Sample : Timer
  Sample --> Idle : All clear
  Sample --> Water : Dry soil
  Sample --> Vent : High heat
  Water --> Sample : Cycle ends
  Vent --> Sample : Cool again
  Sample --> Alarm : Sensor offline
  Water --> Alarm : No flow
  Vent --> Alarm : Fan fault
  Alarm --> Safe : Halt control
  Safe --> Check : Manual reset
  Check --> Safe : Failed
  Check --> Idle : Passed`,
		},
	},
];
