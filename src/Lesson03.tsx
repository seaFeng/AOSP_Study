import { useEffect, useState } from "react";
import { STAGES } from "./data";
import type { Check, Faq, LessonSection } from "./lessonKit";
import { Callout, Checklist, FaqList, LessonShell, SectionHead, SpecTable } from "./lessonKit";
import { Chip, CodeBlock, useReducedMotion } from "./lib";

/* ================= data ================= */

const SECTIONS: LessonSection[] = [
  { id: "l3-goals", no: "3.1", title: "学习目标" },
  { id: "l3-roster", no: "3.2", title: "系统服务全家福" },
  { id: "l3-binder", no: "3.3", title: "Binder 与服务注册" },
  { id: "l3-journey", no: "3.4", title: "startActivity 八步旅程" },
  { id: "l3-wms", no: "3.5", title: "WMS：窗口与输入分发" },
  { id: "l3-pms", no: "3.6", title: "PMS：安装、签名与权限" },
  { id: "l3-src", no: "3.7", title: "源码索引（点按复制）" },
  { id: "l3-trace", no: "3.8", title: "跟踪实战命令" },
  { id: "l3-checks", no: "3.9", title: "阶段验收清单" },
  { id: "l3-faq", no: "3.10", title: "常见坑与排障" },
];

const OBJECTIVES = [
  ["问得到", "随便说一个系统能力，能立刻报出它背后是哪个系统服务、注册名叫什么"],
  ["跟得下", "从 Activity.startActivity 一路跟到屏幕亮起，八步一步不丢"],
  ["画得出", "合上屏幕画出「App → Binder → system_server → 原生层」的全景图"],
  ["改得动", "敢在 frameworks/base 里加日志、重编 framework 并在模拟器上验证"],
] as const;

type Svc = { name: string; reg: string; job: string; path: string; key: string };

const SERVICES: Svc[] = [
  {
    name: "ActivityManagerService",
    reg: "activity",
    job: "进程的大管家：应用进程的创建与回收、OOM adj 优先级排序、广播队列与 ContentProvider 枢纽。",
    path: "frameworks/base/services/core/java/com/android/server/am/ActivityManagerService.java",
    key: "startProcessLocked()",
  },
  {
    name: "ActivityTaskManagerService",
    reg: "activity（与 AMS 共用）",
    job: "Android 10 从 AMS 拆分出来的「调度官」：Activity 栈、Task 归属、窗口转场动画全归它管。startActivity 的真正入口。",
    path: "frameworks/base/services/core/java/com/android/server/wm/ActivityTaskManagerService.java",
    key: "startActivity()",
  },
  {
    name: "WindowManagerService",
    reg: "window",
    job: "所有窗口的仲裁者：窗口增删、Z 序排布、动画编排，最终把合成指令交给 SurfaceFlinger。",
    path: "frameworks/base/services/core/java/com/android/server/wm/WindowManagerService.java",
    key: "addWindow()",
  },
  {
    name: "PackageManagerService",
    reg: "package",
    job: "APK 的户籍科：解析清单、校验签名、分配权限、维护 packages.xml，所有「装了什么」的问题问它。",
    path: "frameworks/base/services/core/java/com/android/server/pm/PackageManagerService.java",
    key: "installPackages()",
  },
  {
    name: "InputManagerService",
    reg: "input",
    job: "输入事件总机：native 层 InputReader 从 /dev/input 收事件，InputDispatcher 按焦点窗口派发。",
    path: "frameworks/base/services/core/java/com/android/server/input/InputManagerService.java",
    key: "injectInputEvent()",
  },
  {
    name: "PowerManagerService",
    reg: "power",
    job: "电量与唤醒的守门人：WakeLock 登记、屏幕亮灭状态机、Doze 模式调度。",
    path: "frameworks/base/services/core/java/com/android/server/power/PowerManagerService.java",
    key: "userActivity()",
  },
  {
    name: "NotificationManagerService",
    reg: "notification",
    job: "通知的编辑部：渠道、分组、排序与免打扰策略，决定哪条通知能露脸、以什么姿势露脸。",
    path: "frameworks/base/services/core/java/com/android/server/notification/NotificationManagerService.java",
    key: "enqueueNotificationInternal()",
  },
  {
    name: "ConnectivityService",
    reg: "connectivity",
    job: "网络调度中心：WiFi/移动网络评分切换、按应用的网络策略、VPN 通道管理。",
    path: "frameworks/base/services/core/java/com/android/server/ConnectivityService.java",
    key: "requestNetwork()",
  },
];

type JourneyStep = { name: string; where: "app" | "system" | "zygote" | "native"; who: string; path: string; points: string[] };

const WHERE_META: Record<JourneyStep["where"], { label: string; cls: string }> = {
  app: { label: "App 进程", cls: "text-cyan border-cyan/40 bg-cyan/[0.08]" },
  system: { label: "system_server", cls: "text-amber border-amber/40 bg-amber/[0.08]" },
  zygote: { label: "Zygote", cls: "text-rose border-rose/40 bg-rose/[0.08]" },
  native: { label: "跨进程 / 合成器", cls: "text-droid border-droid/40 bg-droid/[0.08]" },
};

const JOURNEY: JourneyStep[] = [
  {
    name: "startActivity()",
    where: "app",
    who: "你写的那行代码，进入框架的第一站",
    path: "frameworks/base/core/java/android/app/Activity.java",
    points: [
      "Activity.startActivity → startActivityForResult",
      "交给 Instrumentation.execStartActivity 包装",
      "经 Binder 跨进程，进入 system_server",
    ],
  },
  {
    name: "ATMS.startActivity",
    where: "system",
    who: "ActivityTaskManagerService 接手，开始调度",
    path: "frameworks/base/services/core/java/com/android/server/wm/ActivityTaskManagerService.java",
    points: [
      "解析 Intent，找到匹配的 ActivityInfo",
      "ActivityStarter 定位或新建 Task 与 ActivityRecord",
      "触发栈结构调整，启动转场流程",
    ],
  },
  {
    name: "暂停前台页面",
    where: "system",
    who: "先把舞台让出来：给栈顶页面发 PAUSE",
    path: "frameworks/base/services/core/java/com/android/server/wm/ActivityStack.java",
    points: [
      "ClientLifecycleManager 下发事务",
      "前台 App 的 onPause 被调用",
      "前台绘制表面准备让位",
    ],
  },
  {
    name: "需要时创建进程",
    where: "zygote",
    who: "目标 Activity 还没有宿主进程？找 Zygote 要一个",
    path: "frameworks/base/services/core/java/com/android/server/am/ActivityManagerService.java",
    points: [
      "AMS.startProcessLocked 组装启动参数",
      "通过 socket 请求 Zygote fork 新进程",
      "进程孵化后回报 PID，AMS 登记 ProcessRecord",
    ],
  },
  {
    name: "应用线程上线",
    where: "app",
    who: "新生儿进程从 ActivityThread.main 开始活过来",
    path: "frameworks/base/core/java/android/app/ActivityThread.java",
    points: [
      "main() 创建主线程 Looper",
      "attach 回 system_server，汇报身份",
      "创建 Application 并调用其 onCreate",
    ],
  },
  {
    name: "LAUNCH_ACTIVITY",
    where: "app",
    who: "system_server 的发射指令抵达应用主线程",
    path: "frameworks/base/core/java/android/app/ApplicationThread.java",
    points: [
      "ApplicationThread 收到 LaunchActivityItem",
      "主线程 H 分发到 handleLaunchActivity",
      "准备 Activity 的 Window 与 DecorView",
    ],
  },
  {
    name: "performLaunchActivity",
    where: "app",
    who: "反射实例化 Activity——你的代码从这里开始跑",
    path: "frameworks/base/core/java/android/app/Instrumentation.java",
    points: [
      "newActivity 反射创建实例",
      "attach Context、Theme 与 FragmentController",
      "调用 onCreate → onStart",
    ],
  },
  {
    name: "onResume 与上屏",
    where: "native",
    who: "最后一棒：首帧绘制并经 SurfaceFlinger 合成上屏",
    path: "frameworks/base/core/java/android/view/ViewRootImpl.java",
    points: [
      "onResume 后 ViewRootImpl 请求首帧",
      "measure → layout → draw 三部曲",
      "Buffer 交给 SurfaceFlinger，屏幕亮起",
    ],
  },
];

const BINDER_STEPS = [
  ["01", "按名查号", 'ServiceManager.getService("activity") 返回一个 IBinder —— 服务的「电话」'],
  ["02", "包装代理", "Stub.asInterface 判断同进程还是跨进程：同进程直接用本地对象，跨进程包成 Proxy"],
  ["03", "参数入箱", "调用方把参数写进 Parcel，一次 ioctl 进入 binder 驱动"],
  ["04", "服务端拆箱", "驱动唤醒服务线程，Stub.onTransact 按 transaction code 路由到真实实现"],
] as const;

const WINDOW_ROWS = [
  ["应用窗口", "TYPE_APPLICATION", "Activity 的窗口，挂载在 Task 上，走 WMS 标准流程"],
  ["子窗口", "TYPE_APPLICATION_PANEL 等", "必须依附父窗口存在：弹窗、菜单、悬浮提示"],
  ["系统窗口", "TYPE_SYSTEM_*", "状态栏、Toast、锁屏；需要系统签名或权限"],
] as const;

const INSTALL_STEPS = [
  ["adb install", "PackageInstaller 创建安装会话，拷贝 APK 到安装目录"],
  ["PMS 扫描", "installPackages → 解析 AndroidManifest 与资源表"],
  ["签名校验", "对比签名证书与已安装版本，升级必须签名一致"],
  ["dex2oat", "ART 预编译 dex 为 oat，换取首次启动速度"],
  ["落库广播", "更新 packages.xml，发出 PACKAGE_ADDED 广播"],
] as const;

type SrcItem = { path: string; note: string };
const SRC_INDEX: { group: string; items: SrcItem[] }[] = [
  {
    group: "组件与进程管理",
    items: [
      { path: "frameworks/base/services/core/java/com/android/server/wm/ActivityTaskManagerService.java", note: "startActivity 的真正入口（Android 10+）" },
      { path: "frameworks/base/services/core/java/com/android/server/wm/ActivityStarter.java", note: "Intent 解析、Task 匹配与创建" },
      { path: "frameworks/base/services/core/java/com/android/server/am/ActivityManagerService.java", note: "进程生命周期、OOM adj、广播队列" },
    ],
  },
  {
    group: "窗口与输入",
    items: [
      { path: "frameworks/base/services/core/java/com/android/server/wm/WindowManagerService.java", note: "窗口增删与 Z 序仲裁" },
      { path: "frameworks/base/services/core/java/com/android/server/input/InputManagerService.java", note: "Java 侧输入总机" },
      { path: "frameworks/native/services/inputflinger/", note: "native 层 InputReader / InputDispatcher" },
    ],
  },
  {
    group: "应用侧入口",
    items: [
      { path: "frameworks/base/core/java/android/app/ActivityThread.java", note: "应用进程的主线：main、H、事务执行" },
      { path: "frameworks/base/core/java/android/app/Instrumentation.java", note: "框架埋进每个 Activity 的探针" },
      { path: "frameworks/base/core/java/android/view/ViewRootImpl.java", note: "View 树与 Window 的桥，绘制三部曲的发起者" },
    ],
  },
  {
    group: "包管理",
    items: [
      { path: "frameworks/base/services/core/java/com/android/server/pm/PackageManagerService.java", note: "安装、扫描与权限裁决" },
      { path: "frameworks/base/services/core/java/com/android/server/pm/PackageInstallerService.java", note: "安装会话管理" },
      { path: "frameworks/base/core/java/android/content/pm/", note: "PackageManager 等对应用的 Java API" },
    ],
  },
];

const FAQS: Faq[] = [
  {
    q: "在 AMS 里找不到 startActivity 的实现？",
    a: "Android 10 起 Activity 栈管理从 AMS 拆给了 ActivityTaskManagerService（在 server/wm/ 目录），AMS（server/am/）只管进程、广播与 ContentProvider。两者注册在同一个 \"activity\" Binder 名下，所以容易误以为还是一家。",
  },
  {
    q: "应用 ANR 了，日志从哪里看？",
    a: "先看 logcat 的 \"ANR in\" 拿到进程与原因；再拉 traces：adb pull /data/anr/（或 bugreport 里的 ANR 段），找主线程堆栈——十有八九卡在锁等待或同步 Binder 调用。配合 ANR 时刻的 CPU 占用判断是卡死还是饿死。",
  },
  {
    q: "改了 frameworks/base 的代码，应用里却没生效？",
    a: "Java 框架改动要重建 framework 产物：m framework（或整包 m）后刷 system，或开发期 adb root && adb remount 后 push framework.jar。只 m 某个应用是看不到框架改动的。另外注意应用侧有 hidden API 反射限制。",
  },
  {
    q: "ServiceManager.getService 返回 null 怎么回事？",
    a: "三种常见原因：服务尚未注册（开机早期调用太急）、服务名写错、或该服务只在特定构建/权限下存在。先用 adb shell service list 确认注册表里有没有这个名字，再看调用时机是否在系统 ready 之后。",
  },
  {
    q: "Activity 启动慢，从哪里量化下手？",
    a: "adb shell am start -W 给出 ThisTime / TotalTime / WaitTime 三个数；要逐帧剖析就用 perfetto 抓 \"wm\" 与 \"view\" 轨道，看时间花在进程创建、Application.onCreate 还是首帧绘制。优化顺序：冷启动 → 热启动 → 绘制。",
  },
];

const CHECKS: Check[] = [
  { id: "c1", text: "讲清 AMS 与 ATMS 的分工，并指出两者各自的源码目录" },
  { id: "c2", text: "默写 startActivity 八步旅程，标出每步所在进程" },
  { id: "c3", text: "用 service list + dumpsys 找到三个系统服务的注册名与状态" },
  { id: "c4", text: "画出输入事件分发链，并在 dispatchTouchEvent 打断点验证" },
  { id: "c5", text: "在 frameworks/base 加一行自定义日志，重编 framework 后在模拟器验证" },
  { id: "c6", text: "解释 Binder 一次拷贝的原理，说清 Proxy 与 Stub 各在哪一端" },
];

/* ================= service roster ================= */

function ServiceRoster() {
  const [sel, setSel] = useState(0);
  const s = SERVICES[sel];
  return (
    <div className="rounded-lg border border-edge bg-pane overflow-hidden">
      <div className="grid md:grid-cols-[270px_1fr]">
        <div className="border-b md:border-b-0 md:border-r border-edge bg-pane2/40 max-h-[320px] md:max-h-[420px] overflow-y-auto">
          {SERVICES.map((sv, i) => (
            <button
              key={sv.name}
              onClick={() => setSel(i)}
              className={`w-full text-left px-4 py-3 border-b border-edge/50 last:border-0 transition-all duration-200 border-l-2 ${
                sel === i ? "bg-droid/[0.09] border-l-droid" : "border-l-transparent hover:bg-pane hover:text-ink"
              }`}
            >
              <span className={`block font-mono text-[12.5px] transition-colors duration-200 ${sel === i ? "text-droid2" : "text-dim"}`}>
                {sv.name}
              </span>
              <span className="block mt-0.5 font-mono text-[10.5px] text-faint">
                <span className="text-amber/80">"{sv.reg.split("（")[0]}"</span>
              </span>
            </button>
          ))}
        </div>
        <div key={s.name} className="panel-in p-5 sm:p-6 flex flex-col">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="font-display font-bold text-[16px] text-ink">{s.name}</span>
            <span className="font-mono text-[10.5px] px-2 py-0.5 rounded border border-amber/35 bg-amber/[0.06] text-amber">
              ServiceManager: "{s.reg}"
            </span>
          </div>
          <p className="mt-3.5 text-[13.5px] leading-[1.9] text-dim">{s.job}</p>
          <p className="mt-5 font-mono text-[10.5px] tracking-[0.22em] text-faint uppercase">源码位置</p>
          <code className="mt-2 inline-block font-mono text-[11.5px] px-3 py-1.5 rounded bg-abyss border border-edge text-cyan/90 break-all">
            {s.path}
          </code>
          <p className="mt-4 font-mono text-[10.5px] tracking-[0.22em] text-faint uppercase">跟踪它，从这个方法入手</p>
          <code className="mt-2 inline-block w-fit font-mono text-[12px] px-3 py-1.5 rounded bg-droid/[0.08] border border-droid/30 text-droid">
            {s.key}
          </code>
        </div>
      </div>
    </div>
  );
}

/* ================= start-activity journey ================= */

function Journey() {
  const reduced = useReducedMotion();
  const [cur, setCur] = useState(0);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!playing) return;
    if (cur >= JOURNEY.length - 1) {
      setPlaying(false);
      return;
    }
    const t = window.setTimeout(() => setCur((c) => c + 1), 1700);
    return () => window.clearTimeout(t);
  }, [playing, cur]);

  const play = () => {
    if (reduced) {
      setCur(JOURNEY.length - 1);
      return;
    }
    setCur(0);
    setPlaying(true);
  };

  const s = JOURNEY[cur];
  const w = WHERE_META[s.where];

  return (
    <div className="rounded-lg border border-edge bg-pane overflow-hidden">
      <div className="flex items-center justify-between px-5 h-12 border-b border-edge bg-pane2/60">
        <span className="font-mono text-[11.5px] text-dim">
          <span className="text-droid">$</span> trace startActivity --follow
        </span>
        <div className="flex items-center gap-2">
          {playing && (
            <span className="hidden sm:flex items-center gap-1.5 font-mono text-[10.5px] text-amber">
              <span className="live-dot inline-block w-1.5 h-1.5 rounded-full bg-amber" />
              跟踪中
            </span>
          )}
          <button
            onClick={play}
            className="font-mono text-[11.5px] px-3 py-1.5 rounded border border-droid/40 bg-droid/[0.08] text-droid hover:bg-droid/[0.15] transition-colors duration-200 flex items-center gap-1.5"
          >
            <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor">
              <path d="M7 4.5v15l13-7.5L7 4.5Z" />
            </svg>
            {reduced ? "直接到终点" : cur === JOURNEY.length - 1 && !playing ? "重新跟踪" : "跟踪一次启动"}
          </button>
        </div>
      </div>

      <div className="grid lg:grid-cols-[310px_1fr]">
        {/* steps */}
        <div className="border-b lg:border-b-0 lg:border-r border-edge p-4">
          <ol className="relative">
            <span className="absolute left-[9px] top-2 bottom-2 w-px bg-edge" aria-hidden />
            {JOURNEY.map((j, i) => {
              const state = i < cur ? "past" : i === cur ? "now" : "future";
              return (
                <li key={j.name}>
                  <button
                    onClick={() => {
                      setPlaying(false);
                      setCur(i);
                    }}
                    className={`relative w-full flex items-center gap-3.5 px-2 py-[7px] rounded text-left transition-all duration-300 ${
                      state === "now" ? "bg-droid/[0.09]" : "hover:bg-pane2/60"
                    }`}
                    aria-current={state === "now"}
                  >
                    <span
                      className={`relative z-10 w-[19px] h-[19px] rounded-full border-2 flex items-center justify-center shrink-0 transition-all duration-300 ${
                        state === "past"
                          ? "bg-droid border-droid"
                          : state === "now"
                            ? "bg-abyss border-droid boot-active-node"
                            : "bg-abyss border-edge2"
                      }`}
                    >
                      {state === "past" ? (
                        <svg width="9" height="9" viewBox="0 0 24 24" fill="none">
                          <path d="M4 12.5 9.5 18 20 6.5" stroke="#0a0e13" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      ) : (
                        <span className={`font-mono text-[9px] ${state === "now" ? "text-droid" : "text-faint"}`}>{i + 1}</span>
                      )}
                    </span>
                    <span
                      className={`block text-[13px] font-medium leading-tight transition-colors duration-300 ${
                        state === "now" ? "text-droid2" : state === "past" ? "text-ink" : "text-faint"
                      }`}
                    >
                      {j.name}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </div>

        {/* detail */}
        <div key={cur} className="panel-in p-5 sm:p-6 flex flex-col">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <span className="font-mono text-[11px] text-faint">
              步骤 {cur + 1} / {JOURNEY.length}
            </span>
            <span className="font-display font-bold text-xl text-ink">{s.name}</span>
            <span className={`font-mono text-[10.5px] px-2 py-0.5 rounded border ${w.cls}`}>{w.label}</span>
          </div>
          <p className="mt-2.5 text-[13px] text-dim">{s.who}</p>
          <ul className="mt-4 space-y-2.5">
            {s.points.map((p) => (
              <li key={p} className="flex gap-3 text-[13.5px] leading-relaxed">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" className="mt-[3px] shrink-0 text-droid">
                  <path d="M5 12h14m-6-6 6 6-6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                <span className="text-dim">{p}</span>
              </li>
            ))}
          </ul>
          <div className="mt-auto pt-5">
            <p className="font-mono text-[10.5px] tracking-[0.22em] text-faint uppercase mb-2">代码入口</p>
            <code className="inline-block font-mono text-[11.5px] px-3 py-1.5 rounded bg-abyss border border-edge text-cyan/90 break-all">
              {s.path}
            </code>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ================= source index (click to copy) ================= */

function SrcIndex() {
  const [copied, setCopied] = useState<string | null>(null);
  const copy = async (p: string) => {
    try {
      await navigator.clipboard.writeText(p);
      setCopied(p);
      window.setTimeout(() => setCopied((c) => (c === p ? null : c)), 1400);
    } catch {
      setCopied(null);
    }
  };
  return (
    <div className="space-y-5">
      {SRC_INDEX.map((g) => (
        <div key={g.group}>
          <p className="font-mono text-[11px] tracking-[0.22em] text-faint uppercase mb-3">{g.group}</p>
          <div className="rounded-lg border border-edge bg-pane divide-y divide-edge/60 overflow-hidden">
            {g.items.map((it) => {
              const on = copied === it.path;
              return (
                <button
                  key={it.path}
                  onClick={() => copy(it.path)}
                  className="w-full flex flex-col sm:flex-row sm:items-center gap-x-4 gap-y-1 px-5 py-3 text-left transition-colors duration-200 hover:bg-pane2/50 group"
                  aria-label={`复制路径 ${it.path}`}
                >
                  <code className={`font-mono text-[11.5px] shrink-0 transition-colors duration-200 break-all sm:w-[54%] ${on ? "text-droid" : "text-cyan/90"}`}>
                    {it.path}
                  </code>
                  <span className="text-[12.5px] text-dim flex-1">{it.note}</span>
                  <span
                    className={`font-mono text-[10.5px] shrink-0 transition-all duration-200 ${
                      on ? "text-droid opacity-100" : "text-faint opacity-0 group-hover:opacity-100"
                    }`}
                  >
                    {on ? "✓ 已复制" : "点击复制"}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

/* ================= lesson 03 ================= */

export function Lesson03({
  onClose,
  onNavigate,
  prev,
  next,
}: {
  onClose: () => void;
  onNavigate?: (id: string) => void;
  prev?: import("./data").Stage;
  next?: import("./data").Stage;
}) {
  const stage = STAGES[2];
  return (
    <LessonShell
      stage={stage}
      sections={SECTIONS}
      checkKey="aosp-lesson03-checks"
      checks={CHECKS}
      prev={prev}
      next={next}
      onClose={onClose}
      onNavigate={onNavigate}
      chips={
        <>
          <Chip tone="green">⏱ 约 20 学时</Chip>
          <Chip tone="plain">难度 · 进阶</Chip>
          <Chip tone="cyan">前置 · 阶段 02 通关</Chip>
          <Chip tone="amber">产出 · startActivity 旅程图 × 服务全家福</Chip>
        </>
      }
    >
      {({ checks, toggle }) => (
        <>
          {/* 3.1 goals */}
          <section id="l3-goals" className="scroll-mt-10">
            <SectionHead no="3.1" title="学习目标" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              前面两章解决了「系统怎么起来」，这一章回答「系统怎么运转」。frameworks/base 是整个 AOSP
              体量最大、改动最频繁的区域——也是 Android 工程师的<span className="text-ink font-medium">主战场</span>。
            </p>
            <div className="grid sm:grid-cols-2 gap-3.5">
              {OBJECTIVES.map(([k, v], i) => (
                <div key={k} className="group rounded-lg border border-edge bg-pane p-5 transition-all duration-300 hover:border-droid/40 hover:-translate-y-[2px]">
                  <div className="flex items-baseline gap-3">
                    <span className="font-display font-bold text-2xl text-droid/80">{`0${i + 1}`}</span>
                    <span className="font-display font-bold text-[15px] text-ink">{k}</span>
                  </div>
                  <p className="mt-2.5 text-[13px] leading-relaxed text-dim">{v}</p>
                </div>
              ))}
            </div>
          </section>

          {/* 3.2 roster */}
          <section id="l3-roster" className="scroll-mt-10">
            <SectionHead no="3.2" title="系统服务全家福" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              system_server 里跑着 100 多个系统服务，但日常打交道的是下面这八位。点开每一个，记住它的
              <span className="text-ink font-medium">注册名、职责与跟踪入口</span>——注册名就是它在 ServiceManager 黄页里的电话。
            </p>
            <ServiceRoster />
            <div className="mt-5">
              <Callout tone="note" title="一张命令看全注册表">
                <span className="font-mono text-[12.5px] text-cyan">adb shell service list</span>{" "}
                会打印当前所有已注册服务与对应接口，遇到不认识的名字就来这里对号入座。
              </Callout>
            </div>
          </section>

          {/* 3.3 binder */}
          <section id="l3-binder" className="scroll-mt-10">
            <SectionHead no="3.3" title="Binder 与服务注册" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              应用拿到的每个系统服务都是<span className="text-ink font-medium">代理对象</span>：调用像本地方法，实际经 Binder
              驱动跨进程送达。读懂下面四步，后面所有「远程调用」都不再神秘。
            </p>
            <div className="grid sm:grid-cols-2 gap-3.5">
              {BINDER_STEPS.map(([no, t, d]) => (
                <div key={no} className="rounded-lg border border-edge bg-pane p-5 transition-all duration-300 hover:border-cyan/40 hover:-translate-y-[2px]">
                  <div className="flex items-baseline gap-3">
                    <span className="font-display font-bold text-2xl text-cyan/80">{no}</span>
                    <span className="font-display font-bold text-[14.5px] text-ink">{t}</span>
                  </div>
                  <p className="mt-2.5 text-[12.5px] leading-relaxed text-dim">{d}</p>
                </div>
              ))}
            </div>
            <div className="mt-5 space-y-5">
              <CodeBlock
                title="java · 客户端视角的三步"
                code={`// 1) 按名查号：ServiceManager 是 Binder 世界的黄页\nIBinder b = ServiceManager.getService("activity");\n\n// 2) asInterface：同进程返回本地对象，跨进程包成 Proxy\nIActivityTaskManager atm = IActivityTaskManager.Stub.asInterface(b);\n\n// 3) 远程调用：参数写入 Parcel，一次 ioctl 过内核\natm.startActivity(...);`}
                note="AIDL 生成三件套：接口定义（I...）、服务端骨架（Stub）、客户端代理（Proxy）"
              />
              <CodeBlock
                title="java · 服务端视角：SystemServer 里的注册一刻"
                code={`// frameworks/base/services/java/com/android/server/SystemServer.java\nServiceManager.addService(Context.WINDOW_SERVICE, wm);`}
                note="注册之后，任何进程都能用同一个名字拿到它的 Proxy"
              />
            </div>
            <div className="mt-5">
              <Callout tone="tip" title="oneway：异步调用的开关">
                AIDL 里标了 <span className="font-mono text-[12.5px] text-droid">oneway</span>{" "}
                的方法不阻塞调用方，驱动把数据塞进服务队列就返回。输入事件派发、回调通知大量用它——代价是没有返回值，也拿不到同步错误。
              </Callout>
            </div>
          </section>

          {/* 3.4 journey */}
          <section id="l3-journey" className="scroll-mt-10">
            <SectionHead no="3.4" title="startActivity 八步旅程" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              本章的压轴题：一次 <span className="font-mono text-[13px] text-cyan">startActivity()</span>{" "}
              背后发生了什么？点「跟踪一次启动」看它穿过三种进程、八个站点。注意每步右侧的
              <span className="text-ink font-medium">进程徽章</span>——跨进程边界，正是 Android 架构的骨架线。
            </p>
            <Journey />
            <div className="mt-5">
              <Callout tone="warn" title="Android 10 的世纪拆分">
                老资料里的「AMS.startActivity」已经过时：Activity 栈管理拆给了{" "}
                <span className="font-mono text-[12.5px] text-amber">ActivityTaskManagerService</span>（wm 目录），AMS
                退居进程与广播。读源码前先确认你手上的分支版本。
              </Callout>
            </div>
          </section>

          {/* 3.5 wms */}
          <section id="l3-wms" className="scroll-mt-10">
            <SectionHead no="3.5" title="WMS：窗口与输入分发" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              WMS 管两件事：<span className="text-ink font-medium">窗口往哪放</span>（Z 序与动画），以及配合输入子系统决定
              <span className="text-ink font-medium">事件往哪发</span>。窗口分三类，权限天差地别：
            </p>
            <SpecTable head={["类别", "类型常量", "说明"]} rows={WINDOW_ROWS} />
            <div className="mt-6">
              <p className="font-mono text-[11px] tracking-[0.22em] text-faint uppercase mb-3">一次点击的完整旅程</p>
              <div className="rounded-lg border border-edge bg-pane p-5">
                <div className="flex flex-wrap items-center gap-y-2.5">
                  {["InputReader（native）", "InputDispatcher", "焦点窗口（WMS 指定）", "ViewRootImpl", "dispatchTouchEvent 链", "你的 OnClickListener"].map((f, i, arr) => (
                    <span key={f} className="flex items-center">
                      <code className="font-mono text-[12px] px-3 py-1.5 rounded bg-abyss border border-edge text-cyan/90">
                        {f}
                      </code>
                      {i < arr.length - 1 && (
                        <svg width="22" height="12" viewBox="0 0 22 12" fill="none" className="mx-1.5 text-droid/70">
                          <path d="M1 6h18m-5-5 5 5-5 5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      )}
                    </span>
                  ))}
                </div>
                <p className="mt-4 text-[12.5px] leading-relaxed text-faint">
                  <span className="text-amber">▸</span>{" "}
                  事件先到 Activity.dispatchTouchEvent，再沿 ViewGroup 递归向下；任何一层拦截（onInterceptTouchEvent）都会改写路线——手势冲突的根源就在这里。
                </p>
              </div>
            </div>
          </section>

          {/* 3.6 pms */}
          <section id="l3-pms" className="scroll-mt-10">
            <SectionHead no="3.6" title="PMS：安装、签名与权限" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              「装一个 App」在系统里是一条五站流水线。PMS 是户籍科，签名是身份证，dex2oat 是入学前的预习：
            </p>
            <div className="rounded-lg border border-edge bg-pane divide-y divide-edge/60 overflow-hidden">
              {INSTALL_STEPS.map(([t, d], i) => (
                <div key={t} className="flex items-start gap-4 px-5 py-3.5 transition-colors duration-200 hover:bg-pane2/50">
                  <span className="font-display font-bold text-lg text-droid/70 shrink-0 w-7">{`0${i + 1}`}</span>
                  <p className="text-[13px] leading-relaxed">
                    <span className="text-ink font-medium font-mono text-[12.5px]">{t}</span>
                    <span className="text-faint mx-2">—</span>
                    <span className="text-dim">{d}</span>
                  </p>
                </div>
              ))}
            </div>
            <div className="mt-5 space-y-4">
              <CodeBlock
                title="terminal · 包管理常用三连"
                code={`adb shell pm list packages -3              # 只看第三方应用\nadb shell pm path com.example.app          # 拿到 APK 路径\nadb shell dumpsys package com.example.app  # 权限、签名、组件全档案`}
              />
              <Callout tone="note" title="运行时权限的裁决时刻">
                安装时 PMS 只登记清单里声明的权限；危险权限要等应用运行时弹窗、用户点头，才由 PermissionManager
                写进授权记录。所以「声明了 ≠ 拥有」。
              </Callout>
            </div>
          </section>

          {/* 3.7 src */}
          <section id="l3-src" className="scroll-mt-10">
            <SectionHead no="3.7" title="源码索引（点按复制）" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              本章涉及的全部源码入口，按职责分四组。路径较长，点一下即可复制：
            </p>
            <SrcIndex />
          </section>

          {/* 3.8 trace */}
          <section id="l3-trace" className="scroll-mt-10">
            <SectionHead no="3.8" title="跟踪实战命令" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              五个命令组，覆盖「查服务 → 量启动 → 看栈 → 看窗口 → 读日志」的完整动线：
            </p>
            <div className="space-y-5">
              <CodeBlock
                title="查服务 · 注册表与接口"
                code={`adb shell service list | grep -E "activity|window|package"\n# [activity] [android.app.IActivityTaskManager]\n# [window] [android.view.IWindowManager]\n# [package] [android.content.pm.IPackageManager]`}
              />
              <CodeBlock
                title="量启动 · am start -W 的三个时间"
                code={`adb shell am start -W -n com.example.app/.MainActivity\n# Status: ok\n# ThisTime: 486    ← 最后一个 Activity 的启动耗时\n# TotalTime: 486   ← 整条链（含进程创建）\n# WaitTime: 512    ← 系统侧观测的总等待`}
                note="冷启动看 TotalTime；热启动时 ThisTime 会显著变小"
              />
              <CodeBlock
                title="看栈 · 当前任务与活动"
                code={`adb shell dumpsys activity activities | sed -n '1,60p'\n# 关注：Hist / taskId / state=resumed 的那一行\nadb shell dumpsys window | grep -E "mCurrentFocus|mFocusedApp"`}
              />
              <CodeBlock
                title="读日志 · 只开两个关键 tag"
                code={`adb logcat -c && adb logcat -s ActivityTaskManager:V ActivityManager:V\n# 然后触发一次页面跳转，START u0 / Displayed 一目了然`}
              />
            </div>
          </section>

          {/* 3.9 checks */}
          <section id="l3-checks" className="scroll-mt-10">
            <SectionHead no="3.9" title="阶段验收清单" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              六项全部点亮才算通关本章。这一章的验收最「硬」——每一项都要求你在真实设备上留下痕迹：
            </p>
            <Checklist
              items={CHECKS}
              state={checks}
              toggle={toggle}
              milestone="M-03"
              completeMsg="阶段 03 通关。Framework 的骨架已清晰——下一章去看一帧画面如何上屏。"
            />
          </section>

          {/* 3.10 faq */}
          <section id="l3-faq" className="scroll-mt-10">
            <SectionHead no="3.10" title="常见坑与排障" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              Framework 层的坑集中在「版本差异」与「改动不生效」两类，五个高频场景：
            </p>
            <FaqList faqs={FAQS} />
          </section>
        </>
      )}
    </LessonShell>
  );
}
