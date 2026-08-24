import { useEffect, useState } from "react";
import type { Stage } from "./data";
import type { Check, Faq, LessonSection } from "./lessonKit";
import { Callout, Checklist, FaqList, LessonShell, SectionHead, SpecTable } from "./lessonKit";
import { Chip, CodeBlock, useReducedMotion } from "./lib";

/* ================= data ================= */

const SUB_STAGE: Stage = {
  id: "sub-framework",
  no: "03",
  title: "应用框架",
  en: "App Framework · Deep Dive",
  hours: "",
  tone: "amber",
  goal: "frameworks/base 是 AOSP 人口最稠密的城区：应用调用的 Java API、一百多个系统服务、通往 native 世界的 JNI 桥都在这里。本篇把它的三层版图、开机剧本、消息机制与组件管家逐一展开——改框架之前，先有地图。",
  modules: [],
};

const SECTIONS: LessonSection[] = [
  { id: "sf-position", no: "F-01", title: "全景定位" },
  { id: "sf-map", no: "F-02", title: "frameworks/base 版图" },
  { id: "sf-layers", no: "F-03", title: "Java ↔ JNI ↔ Native" },
  { id: "sf-systemserver", no: "F-04", title: "SystemServer 开机剧本" },
  { id: "sf-handler", no: "F-05", title: "Handler / Looper 消息机制" },
  { id: "sf-lifecycle", no: "F-06", title: "服务生命周期与启动相位" },
  { id: "sf-components", no: "F-07", title: "四大组件的管家分工" },
  { id: "sf-chain", no: "F-08", title: "上下行调用链" },
  { id: "sf-hidden", no: "F-09", title: "隐藏 API 与平台特权" },
  { id: "sf-workflow", no: "F-10", title: "框架开发工作流" },
  { id: "sf-src", no: "F-11", title: "源码索引（点按复制）" },
  { id: "sf-checks", no: "F-12", title: "实践清单" },
  { id: "sf-faq", no: "F-13", title: "常见坑与排障" },
];

const THREE_LAYERS = [
  ["core/java", "应用看见的世界", "Activity、View、Context……所有公开 Java API 的家，@hide 标记内部 API"],
  ["core/jni", "双语桥", "android_*_*.cpp 把 Java 调用翻译成 native 世界的方法，registerNatives 在此接线"],
  ["services/", "系统的大脑", "100+ 系统服务的实现，全部跑在 system_server 进程里，对外只露 Binder 接口"],
] as const;

type BaseDir = { dir: string; role: string; hot?: boolean; detail: string; lives: string[] };

const BASE_DIRS: BaseDir[] = [
  {
    dir: "core/java/android/",
    role: "⭐ 公开 API 层",
    hot: true,
    detail:
      "应用开发者每天打交道的类都在这里：四大组件、View 体系、ContentResolver、各种 Manager。每个类背后通常对应一个同名系统服务。",
    lives: ["android/app/", "android/view/", "android/content/", "android/os/", "android/widget/"],
  },
  {
    dir: "core/java/com/android/internal/",
    role: "内部 API 层",
    detail:
      "全部 @hide：框架自己与系统应用（SystemUI、Settings）共用的内部接口。第三方应用看不见、也过不了编译。",
    lives: ["internal/os/", "internal/policy/", "internal/app/"],
  },
  {
    dir: "core/jni/",
    role: "JNI 桥接层",
    detail:
      "每个需要 native 能力的 Java 类都有对应的 android_<包路径>_<类名>.cpp。这里只做胶水：参数校验、对象转换、调用 native 库。",
    lives: ["android_view_Surface.cpp", "android_os_MessageQueue.cpp", "android_os_Parcel.cpp"],
  },
  {
    dir: "services/core/",
    role: "⭐ 系统服务实现",
    hot: true,
    detail:
      "按领域分包：am（进程与组件）、wm（窗口与 Activity 栈）、pm（包管理）、input、power、notification……读框架源码 80% 的时间在这里。",
    lives: ["java/com/android/server/am/", "java/com/android/server/wm/", "java/com/android/server/pm/"],
  },
  {
    dir: "services/java/…/SystemServer.java",
    role: "启动总指挥",
    detail:
      "一个文件串起全部服务的启动：三批发车、Watchdog 看门狗、开机相位广播。系统服务「谁先谁后」的答案都在这里。",
    lives: ["SystemServer.java", "SystemServiceManager.java"],
  },
  {
    dir: "packages/SystemUI/",
    role: "最特殊的系统应用",
    detail:
      "状态栏、通知栏、锁屏、音量条——跑在独立进程却深度依赖 internal API 与系统服务，是「应用与框架边界模糊」的活样本。",
    lives: ["src/com/android/systemui/statusbar/", "src/com/android/systemui/recents/"],
  },
  {
    dir: "cmds/",
    role: "命令行工具集",
    detail:
      "adb shell 里那些顺手的命令都是这里的独立可执行程序：am、pm、input、content、svc、wm……底层全是调系统服务的 Java API。",
    lives: ["am/", "pm/", "input/", "content/", "svc/"],
  },
  {
    dir: "graphics/java/",
    role: "图形 API 层",
    detail:
      "Canvas、Paint、Bitmap 的 Java 侧；真正实现经 JNI 落到 skia 与 libhwui。与阶段 04 的渲染管线在这里接壤。",
    lives: ["android/graphics/", "android/renderscript/"],
  },
  {
    dir: "telephony/ · wifi/ · media/",
    role: "通信与媒体族",
    detail:
      "各自独立的 Java API + 对应系统服务 + HAL 接口，结构高度对称：读透一个，其余触类旁通。",
    lives: ["telephony/java/", "wifi/java/", "media/java/"],
  },
];

const JNI_ROWS = [
  ["android.view.Surface", "android_view_Surface.cpp", "libgui：Surface / 图形缓冲区生产者"],
  ["android.os.MessageQueue", "android_os_MessageQueue.cpp", "libutils Looper：epoll 事件循环"],
  ["android.os.Parcel", "android_os_Parcel.cpp", "libbinder：序列化与传输单元"],
  ["android.graphics.Bitmap", "android_graphics_Bitmap.cpp", "skia / libhwui 像素后端"],
  ["android.view.InputEvent", "android_view_InputEvent.cpp", "libinput 事件对象"],
  ["server.input.InputManagerService", "com_android_server_input_InputManagerService.cpp", "libinput：Reader / Dispatcher"],
] as const;

type Batch = { name: string; method: string; desc: string; services: [string, string, string][] };

const SS_BATCHES: Batch[] = [
  {
    name: "Bootstrap 引导批",
    method: "startBootstrapServices()",
    desc: "其他一切的地基：没有它们，后续服务连依赖都解析不出来。Installer 永远是全场第一个。",
    services: [
      ["installer", "Installer", "dexopt 的代理，ART 编译的入口"],
      ["activity", "ActivityManagerService", "进程与组件的大管家，最早就位"],
      ["power", "PowerManagerService", "电量状态机，持锁调度"],
      ["package", "PackageManagerService", "扫描全部 APK，后面的服务都依赖它"],
      ["user", "UserManagerService", "多用户体系的地基"],
      ["sensorservice", "SensorService", "传感器中枢"],
    ],
  },
  {
    name: "Core 核心批",
    method: "startCoreServices()",
    desc: "系统自身的维护团队：电池、显示、用量统计——不直接服务应用，但少了它们系统无法自理。",
    services: [
      ["battery", "BatteryService", "电量上报与低电策略"],
      ["usagestats", "UsageStatsService", "应用使用统计，待机优化的数据来源"],
      ["webviewupdate", "WebViewUpdateService", "WebView 多版本切换"],
      ["display", "DisplayManagerService", "显示设备与亮度"],
      ["dockobserver", "DockObserver", "底座 / 充电状态监听"],
    ],
  },
  {
    name: "Other 其他批",
    method: "startOtherServices()",
    desc: "体量最大的一批：输入、窗口、网络、通知、音频……应用日常打交道的服务大多在这里登场。",
    services: [
      ["input", "InputManagerService", "输入事件总机，WMS 的前置依赖"],
      ["window", "WindowManagerService", "窗口仲裁者，input 就绪后才启动"],
      ["alarm", "AlarmManagerService", "系统级定时器与唤醒"],
      ["network_management", "NetworkManagementService", "网络底层管控"],
      ["notification", "NotificationManagerService", "通知的编辑部"],
      ["audio", "AudioService", "音量与音频焦点"],
    ],
  },
];

type HStep = { title: string; loc: string; locCls: string; code: string; points: string[] };

const HANDLER_STEPS: HStep[] = [
  {
    title: "sendMessage / post",
    loc: "业务线程",
    locCls: "text-cyan border-cyan/40 bg-cyan/[0.08]",
    code: "frameworks/base/core/java/android/os/Handler.java",
    points: [
      "Message 带上 what / obj / callback 与目标 Handler",
      "post(runnable) 只是把 Runnable 塞进 msg.callback 的语法糖",
      "sendMessageDelayed 决定 msg.when —— 入队的排序依据",
    ],
  },
  {
    title: "enqueueMessage 有序入队",
    loc: "MessageQueue",
    locCls: "text-amber border-amber/40 bg-amber/[0.08]",
    code: "frameworks/base/core/java/android/os/MessageQueue.java",
    points: [
      "单链表按 when 升序插入，不是 FIFO 而是「时间优先」",
      "若插到队首或队列正空闲，调用 nativeWake 敲醒 epoll",
      "Message 来自全局对象池 obtain，避免高频分配",
    ],
  },
  {
    title: "next() 阻塞取消息",
    loc: "主线程 Looper",
    locCls: "text-droid border-droid/40 bg-droid/[0.08]",
    code: "frameworks/base/core/java/android/os/Looper.java",
    points: [
      "loop() 里 for(;;) 循环调用 queue.next()",
      "队首未到期或队列空 → nativePollOnce 陷入 epoll_wait",
      "主线程「空闲」时其实就睡在这里，ANR 即它迟迟不醒",
    ],
  },
  {
    title: "dispatchMessage 分发",
    loc: "主线程 Looper",
    locCls: "text-droid border-droid/40 bg-droid/[0.08]",
    code: "frameworks/base/core/java/android/os/Handler.java",
    points: [
      "有 callback 走 callback.handleMessage（post 的 Runnable）",
      "否则走 handler.handleMessage(msg) —— 你重写的那个方法",
      "分发完立即 msg.recycle() 归还对象池",
    ],
  },
  {
    title: "同步屏障（插队机制）",
    loc: "ViewRootImpl",
    locCls: "text-rose border-rose/40 bg-rose/[0.08]",
    code: "frameworks/base/core/java/android/view/ViewRootImpl.java",
    points: [
      "scheduleTraversals 先 postSyncBarrier 挡住同步消息",
      "绘制消息以「异步消息」身份插队，保证 VSYNC 到来立即开画",
      "这就是 UI 操作必须走主线程、且总能抢占业务消息的原因",
    ],
  },
];

const BOOT_PHASES = [
  {
    phase: "PHASE_WAIT_FOR_DEFAULT_DISPLAY",
    no: "100",
    what: "默认显示器就绪——WMS 的前提，多数服务在此后才敢碰窗口",
  },
  {
    phase: "PHASE_SYSTEM_SERVICES_READY",
    no: "600",
    what: "系统服务全体就绪：AMS.systemReady 之后，应用进程才允许启动",
  },
  {
    phase: "PHASE_DEVICE_LOCKED",
    no: "700",
    what: "锁屏已展示，Direct Boot 应用可运行，但用户数据仍加密",
  },
  {
    phase: "PHASE_THIRD_PARTY_APPS_CAN_START",
    no: "800",
    what: "第三方应用放行：Launcher 与所有自启应用从这一刻开始涌入",
  },
  {
    phase: "PHASE_BOOT_COMPLETED",
    no: "1000",
    what: "AMS 判定开机完成：BOOT_COMPLETED 广播发出，开机动画退场",
  },
] as const;

type ComponentInfo = {
  name: string;
  en: string;
  keeper: string;
  record: string;
  method: string;
  path: string;
  note: string;
};

const COMPONENTS: ComponentInfo[] = [
  {
    name: "Activity",
    en: "页面",
    keeper: "ActivityTaskManagerService",
    record: "ActivityRecord / Task",
    method: "startActivity() → ActivityStarter",
    path: "services/core/…/server/wm/",
    note: "栈结构、转场动画、多窗口分屏全归它；生命周期指令经 ClientLifecycleManager 打包成事务下发。",
  },
  {
    name: "Service",
    en: "后台服务",
    keeper: "AMS → ActiveServices",
    record: "ServiceRecord",
    method: "startServiceLocked() / bindServiceLocked()",
    path: "services/core/…/server/am/ActiveServices.java",
    note: "前台服务升级、后台启动限制、绑定连接计数都在这里裁决；startForeground 超时变 ANR 也源于此。",
  },
  {
    name: "Broadcast",
    en: "广播",
    keeper: "AMS → BroadcastQueue",
    record: "BroadcastRecord",
    method: "processNextBroadcast()",
    path: "services/core/…/server/am/BroadcastQueue.java",
    note: "有序广播串行等待结果，并行广播按进程分发；现代版本拆出 ordered / offload 多条队列。",
  },
  {
    name: "ContentProvider",
    en: "数据共享",
    keeper: "AMS → ContentProviderHelper",
    record: "ContentProviderRecord",
    method: "getContentProviderImpl()",
    path: "services/core/…/server/am/ContentProviderHelper.java",
    note: "跨进程拿 Provider 会「按需拉起」宿主进程；本地则直接复用进程内实例，省去 Binder。",
  },
];

const SRC_INDEX: { group: string; items: { path: string; note: string }[] }[] = [
  {
    group: "API 层（core/java）",
    items: [
      { path: "frameworks/base/core/java/android/app/", note: "四大组件、Context、Notification 等应用 API" },
      { path: "frameworks/base/core/java/android/view/", note: "View 体系、Window、InputEvent" },
      { path: "frameworks/base/core/java/android/os/", note: "Handler、Looper、Binder、Parcel、PowerManager" },
      { path: "frameworks/base/core/java/com/android/internal/", note: "系统应用共享的 internal API" },
    ],
  },
  {
    group: "系统服务（services/）",
    items: [
      { path: "frameworks/base/services/java/com/android/server/SystemServer.java", note: "服务启动总指挥" },
      { path: "frameworks/base/services/core/java/com/android/server/am/", note: "AMS 与组件调度" },
      { path: "frameworks/base/services/core/java/com/android/server/wm/", note: "ATMS / WMS 与窗口体系" },
      { path: "frameworks/base/services/core/java/com/android/server/pm/", note: "包管理全家" },
    ],
  },
  {
    group: "桥与工具",
    items: [
      { path: "frameworks/base/core/jni/", note: "全部 JNI 胶水：android_*_*.cpp" },
      { path: "frameworks/base/cmds/", note: "am / pm / input / content / svc 命令行工具" },
      { path: "frameworks/base/packages/SystemUI/", note: "状态栏与通知栏的源码" },
    ],
  },
];

const FAQS: Faq[] = [
  {
    q: "改了 frameworks/base，push 之后为什么不生效？",
    a: "两层原因：其一，framework 代码编进 system/framework/framework.jar，必须推对文件（framework.jar、services.jar、framework-res.apk 各归各家）；其二，ART 的 boot image（boot.art / boot.oat）缓存了预编译结果，push 后通常要 reboot 让系统重建，或用 adb shell cmd package compile -m verify 触发重新校验。",
  },
  {
    q: "为什么应用里反射 @hide API 直接抛异常？",
    a: "Android 9 起隐藏 API 黑名单由运行时强制：反射 / JNI 触碰即 NoSuchMethodException。三条正路：应用申请豁免（不推荐、审核风险）；以平台签名 + privileged-app 白名单身份安装；或者干脆把逻辑做进系统镜像，成为「自己人」。",
  },
  {
    q: "Slog.i 打了日志，logcat 里却搜不到？",
    a: "Slog 写进 system 缓冲区而不是默认的 main：adb logcat -b system -s YourTag。另外系统进程默认过滤 VERBOSE/DEBUG 级别，关键信息请用 Slog.w / e。",
  },
  {
    q: "新写的系统服务该在哪个时机初始化？",
    a: "继承 SystemService，注册进 SystemServiceManager：onStart 里只做轻量注册（addService），重初始化放 onBootPhase(PHASE_SYSTEM_SERVICES_READY)；依赖显示器的放 PHASE_WAIT_FOR_DEFAULT_DISPLAY 之后。在主线程里做耗时操作会直接触发 Watchdog 重启。",
  },
  {
    q: "system_server 崩溃为什么整机重启？",
    a: "它是 Zygote 的直系子进程，承载全部系统服务。Zygote 监控到它退出便自我了断，init 随即重启整个 runtime（阶段 02 讲过的软重启）。所以框架里任何未捕获异常都是「系统级故障」——这也是框架代码对 try/catch 与 Watchdog 如此偏执的原因。",
  },
];

const CHECKS: Check[] = [
  { id: "c1", text: "画出 frameworks/base 三层版图，说清 core / jni / services 各住谁" },
  { id: "c2", text: "说出三批发车的顺序，以及为什么 Installer 必须第一个" },
  { id: "c3", text: "讲透 MessageQueue 的阻塞唤醒模型与同步屏障的作用" },
  { id: "c4", text: "定位四大组件各自的管家类，写出关键入口方法" },
  { id: "c5", text: "加一行 Slog，编译 push framework.jar，在 system 缓冲区看到它" },
  { id: "c6", text: "解释隐藏 API 限制的机制，与平台应用为何不受限" },
];

/* ================= base map explorer ================= */

function BaseMap() {
  const [sel, setSel] = useState(0);
  const d = BASE_DIRS[sel];
  return (
    <div className="rounded-lg border border-edge bg-pane overflow-hidden">
      <div className="grid md:grid-cols-[260px_1fr]">
        <div className="border-b md:border-b-0 md:border-r border-edge bg-pane2/40 max-h-[320px] md:max-h-[430px] overflow-y-auto">
          {BASE_DIRS.map((item, i) => (
            <button
              key={item.dir}
              onClick={() => setSel(i)}
              className={`w-full text-left px-4 py-2.5 flex items-center gap-2.5 border-b border-edge/50 last:border-0 transition-all duration-200 border-l-2 ${
                sel === i
                  ? "bg-droid/10 text-ink border-l-droid"
                  : "text-dim hover:bg-pane hover:text-ink border-l-transparent"
              }`}
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" className={sel === i ? "text-droid" : "text-faint"}>
                <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
              </svg>
              <span className="font-mono text-[11.5px] truncate">{item.dir}</span>
              {item.hot && <span className="ml-auto font-mono text-[10px] text-amber shrink-0">HOT</span>}
            </button>
          ))}
        </div>
        <div key={d.dir} className="panel-in p-5 sm:p-6 flex flex-col">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="font-mono text-[14px] text-droid">{d.dir}</span>
            <span className="text-[13px] text-ink font-medium">{d.role}</span>
          </div>
          <p className="mt-3.5 text-[13.5px] leading-[1.9] text-dim">{d.detail}</p>
          <p className="mt-5 font-mono text-[10.5px] tracking-[0.22em] text-faint uppercase">常去的子目录</p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {d.lives.map((l) => (
              <code key={l} className="font-mono text-[11.5px] px-2.5 py-1 rounded bg-abyss border border-edge text-cyan/90">
                {l}
              </code>
            ))}
          </div>
          <div className="mt-auto pt-5">
            <div className="flex gap-1.5">
              {BASE_DIRS.map((_, i) => (
                <button
                  key={i}
                  aria-label={`查看 ${BASE_DIRS[i].dir}`}
                  onClick={() => setSel(i)}
                  className={`h-1 flex-1 rounded-full transition-all duration-300 ${i === sel ? "bg-droid" : "bg-edge hover:bg-edge2"}`}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ================= systemserver batches ================= */

function SsBatches() {
  const [sel, setSel] = useState(0);
  const b = SS_BATCHES[sel];
  return (
    <div className="rounded-lg border border-edge bg-pane overflow-hidden">
      <div className="flex border-b border-edge bg-pane2/50">
        {SS_BATCHES.map((bb, i) => (
          <button
            key={bb.method}
            onClick={() => setSel(i)}
            className={`flex-1 px-4 py-3.5 font-mono text-[11.5px] transition-all duration-200 border-b-2 ${
              sel === i ? "text-droid border-droid bg-droid/[0.06]" : "text-faint border-transparent hover:text-dim"
            }`}
            aria-pressed={sel === i}
          >
            <span className="block text-[13px] font-display font-bold">{bb.name}</span>
            <span className="block mt-0.5 text-[10.5px] truncate">{bb.method}</span>
          </button>
        ))}
      </div>
      <div key={sel} className="panel-in p-5 sm:p-6">
        <p className="text-[13.5px] leading-[1.9] text-dim">{b.desc}</p>
        <div className="mt-5 rounded-lg border border-edge overflow-hidden divide-y divide-edge/60">
          {b.services.map(([reg, cls, one], i) => (
            <div
              key={reg}
              className="flex flex-wrap sm:flex-nowrap items-baseline gap-x-4 gap-y-1 px-4 py-3 transition-colors duration-200 hover:bg-pane2/50"
              style={{ animationDelay: `${i * 40}ms` }}
            >
              <span className="font-mono text-[10.5px] text-faint w-6 shrink-0">{`0${i + 1}`}</span>
              <code className="font-mono text-[12px] text-amber w-[150px] shrink-0">"{reg}"</code>
              <span className="font-mono text-[12px] text-cyan/90 sm:w-[220px] shrink-0">{cls}</span>
              <span className="text-[12.5px] text-dim flex-1">{one}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ================= handler player ================= */

function HandlerPlayer() {
  const reduced = useReducedMotion();
  const [cur, setCur] = useState(0);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!playing) return;
    const t = window.setTimeout(() => setCur((c) => (c + 1) % HANDLER_STEPS.length), 2000);
    return () => window.clearTimeout(t);
  }, [playing, cur]);

  const s = HANDLER_STEPS[cur];

  return (
    <div className="rounded-lg border border-edge bg-pane overflow-hidden">
      <div className="flex items-center justify-between px-5 h-12 border-b border-edge bg-pane2/60">
        <span className="font-mono text-[11.5px] text-dim">
          <span className="text-droid">$</span> message --trace
        </span>
        <button
          onClick={() => {
            if (reduced) {
              setCur(4);
              return;
            }
            setCur(0);
            setPlaying((p) => !p);
          }}
          className="font-mono text-[11.5px] px-3 py-1.5 rounded border border-droid/40 bg-droid/[0.08] text-droid hover:bg-droid/[0.15] transition-colors duration-200 flex items-center gap-1.5"
        >
          {playing ? (
            <>
              <span className="inline-block w-2 h-2 bg-droid rounded-[2px]" />
              暂停
            </>
          ) : (
            <>
              <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor">
                <path d="M7 4.5v15l13-7.5L7 4.5Z" />
              </svg>
              追踪一条消息
            </>
          )}
        </button>
      </div>

      <div className="grid lg:grid-cols-[300px_1fr]">
        <div className="border-b lg:border-b-0 lg:border-r border-edge p-4">
          <ol className="relative">
            <span className="absolute left-[9px] top-2 bottom-2 w-px bg-edge" aria-hidden />
            {HANDLER_STEPS.map((st, i) => {
              const on = i === cur;
              return (
                <li key={st.title}>
                  <button
                    onClick={() => {
                      setPlaying(false);
                      setCur(i);
                    }}
                    className={`relative w-full flex items-center gap-3.5 px-2 py-[8px] rounded text-left transition-all duration-300 ${
                      on ? "bg-droid/[0.09]" : "hover:bg-pane2/60"
                    }`}
                    aria-current={on}
                  >
                    <span
                      className={`relative z-10 w-[19px] h-[19px] rounded-full border-2 flex items-center justify-center shrink-0 transition-all duration-300 ${
                        on ? "bg-abyss border-droid boot-active-node" : "bg-abyss border-edge2"
                      }`}
                    >
                      <span className={`font-mono text-[9px] ${on ? "text-droid" : "text-faint"}`}>{i + 1}</span>
                    </span>
                    <span className="min-w-0">
                      <span className={`block text-[13px] font-medium leading-tight transition-colors duration-300 ${on ? "text-droid2" : "text-dim"}`}>
                        {st.title}
                      </span>
                      <span className="block font-mono text-[10px] text-faint mt-0.5">{st.loc}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
          <p className="mt-3 pl-2 font-mono text-[10.5px] text-faint flex items-center gap-2">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" className="text-droid/70">
              <path d="M4 12a8 8 0 1 0 2.3-5.6M4 3v4h4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Looper 的循环永不退出
          </p>
        </div>

        <div key={cur} className="panel-in p-5 sm:p-6 flex flex-col">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <span className="font-mono text-[11px] text-faint">站点 {cur + 1} / {HANDLER_STEPS.length}</span>
            <span className="font-display font-bold text-xl text-ink">{s.title}</span>
            <span className={`font-mono text-[10.5px] px-2 py-0.5 rounded border ${s.locCls}`}>{s.loc}</span>
          </div>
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
              {s.code}
            </code>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ================= boot phases ================= */

function BootPhases() {
  const [sel, setSel] = useState(1);
  const p = BOOT_PHASES[sel];
  return (
    <div className="rounded-lg border border-edge bg-pane overflow-hidden">
      <div className="p-5">
        <p className="font-mono text-[10.5px] tracking-[0.22em] text-faint uppercase mb-4">
          SystemService.onBootPhase(int) 的五个路标 · 点击查看含义
        </p>
        <div className="relative">
          <span className="absolute left-3 right-3 top-[13px] h-px bg-edge" aria-hidden />
          <div className="relative flex justify-between">
            {BOOT_PHASES.map((bp, i) => {
              const on = i === sel;
              return (
                <button
                  key={bp.phase}
                  onClick={() => setSel(i)}
                  className="flex flex-col items-center gap-2 group w-[18%]"
                  aria-pressed={on}
                >
                  <span
                    className={`w-7 h-7 rounded-full border-2 flex items-center justify-center font-mono text-[10px] transition-all duration-300 ${
                      on
                        ? "border-droid bg-droid text-abyss scale-110"
                        : i < sel
                          ? "border-droid/60 bg-droid/10 text-droid"
                          : "border-edge2 bg-abyss text-faint group-hover:border-edge2 group-hover:text-dim"
                    }`}
                  >
                    {bp.no}
                  </span>
                  <span
                    className={`font-mono text-[9px] sm:text-[10px] text-center leading-tight transition-colors duration-300 hidden sm:block ${
                      on ? "text-droid2" : "text-faint"
                    }`}
                  >
                    {bp.phase.replace("PHASE_", "")}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
      <div key={sel} className="panel-in mx-5 mb-5 rounded-lg border border-edge bg-abyss/60 px-5 py-4">
        <p className="font-mono text-[11.5px] text-amber">{p.phase} <span className="text-faint">= {p.no}</span></p>
        <p className="mt-1.5 text-[13px] leading-[1.85] text-dim">{p.what}</p>
      </div>
    </div>
  );
}

/* ================= components tabs ================= */

function ComponentTabs() {
  const [sel, setSel] = useState(0);
  const c = COMPONENTS[sel];
  return (
    <div className="rounded-lg border border-edge bg-pane overflow-hidden">
      <div className="grid grid-cols-2 sm:grid-cols-4 border-b border-edge bg-pane2/50">
        {COMPONENTS.map((cc, i) => (
          <button
            key={cc.name}
            onClick={() => setSel(i)}
            className={`px-4 py-3.5 text-left transition-all duration-200 border-b-2 ${
              sel === i ? "border-droid bg-droid/[0.06]" : "border-transparent hover:bg-pane"
            }`}
            aria-pressed={sel === i}
          >
            <span className={`block font-display font-bold text-[14px] ${sel === i ? "text-droid2" : "text-dim"}`}>{cc.name}</span>
            <span className="block font-mono text-[10px] text-faint mt-0.5">{cc.en}</span>
          </button>
        ))}
      </div>
      <div key={sel} className="panel-in p-5 sm:p-6">
        <div className="grid sm:grid-cols-3 gap-3.5">
          {[
            ["管家类", c.keeper],
            ["档案对象", c.record],
            ["入口方法", c.method],
          ].map(([k, v]) => (
            <div key={k} className="rounded-lg border border-edge bg-abyss/50 px-4 py-3.5">
              <p className="font-mono text-[10px] tracking-[0.2em] text-faint uppercase">{k}</p>
              <p className="mt-1.5 font-mono text-[12px] text-cyan/90 break-all leading-relaxed">{v}</p>
            </div>
          ))}
        </div>
        <p className="mt-4 text-[13.5px] leading-[1.9] text-dim">{c.note}</p>
        <code className="mt-4 inline-block font-mono text-[11.5px] px-3 py-1.5 rounded bg-abyss border border-edge text-droid/90">
          {c.path}
        </code>
      </div>
    </div>
  );
}

/* ================= source index ================= */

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
                  <code className={`font-mono text-[11.5px] shrink-0 transition-colors duration-200 break-all sm:w-[52%] ${on ? "text-droid" : "text-cyan/90"}`}>
                    {it.path}
                  </code>
                  <span className="text-[12.5px] text-dim flex-1">{it.note}</span>
                  <span className={`font-mono text-[10.5px] shrink-0 transition-all duration-200 ${on ? "text-droid opacity-100" : "text-faint opacity-0 group-hover:opacity-100"}`}>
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

/* ================= deep dive ================= */

export function SubsystemFramework({ onClose }: { onClose: () => void }) {
  return (
    <LessonShell
      stage={SUB_STAGE}
      kicker="Subsystem Deep Dive · 03 / 08 应用框架"
      bigLabel="S3"
      sections={SECTIONS}
      checkKey="aosp-subsystem-framework-checks"
      checks={CHECKS}
      onClose={onClose}
      chips={
        <>
          <Chip tone="amber">角色 · 系统服务的大脑</Chip>
          <Chip tone="plain">主源 · frameworks/base</Chip>
          <Chip tone="cyan">100+ 系统服务</Chip>
          <Chip tone="green">联动 · 阶段 03 Framework 核心</Chip>
        </>
      }
    >
      {({ checks, toggle }) => (
        <>
          {/* F-01 position */}
          <section id="sf-position" className="scroll-mt-10">
            <SectionHead no="F-01" title="全景定位" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              应用写下 <span className="font-mono text-[13px] text-cyan">context.getSystemService(...)</span>{" "}
              的那一刻，就踏进了 frameworks/base 的地界。它纵向分三层，改任何一层之前，先确认自己在哪一层：
            </p>
            <div className="grid sm:grid-cols-3 gap-3.5">
              {THREE_LAYERS.map(([k, t, v], i) => (
                <div key={k} className="group rounded-lg border border-edge bg-pane p-5 transition-all duration-300 hover:border-droid/40 hover:-translate-y-[2px]">
                  <div className="flex items-baseline gap-3">
                    <span className="font-display font-bold text-2xl text-droid/80">{`0${i + 1}`}</span>
                    <span className="font-mono text-[12.5px] text-droid">{k}</span>
                  </div>
                  <p className="mt-1.5 font-display font-bold text-[15px] text-ink">{t}</p>
                  <p className="mt-2 text-[12.5px] leading-relaxed text-dim">{v}</p>
                </div>
              ))}
            </div>
            <div className="mt-5">
              <Callout tone="note" title="一条分界线：frameworks/native">
                SurfaceFlinger、libinput、libbinder 这些 native 服务不住在 frameworks/base，而在{" "}
                <span className="font-mono text-[12.5px] text-cyan">frameworks/native/</span>——
                本篇专注 Java 世界与 JNI 桥，native 合成器详见阶段 04 与图形子系统。
              </Callout>
            </div>
          </section>

          {/* F-02 map */}
          <section id="sf-map" className="scroll-mt-10">
            <SectionHead no="F-02" title="frameworks/base 版图" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              二十多个顶层目录各有领地。逐个点开，标着 <span className="font-mono text-[11px] text-amber">HOT</span>{" "}
              的是框架开发者停留时间最长的两块：
            </p>
            <BaseMap />
          </section>

          {/* F-03 layers */}
          <section id="sf-layers" className="scroll-mt-10">
            <SectionHead no="F-03" title="Java ↔ JNI ↔ Native" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              Java 类想要真实世界的力量，必须过 JNI 桥。桥的命名极其规律——
              <span className="font-mono text-[13px] text-cyan">android_&lt;包路径&gt;_&lt;类名&gt;.cpp</span>
              ——看到 Java 类名就能猜出 JNI 文件名。下面是六座最常走的桥：
            </p>
            <SpecTable head={["Java 类", "JNI 胶水", "native 实现"]} rows={JNI_ROWS} />
            <div className="mt-5 space-y-4">
              <CodeBlock
                title="cpp · registerNatives：桥的接线仪式"
                code={`// frameworks/base/core/jni/android_os_MessageQueue.cpp\nstatic const JNINativeMethod gMethods[] = {\n    { "nativeInit",      "()J",  (void*)android_os_MessageQueue_nativeInit },\n    { "nativePollOnce",  "(JI)V",(void*)android_os_MessageQueue_nativePollOnce },\n    { "nativeWake",      "(J)V", (void*)android_os_MessageQueue_nativeWake },\n};`}
                note="System.loadLibrary 时一次性注册全部方法——此后 Java 调 native 零反射开销"
              />
              <Callout tone="tip" title="顺藤摸瓜的读法">
                在 core/java 读到 <span className="font-mono text-[12.5px] text-droid">private native ...</span>{" "}
                声明就跳到 core/jni 找同名 cpp，再看它 include 了哪个 native 库——三步穿透任意一层。
              </Callout>
            </div>
          </section>

          {/* F-04 systemserver */}
          <section id="sf-systemserver" className="scroll-mt-10">
            <SectionHead no="F-04" title="SystemServer 开机剧本" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              Zygote fork 出 system_server 后，<span className="font-mono text-[13px] text-cyan">SystemServer.run()</span>{" "}
              把 100+ 服务分成三批发车。批次即依赖关系：后一批永远可以依赖前一批已经就位。点批次看代表选手：
            </p>
            <SsBatches />
            <div className="mt-5">
              <Callout tone="warn" title="Watchdog 在盯着">
                SystemServer 主线程被任何服务阻塞超过 60 秒，Watchdog 直接杀掉整个 system_server——
                后果就是阶段 02 讲过的软重启。所以服务初始化的铁律：<span className="text-amber">onStart 要轻，重活异步</span>。
              </Callout>
            </div>
          </section>

          {/* F-05 handler */}
          <section id="sf-handler" className="scroll-mt-10">
            <SectionHead no="F-05" title="Handler / Looper 消息机制" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              每个 Android 线程的「心跳」都是这套机制：应用的主线程、system_server 的主线程、每个服务的工作线程，
              全部跑在各自的 Looper 上。点「追踪一条消息」看它从入队到被消费的完整一生：
            </p>
            <HandlerPlayer />
            <div className="mt-5">
              <Callout tone="note" title="与阶段 04 的接口">
                同步屏障 + 异步消息，正是 UI 绘制能在 VSYNC 到来时插队的原因。把 F-05 与「一帧的旅程」连起来读，
                就理解了「主线程为什么不能做耗时操作」的完整因果链。
              </Callout>
            </div>
          </section>

          {/* F-06 lifecycle */}
          <section id="sf-lifecycle" className="scroll-mt-10">
            <SectionHead no="F-06" title="服务生命周期与启动相位" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              现代系统服务继承 <span className="font-mono text-[13px] text-cyan">SystemService</span>，由
              SystemServiceManager 统一托管：onStart 注册、onBootPhase 按相位推进。五个相位就是系统开机的五个路标：
            </p>
            <BootPhases />
            <div className="mt-5 space-y-5">
              <CodeBlock
                title="java · 一个最小的现代系统服务"
                code={`public class DemoService extends SystemService {\n    public DemoService(Context context) { super(context); }\n\n    @Override public void onStart() {\n        publishBinderService("demo", mBinder);   // 只做注册，保持轻量\n    }\n\n    @Override public void onBootPhase(int phase) {\n        if (phase == PHASE_SYSTEM_SERVICES_READY) {\n            // 重初始化、跨服务依赖、起工作线程——都放这里\n        }\n    }\n}\n// SystemServer 里：mSystemServiceManager.startService(DemoService.class);`}
                note="publishLocalService / LocalServices 还能发布「进程内服务」，免 Binder 直调"
              />
            </div>
          </section>

          {/* F-07 components */}
          <section id="sf-components" className="scroll-mt-10">
            <SectionHead no="F-07" title="四大组件的管家分工" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              AMS 不亲自干活——每个组件都有专职管家。记住「管家类 + 档案对象 + 入口方法」三件套，
              任何组件问题都能三步定位：
            </p>
            <ComponentTabs />
          </section>

          {/* F-08 chain */}
          <section id="sf-chain" className="scroll-mt-10">
            <SectionHead no="F-08" title="上下行调用链" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              框架与应用之间是<span className="text-ink font-medium">双向通话</span>：应用经 Manager API 下行调用服务，
              服务经 ApplicationThread 上行回调应用。两条链都走 Binder，方向相反：
            </p>
            <div className="grid md:grid-cols-2 gap-4">
              <div className="rounded-lg border border-edge bg-pane p-5">
                <p className="font-mono text-[10.5px] tracking-[0.22em] text-cyan uppercase mb-4">▼ 下行 · App → 系统</p>
                <ol className="space-y-2.5">
                  {["context.getPackageManager()", "ApplicationPackageManager.getApplicationInfo()", "IPackageManager.Stub.Proxy（Binder 出站）", "PackageManagerService.getApplicationInfo()"].map((st, i) => (
                    <li key={st} className="flex items-center gap-3">
                      <span className="font-mono text-[10.5px] text-faint w-4 shrink-0">{i + 1}</span>
                      <code className="font-mono text-[11.5px] text-[#b8c9d9] break-all">{st}</code>
                    </li>
                  ))}
                </ol>
                <p className="mt-4 text-[12px] leading-relaxed text-faint">
                  <span className="text-cyan">▸</span> 规律：每个 XxxManager 背后都有一个 IXxxService.Stub.Proxy。
                </p>
              </div>
              <div className="rounded-lg border border-edge bg-pane p-5">
                <p className="font-mono text-[10.5px] tracking-[0.22em] text-amber uppercase mb-4">▲ 上行 · 系统 → App</p>
                <ol className="space-y-2.5">
                  {["AMS 持有 ApplicationThread 的 Proxy", "scheduleTransaction() 下发事务", "ActivityThread.H 主线程分发", "Instrumentation → 你的 onCreate()"].map((st, i) => (
                    <li key={st} className="flex items-center gap-3">
                      <span className="font-mono text-[10.5px] text-faint w-4 shrink-0">{i + 1}</span>
                      <code className="font-mono text-[11.5px] text-[#b8c9d9] break-all">{st}</code>
                    </li>
                  ))}
                </ol>
                <p className="mt-4 text-[12px] leading-relaxed text-faint">
                  <span className="text-amber">▸</span> 你的每个回调，都是系统经这条链「打」进来的。
                </p>
              </div>
            </div>
          </section>

          {/* F-09 hidden api */}
          <section id="sf-hidden" className="scroll-mt-10">
            <SectionHead no="F-09" title="隐藏 API 与平台特权" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              @hide 只是源码级遮罩，真正的闸门在运行时：Android 9 起，ART 对非 SDK 接口分白名单 / 灰名单 / 黑名单三级强制。
              框架开发者必须搞清自己站在闸门哪一侧：
            </p>
            <SpecTable
              head={["身份", "限制", "典型场景"]}
              rows={[
                ["普通第三方应用", "黑名单直接拒绝，灰名单警告后拒绝", "反射拿 IActivityManager——此路不通"],
                ["平台签名应用", "默认豁免多数限制", "Settings、SystemUI 与厂商预装"],
                ["系统镜像内代码", "不受限，可直接引用 internal API", "你自己编进 frameworks 的代码"],
              ]}
            />
            <div className="mt-5 space-y-5">
              <CodeBlock
                title="terminal · 调试期临时放开（仅限 userdebug）"
                code={`adb shell settings put global hidden_api_policy 1   # 放开\nadb shell settings get global hidden_api_policy\n# 恢复：adb shell settings delete global hidden_api_policy\n\n# 查看某接口属于哪个名单\nadb shell dumpsys package hidden-api | grep <类名>`}
                note="user 版设备此开关无效——这正是它防滥用的设计"
              />
              <Callout tone="warn" title="灰名单会逐年收紧">
                每个版本都有一批接口从灰名单移入黑名单。依赖隐藏 API 的功能在下一次 OTA 后可能集体失效——
                正经解法永远是把能力做进系统镜像，或改用公开 API + 平台签名。
              </Callout>
            </div>
          </section>

          {/* F-10 workflow */}
          <section id="sf-workflow" className="scroll-mt-10">
            <SectionHead no="F-10" title="框架开发工作流" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              框架迭代的闭环：改 → 只编动过的模块 → push → 重启验证。选对编译目标能把循环从 40 分钟压到几分钟：
            </p>
            <div className="space-y-5">
              <CodeBlock
                title="terminal · 标准迭代循环"
                code={`# 1) 改了 services/core 里的 AMS：只编 services.core\nm services.core -j$(nproc)\n\n# 2) 改了 core/java 的 API：编 framework\nm framework -j$(nproc)\n\n# 3) push 并重启（userdebug 需先 root + remount）\nadb root && adb remount\nadb push $OUT/system/framework/services.jar /system/framework/\nadb push $OUT/system/framework/framework.jar /system/framework/\nadb reboot`}
                note="只改 SystemUI 时更快：m SystemUI && adb push …/SystemUI.apk /system/priv-app/SystemUI/"
              />
              <CodeBlock
                title="java · 框架里的日志姿势"
                code={`import android.util.Slog;\n\nSlog.i(TAG, "DemoService ready");   // 写进 system 缓冲区\nSlog.wtf(TAG, "should never happen"); // 触发 dropbox 记录，谨慎使用`}
                note="查看：adb logcat -b system -s TAG —— 不是默认的 main 缓冲区"
              />
            </div>
          </section>

          {/* F-11 src */}
          <section id="sf-src" className="scroll-mt-10">
            <SectionHead no="F-11" title="源码索引（点按复制）" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              本篇涉及的全部入口分三组。建议在 Code Search 里把这几个目录设为常用书签：
            </p>
            <SrcIndex />
          </section>

          {/* F-12 checks */}
          <section id="sf-checks" className="scroll-mt-10">
            <SectionHead no="F-12" title="实践清单" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              六项全部点亮即视为吃透本子系统的「地图层」——深挖某个服务时，回到阶段 03 的旅程图对照：
            </p>
            <Checklist
              items={CHECKS}
              state={checks}
              toggle={toggle}
              milestone="SF"
              completeMsg="应用框架深度篇通关。下一步：回到阶段 03，把 startActivity 旅程再走一遍——这次每一步都有名字了。"
            />
          </section>

          {/* F-13 faq */}
          <section id="sf-faq" className="scroll-mt-10">
            <SectionHead no="F-13" title="常见坑与排障" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              框架开发的坑集中在「改动不生效」和「权限身份」两类：
            </p>
            <FaqList faqs={FAQS} />
          </section>
        </>
      )}
    </LessonShell>
  );
}
