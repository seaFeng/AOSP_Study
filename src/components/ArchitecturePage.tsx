import { useEffect, useRef, useState } from "react";
import { Callout, SectionHead } from "../lessonKit";
import { Chip, CodeBlock, Reveal, useReducedMotion, useScramble } from "../lib";
import { ThemeToggle } from "./Chrome";

const PAGE_ANCHORS = [
  ["arch-stack", "总览"],
  ["arch-layers", "逐层解剖"],
  ["arch-journey", "纵向旅程"],
  ["arch-components", "系统组件"],
  ["arch-treble", "Treble"],
  ["arch-mainline", "Mainline"],
  ["arch-gki", "GKI"],
  ["arch-device", "上机验证"],
  ["arch-faq", "FAQ"],
] as const;

/* ================= 五层数据 ================= */

type Layer = {
  id: string;
  name: string;
  en: string;
  color: string;
  role: string;
  comps: string[];
  srcs: string[];
  boundary: string | null;
  lang: string;
};

const LAYERS: Layer[] = [
  {
    id: "apps",
    name: "应用层",
    en: "Apps",
    color: "rose",
    role: "用户的起点。系统应用与第三方应用地位平等——都只能通过框架层的公开 API 访问系统能力，谁也没有特权通道。",
    comps: ["Settings", "SystemUI", "Launcher3", "Phone / 短信", "Camera", "第三方应用"],
    srcs: ["packages/apps/", "packages/providers/", "packages/services/"],
    boundary: "Java API（经 Binder 调进 system_server）",
    lang: "Java / Kotlin",
  },
  {
    id: "framework",
    name: "Java API 框架层",
    en: "Java API Framework",
    color: "amber",
    role: "系统的指挥中心：一百多个系统服务集中运行在 system_server 进程里，应用的一切「系统能力」都是它们经 Binder 提供的投影。",
    comps: ["ActivityManager", "WindowManager", "PackageManager", "Content Providers", "View System", "NotificationManager", "InputManager", "JobScheduler"],
    srcs: ["frameworks/base/core/", "frameworks/base/services/", "frameworks/base/media/"],
    boundary: "JNI（进入 Native 世界的海关）",
    lang: "Java（+ 少量 native）",
  },
  {
    id: "native",
    name: "Native C++ 库 · ART 运行时",
    en: "Native C++ Libraries & Android Runtime",
    color: "cyan",
    role: "一个世界，两位主角：Native 库提供最底层的图形、媒体、数据库能力；ART 则是 Java 代码的执行引擎——解释、JIT、AOT 三级火力加并发 GC。",
    comps: ["bionic（libc）", "Skia / OpenGL ES / Vulkan", "SQLite", "Media Framework", "libbinder", "ART · dex2oat · JIT · GC"],
    srcs: ["bionic/", "external/", "art/", "frameworks/native/"],
    boundary: "HIDL / AIDL（经 hwbinder 调 HAL 服务）",
    lang: "C / C++ / Rust",
  },
  {
    id: "hal",
    name: "硬件抽象层",
    en: "Hardware Abstraction Layer (HAL)",
    color: "green",
    role: "框架与硬件之间的冻结契约：把千差万别的厂商驱动封装成标准接口。Treble 之后 HAL 运行在独立进程，系统升级不再强迫厂商重写驱动。",
    comps: ["Camera HAL", "Audio HAL", "Graphics Composer", "Sensors HAL", "Bluetooth HAL", "Fingerprint HAL"],
    srcs: ["hardware/interfaces/", "hardware/libhardware/", "vendor/<oem>/"],
    boundary: "syscall / ioctl（经设备节点进入内核）",
    lang: "C / C++（厂商实现）",
  },
  {
    id: "kernel",
    name: "Linux 内核",
    en: "Linux Kernel",
    color: "steel",
    role: "一切的地基：进程调度、内存管理、安全模型，以及显示、相机、Binder 等全部驱动。Android 在这里加了自己的一组「私货」，如今大多已并入主线。",
    comps: ["Display 驱动", "Camera 驱动", "Binder 驱动", "memfd / dma-heap", "GPU 驱动", "电源管理"],
    srcs: ["kernel/common/", "kernel/build.config"],
    boundary: null,
    lang: "C",
  },
];

const COLOR_CLS: Record<string, { text: string; border: string; bg: string; dot: string }> = {
  rose: { text: "text-rose", border: "border-rose/45", bg: "bg-rose/[0.06]", dot: "bg-rose" },
  amber: { text: "text-amber", border: "border-amber/45", bg: "bg-amber/[0.06]", dot: "bg-amber" },
  cyan: { text: "text-cyan", border: "border-cyan/45", bg: "bg-cyan/[0.06]", dot: "bg-cyan" },
  green: { text: "text-droid", border: "border-droid/45", bg: "bg-droid/[0.06]", dot: "bg-droid" },
  steel: { text: "text-ink", border: "border-edge2", bg: "bg-pane2/70", dot: "bg-edge2" },
};

const BOUNDARIES = [
  { from: "apps", label: "Java API · Binder IPC" },
  { from: "framework", label: "JNI" },
  { from: "native", label: "HIDL / AIDL · hwbinder" },
  { from: "hal", label: "syscall · ioctl · 设备节点" },
];

/* ================= 交互：五层解剖 ================= */

function LayerStack() {
  const [sel, setSel] = useState("framework");
  const layer = LAYERS.find((l) => l.id === sel)!;
  const c = COLOR_CLS[layer.color];

  return (
    <div className="rounded-xl border border-edge bg-pane/70 overflow-hidden">
      <div className="px-5 h-11 border-b border-edge bg-pane2/60 flex items-center gap-2">
        <span className="font-mono text-[11px] text-dim"><span className="text-droid">$</span> android --layers · 点击任意一层解剖</span>
        <span className="ml-auto flex items-center gap-1.5 font-mono text-[10px] text-droid">
          <span className="live-dot inline-block w-1.5 h-1.5 rounded-full bg-droid" />
          LIVE
        </span>
      </div>

      {/* stack */}
      <div className="p-5 sm:p-6">
        <div className="space-y-0">
          {LAYERS.map((l, i) => {
            const lc = COLOR_CLS[l.color];
            const on = sel === l.id;
            const boundary = i < LAYERS.length - 1 ? BOUNDARIES[i] : null;
            return (
              <div key={l.id}>
                <button
                  onClick={() => setSel(l.id)}
                  aria-pressed={on}
                  className={`w-full rounded-lg border-2 px-4 py-3 flex items-center gap-3.5 text-left transition-all duration-300 ${
                    on ? `${lc.border} ${lc.bg} translate-x-1 shadow-[0_10px_30px_-14px_rgba(0,0,0,0.6)]` : "border-edge bg-abyss/50 opacity-75 hover:opacity-100 hover:border-edge2"
                  }`}
                >
                  <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${lc.dot} ${on ? "live-dot" : ""}`} />
                  <span className="min-w-0 flex-1">
                    <span className={`block font-display font-bold text-[14px] sm:text-[15px] leading-tight ${on ? lc.text : "text-ink"}`}>{l.name}</span>
                    <span className="block font-mono text-[10px] tracking-wider text-faint uppercase truncate">{l.en}</span>
                  </span>
                  <span className={`hidden sm:block font-mono text-[10px] px-2 py-0.5 rounded border ${on ? `${lc.text} ${lc.border}` : "text-faint border-edge"}`}>{l.lang}</span>
                </button>
                {boundary && (
                  <div className="flex items-center gap-2 py-1 pl-6" aria-hidden>
                    <svg width="12" height="14" viewBox="0 0 12 14" fill="none" className="text-faint/70 shrink-0">
                      <path d="M6 1v9m0 0-3.5-3.5M6 10l3.5-3.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    <span className="font-mono text-[10px] tracking-wide text-faint">{boundary.label}</span>
                    <span className="h-px flex-1 bg-edge/70" />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* detail */}
      <div key={sel} className={`panel-in border-t border-edge ${c.bg} px-5 sm:px-6 py-5`}>
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className={`font-display font-bold text-lg ${c.text}`}>{layer.name}</span>
          <span className="font-mono text-[10.5px] tracking-[0.2em] text-faint uppercase">{layer.en}</span>
        </div>
        <p className="mt-2.5 text-[13px] leading-[1.85] text-dim">{layer.role}</p>
        <p className="mt-4 font-mono text-[10.5px] tracking-[0.22em] text-faint uppercase">这一层住着</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {layer.comps.map((x) => (
            <span key={x} className={`font-mono text-[11px] px-2 py-1 rounded border ${c.border} ${c.text} bg-abyss/50`}>{x}</span>
          ))}
        </div>
        <div className="mt-4 grid sm:grid-cols-2 gap-3">
          <div>
            <p className="font-mono text-[10.5px] tracking-[0.22em] text-faint uppercase mb-2">源码目录</p>
            <div className="space-y-1.5">
              {layer.srcs.map((s) => (
                <code key={s} className="block font-mono text-[11.5px] px-2.5 py-1.5 rounded bg-abyss border border-edge text-cyan/90">{s}</code>
              ))}
            </div>
          </div>
          <div>
            <p className="font-mono text-[10.5px] tracking-[0.22em] text-faint uppercase mb-2">{layer.boundary ? "向下的边界" : "到底了"}</p>
            <p className={`text-[12.5px] leading-[1.8] ${layer.boundary ? "text-dim" : "text-faint"}`}>
              {layer.boundary ?? "再往下就是硅片了——内核是与硬件对话的最后一层软件。"}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ================= 纵向旅程 ================= */

type JourneyStep = { name: string; zone: "kernel" | "native" | "app" | "framework"; where: string; desc: string };
const JOURNEY: JourneyStep[] = [
  { name: "指尖触碰屏幕", zone: "kernel", where: "Linux 内核 · input 驱动", desc: "触摸控制器触发中断，内核驱动把原始信号翻译成 evdev 事件，写进 /dev/input/eventX——软件世界从这条设备节点开始。" },
  { name: "InputReader 读出", zone: "native", where: "Native C++ · inputflinger", desc: "system_server 进程里的 InputReader 线程持续轮询 /dev/input，把事件加工成带坐标、压力、时间戳的 NotifyArgs。" },
  { name: "InputDispatcher 派发", zone: "native", where: "Native C++ · inputflinger", desc: "Dispatcher 查清焦点窗口，经 input channel 把事件推进目标应用进程。超过 5 秒没人回应，就是那条著名的 ANR。" },
  { name: "应用的 View 树", zone: "app", where: "应用层 · 你的代码", desc: "ViewRootImpl 收到事件交给 DecorView：Activity → ViewGroup 逐层向下分发，直到某个 View 的 onTouch / onClick 把它消费掉。" },
  { name: "绘制回屏幕", zone: "framework", where: "框架 + Native · 渲染管线", desc: "处理器触发 invalidate：RenderThread 录制绘制 → Buffer 入队 → SurfaceFlinger 合成 → 显示控制器上屏。按钮高亮，闭环完成。" },
];
const ZONE_CLS: Record<JourneyStep["zone"], string> = {
  kernel: "text-rose border-rose/40 bg-rose/[0.07]",
  native: "text-cyan border-cyan/40 bg-cyan/[0.07]",
  app: "text-droid border-droid/40 bg-droid/[0.07]",
  framework: "text-amber border-amber/40 bg-amber/[0.07]",
};

function JourneyPlayer() {
  const reduced = useReducedMotion();
  const [cur, setCur] = useState(0);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (!playing) return;
    if (cur >= JOURNEY.length - 1) { setPlaying(false); return; }
    const t = window.setTimeout(() => setCur((c) => c + 1), 1800);
    return () => window.clearTimeout(t);
  }, [playing, cur]);
  const play = () => {
    if (reduced) { setCur(JOURNEY.length - 1); return; }
    setCur(0);
    setPlaying(true);
  };
  const s = JOURNEY[cur];
  return (
    <div className="rounded-lg border border-edge bg-pane overflow-hidden">
      <div className="flex items-center justify-between px-5 h-12 border-b border-edge bg-pane2/60">
        <span className="font-mono text-[11.5px] text-dim"><span className="text-droid">$</span> touch --trace-vertical</span>
        <div className="flex items-center gap-2">
          {playing && <span className="hidden sm:flex items-center gap-1.5 font-mono text-[10.5px] text-amber"><span className="live-dot inline-block w-1.5 h-1.5 rounded-full bg-amber" />旅程中</span>}
          <button onClick={play} className="font-mono text-[11.5px] px-3 py-1.5 rounded border border-droid/40 bg-droid/[0.08] text-droid hover:bg-droid/[0.15] transition-colors duration-200 flex items-center gap-1.5">
            <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15l13-7.5L7 4.5Z" /></svg>
            {reduced ? "直接到终点" : cur === JOURNEY.length - 1 && !playing ? "重新走一遍" : "走一遍触摸旅程"}
          </button>
        </div>
      </div>
      <div className="p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-2">
          {JOURNEY.map((x, i) => (
            <span key={x.name} className="flex items-center gap-2">
              <button onClick={() => { setPlaying(false); setCur(i); }} className={`font-mono text-[11px] px-3 py-1.5 rounded-lg border transition-all duration-300 ${i === cur ? "border-droid/60 bg-droid/[0.1] text-droid" : i < cur ? "border-edge text-dim" : "border-edge text-faint hover:text-dim"}`}>
                {i + 1}
              </button>
              {i < JOURNEY.length - 1 && (
                <svg width="18" height="10" viewBox="0 0 22 12" fill="none" className={`transition-colors duration-300 ${i < cur ? "text-droid/70" : "text-edge2"}`}>
                  <path d="M1 6h18m-5-5 5 5-5 5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              )}
            </span>
          ))}
        </div>
        <div key={cur} className="panel-in mt-5 rounded-lg border border-edge bg-abyss/60 px-5 py-4">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <span className="font-display font-bold text-[15.5px] text-ink">{s.name}</span>
            <span className={`font-mono text-[10.5px] px-2 py-0.5 rounded border ${ZONE_CLS[s.zone]}`}>{s.where}</span>
          </div>
          <p className="mt-2.5 text-[13px] leading-[1.85] text-dim">{s.desc}</p>
        </div>
        <p className="mt-3 font-mono text-[11px] text-faint">一次点击纵贯五层中的四层——这正是「架构」这个词的实体含义。</p>
      </div>
    </div>
  );
}

/* ================= Treble OTA 模拟 ================= */

type TrebleMode = "before" | "after";
const TREBLE_BLOCKS: { id: string; name: string; owner: string; zone: "system" | "vendor" | "kernel" }[] = [
  { id: "apps", name: "Apps + Java Framework", owner: "Google 维护", zone: "system" },
  { id: "hal", name: "HAL 实现", owner: "厂商维护", zone: "vendor" },
  { id: "kernel", name: "内核与驱动", owner: "厂商 / 芯片商", zone: "kernel" },
];

function TrebleSim() {
  const reduced = useReducedMotion();
  const [mode, setMode] = useState<TrebleMode>("after");
  const [phase, setPhase] = useState<"idle" | "flashing" | "done">("idle");
  const timers = useRef<number[]>([]);

  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);

  const touched = (zone: string) =>
    phase !== "idle" && (mode === "before" ? true : zone === "system");

  const run = () => {
    timers.current.forEach((t) => window.clearTimeout(t));
    setPhase("flashing");
    timers.current.push(
      window.setTimeout(() => setPhase("done"), reduced ? 100 : 1900)
    );
  };

  return (
    <div className="rounded-lg border border-edge bg-pane overflow-hidden">
      <div className="px-5 py-4 border-b border-edge bg-pane2/50 flex flex-wrap items-center gap-2">
        <span className="font-mono text-[10.5px] tracking-[0.2em] text-faint uppercase mr-1">时代</span>
        {(["before", "after"] as TrebleMode[]).map((m) => (
          <button key={m} onClick={() => { setMode(m); setPhase("idle"); }} className={`font-mono text-[12px] px-3 py-1.5 rounded border transition-all duration-200 ${mode === m ? "border-droid/50 bg-droid/[0.1] text-droid" : "border-edge text-faint hover:text-dim hover:border-edge2"}`}>
            {m === "before" ? "Treble 之前（≤7.x）" : "Treble 之后（8.0+）"}
          </button>
        ))}
        <button onClick={run} className="ml-auto font-mono text-[11.5px] px-3 py-1.5 rounded border border-amber/40 bg-amber/[0.08] text-amber hover:bg-amber/[0.15] transition-colors duration-200">
          {phase === "flashing" ? "刷机中…" : "模拟一次系统 OTA"}
        </button>
      </div>
      <div className="p-5 sm:p-6 space-y-3">
        {TREBLE_BLOCKS.map((b) => {
          const hit = touched(b.zone);
          const safe = mode === "after" && b.zone === "system";
          return (
            <div
              key={b.id}
              className={`rounded-lg border-2 px-5 py-4 flex flex-wrap items-center gap-3 transition-all duration-500 ${
                hit
                  ? safe
                    ? "border-droid bg-droid/[0.1] boot-active-node"
                    : "border-rose bg-rose/[0.08]"
                  : "border-edge bg-abyss/50"
              }`}
            >
              <span className={`font-display font-bold text-[14.5px] ${hit ? (safe ? "text-droid" : "text-rose") : "text-ink"}`}>{b.name}</span>
              <span className="font-mono text-[10.5px] text-faint">{b.owner}</span>
              <span className={`ml-auto font-mono text-[10.5px] px-2 py-0.5 rounded border transition-colors duration-300 ${
                phase === "idle" ? "text-faint border-edge" : hit ? (safe ? "text-droid border-droid/50" : "text-rose border-rose/50") : "text-droid border-droid/50"
              }`}>
                {phase === "idle" ? "待命" : hit ? (safe ? "OTA 重写 · 厂商无感" : "被迫重新适配！") : "保持不动"}
              </span>
            </div>
          );
        })}
        <p key={`${mode}-${phase}`} className="panel-in pt-1 text-[13px] leading-[1.85] text-dim">
          {phase === "idle"
            ? mode === "before"
              ? "Treble 之前，HAL 以库的形式编进框架——系统分区一更新，厂商的全部 HAL 都要跟着重新适配。这就是当年「系统升级按年算」的根源。"
              : "Treble 在框架与 HAL 之间冻结了一条 Vendor Interface：系统 OTA 只重写系统分区，vendor 分区原样保留。点「模拟一次系统 OTA」看差异。"
            : phase === "flashing"
              ? "正在写入……"
              : mode === "before"
                ? "旧时代：一次系统更新波及所有层。厂商必须重写并重新验证 HAL——升级周期以「年」计。"
                : "Treble 时代：OTA 只碰系统分区。HAL 与内核留在 vendor 分区原地不动——升级周期缩短到「月」级，安全补丁甚至能按周推送。"}
        </p>
      </div>
    </div>
  );
}

/* ================= 静态数据 ================= */

const COMPONENT_GROUPS = [
  {
    name: "连接",
    tone: "text-cyan",
    items: ["蜂窝 / RIL", "Wi-Fi", "蓝牙", "NFC", "GPS / GNSS"],
    desc: "从基带到天线的整条链路：RIL 与基带处理器对话，上层经 ConnectivityService 统一调度网络切换。",
  },
  {
    name: "图形与显示",
    tone: "text-droid",
    items: ["SurfaceFlinger", "HWUI / RenderThread", "OpenGL ES / Vulkan", "HWC 硬件合成"],
    desc: "应用的每一帧都经 SurfaceFlinger 合成后交给显示控制器——详见「图形合成」子系统深度章节。",
  },
  {
    name: "媒体",
    tone: "text-amber",
    items: ["Media Framework", "Codec2 / Stagefright", "AudioFlinger", "DRM"],
    desc: "编解码器多数运行在独立沙箱进程里（MediaCodec），一个解码器崩溃拖不垮系统。",
  },
  {
    name: "安全",
    tone: "text-rose",
    items: ["SELinux", "Keystore / KeyMint", "Verified Boot", "沙箱与权限"],
    desc: "纵深防御：内核强制访问控制 + 硬件密钥库 + 启动链校验，任何一层都不是唯一防线。",
  },
];

const MAINLINE_MODULES: [string, string, string][] = [
  ["com.android.art", "ART 运行时", "JIT / AOT / GC 策略可独立演进"],
  ["com.android.runtime", "bionic（libc）", "C 库与安全修复热更新"],
  ["com.android.tethering", "网络共享协议栈", "Wi-Fi / USB 共享逻辑"],
  ["com.android.wifi", "Wi-Fi 框架", "新标准支持不必等整机 OTA"],
  ["com.android.media", "媒体框架与编解码", "Codec2 组件独立升级"],
  ["com.android.permission", "权限控制器 UI", "隐私面板随时改版"],
  ["com.android.conscrypt", "TLS / SSL", "密码学漏洞可以周级修复"],
  ["com.android.adbd", "adb 守护进程", "调试通道本身也可更新"],
];

const DEVICE_CMDS: { title: string; code: string; note?: string }[] = [
  { title: "应用层 · 看这一层装着谁", code: "adb shell pm list packages | head -20\nadb shell pm path com.android.settings" },
  { title: "框架层 · 系统服务注册表", code: "adb shell service list | head -20\nadb shell dumpsys activity | head" },
  { title: "运行时 · Mainline 模块清单", code: "adb shell ls /apex\n# com.android.art · com.android.runtime …", note: "每个目录就是一个可独立更新的 APEX" },
  { title: "HAL 层 · 黄页普查", code: "adb shell lshal | head -30" },
  { title: "内核层 · 版本与配置", code: "adb shell uname -a\nadb shell zcat /proc/config.gz | head" },
];

const ARCH_FAQS = [
  { q: "Settings、SystemUI 这些系统应用属于哪一层？", a: "应用层。它们的特殊只在于源码随 AOSP 分发、使用了很多内部 API——但从架构纪律上讲，它们和第三方应用一样，只能通过框架层的服务获取能力，没有直通内核的特权。" },
  { q: "ART 明明是 C++ 写的，为什么单独成块而不并入 Native 库？", a: "因为它提供的不是「库」，而是一个托管执行环境：自己的堆、GC、线程模型与字节码格式。Java 代码运行在它之上，Native 库运行在操作系统之上——两者的关系是平行的两个世界，官方图把它们画在同一层、不同区块。" },
  { q: "Binder 和 hwbinder 是两套不同的东西吗？", a: "同一个内核驱动，两个设备节点（/dev/binder 与 /dev/hwbinder），两个独立的 ServiceManager。分开是为了让「应用↔框架」和「框架↔HAL」两种流量互不干扰：HAL 服务再怎么繁忙，也占不了系统服务的通道。" },
  { q: "vendor 代码可以直接调用框架 API 吗？", a: "不能。vendor 只能通过 HAL 接口被框架调用（方向是单向的）；它依赖的系统库被限制在 VNDK 快照内。这是 Treble 的核心纪律——边界两边各自演进，互不绑架。" },
  { q: "APEX 更新和普通应用更新是一回事吗？", a: "不是。普通应用更新换的是 /data 里的 APK；APEX 更新换的是系统分区里的模块容器，需要重启激活，受 Verified Boot 签名保护，还能被 OTA 整体回滚——它是「系统组件」级别的更新通道。" },
];

/* ================= 顶栏 ================= */

function TopBar() {
  const [active, setActive] = useState("");
  const reduced = useReducedMotion();
  useEffect(() => {
    const ids = PAGE_ANCHORS.map(([id]) => id);
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive(e.target.id);
      },
      { rootMargin: "-20% 0px -70% 0px" }
    );
    ids.forEach((id) => {
      const el = document.getElementById(id);
      if (el) io.observe(el);
    });
    return () => io.disconnect();
  }, []);
  const jump = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
  };
  return (
    <header className="sticky top-0 z-[100] border-b border-edge bg-abyss/88 backdrop-blur-md">
      <div className="mx-auto max-w-6xl px-5 lg:px-8 h-16 flex items-center gap-4">
        <a href="#/" className="group flex items-center gap-2 font-mono text-[12px] text-dim hover:text-droid transition-colors duration-200 shrink-0">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" className="transition-transform duration-300 group-hover:-translate-x-1">
            <path d="M19 12H5m6-6-6 6 6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          返回首页
        </a>
        <nav className="hidden lg:flex items-center gap-5 ml-4 overflow-x-auto" aria-label="专题页内导航">
          {PAGE_ANCHORS.map(([id, label]) => (
            <button key={id} onClick={() => jump(id)} className={`font-mono text-[11.5px] whitespace-nowrap transition-colors duration-200 link-underline ${active === id ? "text-droid" : "text-dim hover:text-ink"}`}>
              {label}
            </button>
          ))}
        </nav>
        <div className="ml-auto">
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}

/* ================= 页面 ================= */

export function ArchitecturePage() {
  const kicker = useScramble("ANDROID SYSTEM ARCHITECTURE", 20);
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "auto" });
  }, []);

  return (
    <div className="relative min-h-screen bg-abyss text-ink font-body">
      <div className="fixed inset-0 z-0 pointer-events-none" aria-hidden>
        <div className="absolute inset-0 bg-grid" />
        <div className="absolute -top-40 left-0 w-[560px] h-[560px] rounded-full bg-amber/[0.05] blur-[130px]" />
        <div className="absolute bottom-0 right-0 w-[520px] h-[520px] rounded-full bg-cyan/[0.05] blur-[130px]" />
      </div>
      <div className="relative z-10">
        <TopBar />

        <main className="mx-auto max-w-6xl px-5 lg:px-8">
          {/* hero：图即主角 */}
          <section className="pt-14 lg:pt-20 pb-12 grid lg:grid-cols-[0.95fr_1.05fr] gap-10 lg:gap-12 items-start">
            <div className="lg:sticky lg:top-24">
              <p className="font-mono text-[11px] sm:text-[12px] tracking-[0.34em] text-droid uppercase min-h-[18px]">
                <span className="text-faint mr-2">//</span>
                {kicker}
              </p>
              <h1 className="mt-5 font-display font-bold text-4xl sm:text-5xl lg:text-[3.5rem] leading-[1.08] tracking-tight text-ink">
                架构概览<span className="text-droid">：</span>
                <br />
                Android 的<span className="text-droid">五层塔</span>
              </h1>
              <p className="mt-6 max-w-xl text-[15px] leading-[1.9] text-dim">
                每个学 Android 的人都见过那张官方架构图，但很少有人能回答：<span className="text-ink font-medium">每一层住着谁、用什么语言、跨层要遵守什么规则</span>。
                这份专题把五层塔拆开摆平——点一层看一层，再跟一次触摸事件纵贯全塔。
              </p>
              <div className="mt-7 flex flex-wrap gap-2">
                <Chip tone="green">5 个层</Chip>
                <Chip tone="amber">4 道跨层边界</Chip>
                <Chip tone="cyan">官方图 · source.android.com</Chip>
              </div>
              <div className="mt-8 hidden lg:grid grid-cols-3 gap-3 max-w-md">
                {[
                  ["Treble", "冻结的 HAL 边界"],
                  ["Mainline", "可更新的系统组件"],
                  ["GKI", "内核也分层"],
                ].map(([t, d]) => (
                  <div key={t} className="rounded-lg border border-edge bg-pane/60 px-3.5 py-3">
                    <p className="font-display font-bold text-[13px] text-ink">{t}</p>
                    <p className="mt-1 text-[11px] leading-relaxed text-faint">{d}</p>
                  </div>
                ))}
              </div>
            </div>
            <Reveal delay={120}>
              <LayerStack />
            </Reveal>
          </section>

          <div className="space-y-20 pb-24">
            {/* A-01 逐层解剖 */}
            <section id="arch-layers" className="scroll-mt-24">
              <SectionHead no="A-01" title="逐层解剖：谁住在哪里" />
              <p className="text-[14px] leading-[1.9] text-dim mb-6">
                五层之间隔着四道边界，每道边界有自己的<span className="text-ink font-medium">通行语言</span>。记住「哪一层说什么话」，读源码时就不会迷路：
              </p>
              <div className="grid md:grid-cols-2 gap-4">
                {BOUNDARIES.map((b, i) => {
                  const upper = LAYERS[i];
                  const lower = LAYERS[i + 1];
                  return (
                    <Reveal key={b.from} delay={i * 70}>
                      <div className="h-full rounded-lg border border-edge bg-pane p-5 transition-all duration-300 hover:border-edge2 hover:-translate-y-[2px]">
                        <div className="flex items-center gap-2 font-mono text-[11px] text-faint">
                          <span className={`w-2 h-2 rounded-full ${COLOR_CLS[upper.color].dot}`} />
                          {upper.en}
                          <svg width="12" height="14" viewBox="0 0 12 14" fill="none" className="text-droid/70">
                            <path d="M6 1v9m0 0-3.5-3.5M6 10l3.5-3.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                          <span className={`w-2 h-2 rounded-full ${COLOR_CLS[lower.color].dot}`} />
                          {lower.en}
                        </div>
                        <p className={`mt-3 font-display font-bold text-[15px] ${COLOR_CLS[upper.color].text}`}>{b.label}</p>
                        <p className="mt-2 text-[12.5px] leading-[1.8] text-dim">
                          {i === 0 && "应用的一切请求都经这条通道进入 system_server：同步调用、死亡通知、对象传递一次完成。"}
                          {i === 1 && "Java 世界进入 Native 世界的海关：每次跨界都有登记（局部引用）与开销，敏感路径要批量过桥。"}
                          {i === 2 && "框架调硬件服务的专用通道：独立设备节点、独立注册表，与应用的 Binder 流量互不干扰。"}
                          {i === 3 && "软件的最后一跳：HAL 打开 /dev 下的设备节点，用 ioctl 与驱动约定的命令码对话。"}
                        </p>
                      </div>
                    </Reveal>
                  );
                })}
              </div>
              <div className="mt-5">
                <Callout tone="note" title="为什么要分这么多层">
                  分层的意义不在画框，而在<span className="text-ink font-medium">替换的自由</span>：应用可以换、框架可以升、HAL 可以重实现、内核可以打补丁——只要边界协议不变，任何一层都能独立演进。Treble、Mainline、GKI 都是沿着这条逻辑继续切分的结果。
                </Callout>
              </div>
            </section>

            {/* A-02 纵向旅程 */}
            <section id="arch-journey" className="scroll-mt-24">
              <SectionHead no="A-02" title="纵向旅程：一次点击穿过五层塔" />
              <p className="text-[14px] leading-[1.9] text-dim mb-6">
                架构图是横着看的，事件是竖着走的。点「走一遍触摸旅程」，看一个点击如何从屏幕玻璃一路打到内核，再带着画面回来：
              </p>
              <Reveal delay={100}>
                <JourneyPlayer />
              </Reveal>
            </section>

            {/* A-03 系统组件 */}
            <section id="arch-components" className="scroll-mt-24">
              <SectionHead no="A-03" title="系统组件：横跨各层的能力束" />
              <p className="text-[14px] leading-[1.9] text-dim mb-6">
                除了垂直分层，官方图右侧还画了四束<span className="text-ink font-medium">横切能力</span>——每一束都同时穿过好几层：
              </p>
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {COMPONENT_GROUPS.map((g, i) => (
                  <Reveal key={g.name} delay={i * 70}>
                    <div className="h-full rounded-lg border border-edge bg-pane p-5 transition-all duration-300 hover:border-edge2 hover:-translate-y-[2px]">
                      <p className={`font-display font-bold text-[15.5px] ${g.tone}`}>{g.name}</p>
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {g.items.map((x) => (
                          <span key={x} className="font-mono text-[10.5px] px-2 py-0.5 rounded border border-edge text-dim">{x}</span>
                        ))}
                      </div>
                      <p className="mt-3 text-[12px] leading-[1.75] text-dim">{g.desc}</p>
                    </div>
                  </Reveal>
                ))}
              </div>
            </section>

            {/* A-04 Treble */}
            <section id="arch-treble" className="scroll-mt-24">
              <SectionHead no="A-04" title="Treble：在五层塔中间划一条线" />
              <p className="text-[14px] leading-[1.9] text-dim mb-6">
                Android 8.0 的 Project Treble 把塔从 HAL 处<span className="text-ink font-medium">拦腰切开</span>：上半截系统分区由 Google 负责，下半截 vendor 分区由厂商负责，中间是冻结的 Vendor Interface（VNDK）。切换时代，模拟一次 OTA 看差异：
              </p>
              <Reveal delay={100}>
                <TrebleSim />
              </Reveal>
              <div className="mt-5">
                <Callout tone="tip" title="怎么在源码里找到这条线">
                  边界两侧各有各的目录：框架在 <span className="font-mono text-[12.5px] text-cyan">frameworks/</span>，HAL 接口在 <span className="font-mono text-[12.5px] text-cyan">hardware/interfaces/</span>，厂商实现在 <span className="font-mono text-[12.5px] text-cyan">vendor/</span>。开机时 vintf 会拿框架的「采购清单」对 vendor 的「自报家门」——对不上就拒绝启动。详见「HAL 与 Treble」子系统章节。
                </Callout>
              </div>
            </section>

            {/* A-05 Mainline */}
            <section id="arch-mainline" className="scroll-mt-24">
              <SectionHead no="A-05" title="Mainline：把系统组件变成「应用」" />
              <p className="text-[14px] leading-[1.9] text-dim mb-6">
                Treble 解决了「整机 OTA 太重」，Project Mainline（Android 10+）更进一步：把塔里的若干组件封装成
                <span className="text-ink font-medium"> APEX 模块</span>，经应用商店独立更新、重启激活——ART 运行时都能热换新。
              </p>
              <Reveal delay={100}>
                <div className="overflow-x-auto rounded-lg border border-edge bg-pane">
                  <table className="w-full min-w-[620px] text-left text-[13px]">
                    <thead>
                      <tr className="border-b border-edge bg-pane2/70">
                        {["APEX 模块", "装的是什么", "独立更新的价值"].map((h) => (
                          <th key={h} className="px-5 py-3 font-mono text-[11px] tracking-[0.18em] text-faint font-medium uppercase">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {MAINLINE_MODULES.map((r) => (
                        <tr key={r[0]} className="border-b border-edge/60 last:border-0 transition-colors duration-200 hover:bg-pane2/50">
                          <td className="px-5 py-3 font-mono text-[12px] text-cyan/90 whitespace-nowrap">{r[0]}</td>
                          <td className="px-5 py-3 font-medium text-ink whitespace-nowrap">{r[1]}</td>
                          <td className="px-5 py-3 text-dim">{r[2]}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Reveal>
              <div className="mt-5">
                <Callout tone="note" title="更新的纪律">
                  APEX 不是普通应用：它受 Verified Boot 签名保护、重启后才激活、能被 OTA 整体回滚。Google 用同一套机制给自己的设备推更新，OEM 也可以用它推自己的模块。
                </Callout>
              </div>
            </section>

            {/* A-06 GKI */}
            <section id="arch-gki" className="scroll-mt-24">
              <SectionHead no="A-06" title="GKI：内核也学会了分层" />
              <div className="grid sm:grid-cols-[1fr_260px] gap-5">
                <Reveal>
                  <div className="h-full rounded-lg border border-edge bg-pane p-6">
                    <p className="text-[14px] leading-[1.9] text-dim">
                      Treble 切开了 HAL 与框架，<span className="text-ink font-medium">GKI（Generic Kernel Image）</span>把同样的刀法用在了内核上：Google 统一构建并发布内核二进制，厂商差异收进可加载模块（.ko），双方之间用冻结的 KMI 符号表作为契约。
                    </p>
                    <ul className="mt-5 space-y-2.5">
                      {[
                        "所有设备共享同一个内核镜像——安全补丁可以像应用一样快",
                        "vendor 模块只能用 KMI 白名单里的符号，破坏性变更无法合入",
                        "binder、memfd 等 Android「私货」已并入主线，内核层越来越「纯」",
                      ].map((x) => (
                        <li key={x} className="flex gap-3 text-[13px] leading-relaxed text-dim">
                          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" className="mt-[3px] shrink-0 text-droid">
                            <path d="M5 12h14m-6-6 6 6-6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                          {x}
                        </li>
                      ))}
                    </ul>
                  </div>
                </Reveal>
                <Reveal delay={120}>
                  <a href="#/" className="group h-full rounded-lg border border-dashed border-edge2/70 bg-pane/50 p-6 flex flex-col justify-center transition-all duration-300 hover:border-droid/50 hover:bg-pane/80">
                    <p className="font-mono text-[10.5px] tracking-[0.24em] text-faint uppercase">继续深挖</p>
                    <p className="mt-3 font-display font-bold text-lg text-ink group-hover:text-droid transition-colors duration-300">Linux 内核 · 子系统章节</p>
                    <p className="mt-2 text-[12.5px] leading-relaxed text-dim">start_kernel 全程、initcall 等级、GKI 与 vendor 模块的完整拆解。</p>
                    <span className="mt-4 inline-flex items-center gap-2 font-mono text-[11.5px] text-droid">
                      回首页 · 八大子系统
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" className="transition-transform duration-300 group-hover:translate-x-1">
                        <path d="M5 12h14m-6-6 6 6-6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </span>
                  </a>
                </Reveal>
              </div>
            </section>

            {/* A-07 上机验证 */}
            <section id="arch-device" className="scroll-mt-24">
              <SectionHead no="A-07" title="上机验证：五条命令看见五层" />
              <p className="text-[14px] leading-[1.9] text-dim mb-6">
                架构图不该只存在于幻灯片里。连上任意一台 Android 设备，这五组命令让你<span className="text-ink font-medium">亲眼核对每一层</span>：
              </p>
              <div className="grid md:grid-cols-2 gap-5">
                {DEVICE_CMDS.map((c, i) => (
                  <Reveal key={c.title} delay={Math.min(i * 60, 240)}>
                    <CodeBlock title={c.title} code={c.code} note={c.note} />
                  </Reveal>
                ))}
                <Reveal delay={300}>
                  <div className="h-full rounded-lg border border-droid/25 bg-droid/[0.05] p-5 flex flex-col justify-center">
                    <p className="font-mono text-[10.5px] tracking-[0.24em] text-droid uppercase">拼图完成</p>
                    <p className="mt-3 text-[13.5px] leading-[1.9] text-dim">
                      五条命令的输出拼在一起，就是官方架构图在你设备上的<span className="text-ink font-medium">实时快照</span>。下次读架构图时，试着把每个框对应到一条命令。
                    </p>
                  </div>
                </Reveal>
              </div>
            </section>

            {/* A-08 FAQ */}
            <section id="arch-faq" className="scroll-mt-24">
              <SectionHead no="A-08" title="常见疑问，一次讲清" />
              <p className="text-[14px] leading-[1.9] text-dim mb-6">关于这张图，最常被问到的五件事：</p>
              <ArchFaqList />
            </section>

            {/* 返回 */}
            <section className="pt-4">
              <div className="rounded-xl border border-droid/30 bg-droid/[0.05] p-7 flex flex-wrap items-center gap-5">
                <div className="flex-1 min-w-[240px]">
                  <p className="font-mono text-[10.5px] tracking-[0.26em] text-droid uppercase">专题完毕</p>
                  <p className="mt-2 font-display font-bold text-xl text-ink">塔已看清？回到主线逐层深挖</p>
                  <p className="mt-1.5 text-[13px] text-dim">六个学习阶段按这条架构的生长顺序编排——每一层都有对应的深读章节。</p>
                </div>
                <a href="#/" className="group inline-flex items-center gap-2.5 font-display font-bold text-[14px] px-6 py-3.5 rounded-lg bg-droid text-abyss hover:bg-droid2 transition-all duration-300 hover:-translate-y-[2px] hover:shadow-[0_16px_40px_-16px_rgba(61,220,132,0.5)]">
                  返回学习主线
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" className="transition-transform duration-300 group-hover:translate-x-1">
                    <path d="M5 12h14m-6-6 6 6-6 6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </a>
              </div>
            </section>
          </div>
        </main>
      </div>
    </div>
  );
}

/* FAQ 列表（复用 lessonKit 的交互模式，避免样式漂移） */
function ArchFaqList() {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <div className="rounded-lg border border-edge bg-pane divide-y divide-edge/70 overflow-hidden">
      {ARCH_FAQS.map((f, i) => {
        const on = open === i;
        return (
          <div key={i}>
            <button onClick={() => setOpen(on ? null : i)} className="w-full flex items-center gap-4 px-5 py-4 text-left transition-colors duration-200 hover:bg-pane2/50" aria-expanded={on}>
              <span className={`font-mono text-[11.5px] shrink-0 ${on ? "text-amber" : "text-faint"}`}>{String(i + 1).padStart(2, "0")}</span>
              <span className={`flex-1 text-[14px] font-medium transition-colors duration-200 ${on ? "text-ink" : "text-dim"}`}>{f.q}</span>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" className={`shrink-0 transition-transform duration-300 ${on ? "rotate-45 text-amber" : "text-faint"}`}>
                <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </button>
            <div className="grid transition-[grid-template-rows] duration-300 ease-out" style={{ gridTemplateRows: on ? "1fr" : "0fr" }}>
              <div className="overflow-hidden">
                <p className="px-5 pb-5 pl-[52px] text-[13.5px] leading-[1.9] text-dim">{f.a}</p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
