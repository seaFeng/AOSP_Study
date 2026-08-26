import { useState } from "react";
import type { Stage } from "./data";
import type { Check, Faq, LessonSection } from "./lessonKit";
import { Callout, Checklist, FaqList, LessonShell, SectionHead, SpecTable } from "./lessonKit";
import { Chip, CodeBlock } from "./lib";

const SUB_STAGE: Stage = {
  id: "sub-framework", no: "03", title: "应用框架", en: "App Framework · Deep Dive", hours: "", tone: "amber",
  goal: "system_server 里住着一百多个系统服务，框架层就是它们的集体宿舍。本篇用生命周期状态机与输入分发模拟器，把 AMS / WMS / PMS 的协作讲透。",
  modules: [],
};

const SECTIONS: LessonSection[] = [
  { id: "fw-position", no: "F-01", title: "全景定位" },
  { id: "fw-lifecycle", no: "F-02", title: "Activity 生命周期状态机" },
  { id: "fw-ams", no: "F-03", title: "AMS：进程与组件的裁判" },
  { id: "fw-wms", no: "F-04", title: "WMS：窗口的仲裁者" },
  { id: "fw-input", no: "F-05", title: "输入事件分发模拟器" },
  { id: "fw-pms", no: "F-06", title: "PMS：APK 的户籍科" },
  { id: "fw-content", no: "F-07", title: "ContentProvider 与广播" },
  { id: "fw-src", no: "F-08", title: "源码索引（点按复制）" },
  { id: "fw-checks", no: "F-09", title: "实践清单" },
  { id: "fw-faq", no: "F-10", title: "常见坑与排障" },
];

const SYSTEM_TREE = [
  ["ActivityThread", "应用进程的主线：main()、Handler H、事务执行器", "frameworks/base/core/java/android/app/ActivityThread.java"],
  ["system_server", "100+ 系统服务的宿主，Zygote 的直系子进程", "frameworks/base/services/java/com/android/server/SystemServer.java"],
  ["ServiceManager", "Binder 黄页，所有服务按名注册", "frameworks/native/cmds/servicemanager/"],
  ["WindowManager", "应用侧的窗口句柄，背后是 WMS", "frameworks/base/core/java/android/view/WindowManager.java"],
] as const;

type LcState = { id: string; name: string; desc: string };
const LC_STATES: LcState[] = [
  { id: "created", name: "Created", desc: "performLaunchActivity 完成：实例已创建、onCreate 已调用，但用户还看不见。" },
  { id: "started", name: "Started", desc: "onStart 之后：Activity 可见但不在前台，不能交互——比如被一个半透明对话框挡住。" },
  { id: "resumed", name: "Resumed", desc: "前台态：onResume 已调用，输入事件派发给它。这是用户正在操作的唯一 Activity。" },
  { id: "paused", name: "Paused", desc: "让位中：新 Activity 覆盖上来，onPause 被调用。此刻不能做耗时操作，否则拖慢转场。" },
  { id: "stopped", name: "Stopped", desc: "完全不可见：onStop 之后。系统内存紧张时它是第一批被回收的对象。" },
  { id: "destroyed", name: "Destroyed", desc: "finish 或系统回收：onDestroy 是最后遗言，之后实例从 ActivityRecord 中除名。" },
];
const LC_EDGES: [string, string, string][] = [
  ["created", "started", "onStart"],
  ["started", "resumed", "onResume"],
  ["resumed", "paused", "onPause"],
  ["paused", "stopped", "onStop"],
  ["paused", "resumed", "onResume（重新回前台）"],
  ["stopped", "destroyed", "onDestroy"],
];

const AMS_ROWS = [
  ["进程创建", "startProcessLocked → Zygote fork", "每个应用进程都是 AMS 向 Zygote 订的货"],
  ["优先级", "oom_adj 分档：前台 / 可见 / 服务 / 缓存", "内存紧张时按档位从后往前杀"],
  ["广播队列", "foreground / background 两条队列", "后台广播延迟派发，保护前台流畅"],
  ["Watchdog", "监控关键服务线程是否卡死", "卡死 60s 触发 dump 并重启 runtime"],
] as const;

const WMS_ROWS = [
  ["addWindow", "校验令牌、分配 WindowState", "没有合法 token 的窗口直接被拒"],
  ["relayoutWindow", "为窗口申请 Surface", "尺寸变化时重新分配 Buffer"],
  ["Z 序", "WindowStateAnimator 排定叠放", "状态栏 / 导航栏永远在应用之上"],
  ["转场", "AppTransition 编排动画", "Android 10 后交给 SurfaceControl"],
] as const;

type InputStep = { name: string; layer: "native" | "java"; desc: string };
const INPUT_STEPS: InputStep[] = [
  { name: "InputReader", layer: "native", desc: "从 /dev/input 读原始事件，加工成 NotifyArgs（坐标、压力、设备 ID）。" },
  { name: "InputDispatcher", layer: "native", desc: "找目标窗口（焦点 / 触点所在层），把事件压进该窗口的队列；超时会报 ANR。" },
  { name: "ViewRootImpl", layer: "java", desc: "WindowInputEventReceiver 收到事件，交给 DecorView 开始分发。" },
  { name: "dispatchTouchEvent", layer: "java", desc: "Activity → ViewGroup 递归向下；onInterceptTouchEvent 任何一层可以半路截胡。" },
  { name: "onTouch / onClick", layer: "java", desc: "叶子 View 消费事件。没人消费则逐层回传 onTouchEvent，最终 Activity 兜底。" },
];

const PMS_FLOWS = [
  ["扫描", "installd 拷贝 APK → PMS 解析 manifest 与签名", "packages.xml 更新"],
  ["权限", "声明登记 ≠ 拥有：危险权限等运行时弹窗", "PermissionManager 记账"],
  ["编译", "dex2oat 按策略预编译（见阶段 05）", ".odex 落到应用私有目录"],
] as const;

type SrcItem = { path: string; note: string };
const SRC_INDEX: { group: string; items: SrcItem[] }[] = [
  { group: "服务端（system_server）", items: [
    { path: "frameworks/base/services/core/java/com/android/server/am/", note: "AMS：进程、广播、ContentProvider" },
    { path: "frameworks/base/services/core/java/com/android/server/wm/", note: "ATMS + WMS：Activity 栈与窗口" },
    { path: "frameworks/base/services/core/java/com/android/server/pm/", note: "PMS：安装、签名、权限" },
  ]},
  { group: "应用侧 SDK", items: [
    { path: "frameworks/base/core/java/android/app/Activity.java", note: "Activity 生命周期回调" },
    { path: "frameworks/base/core/java/android/app/ActivityThread.java", note: "应用进程主线" },
    { path: "frameworks/base/core/java/android/view/View.java", note: "事件分发：dispatchTouchEvent 链" },
  ]},
  { group: "输入子系统", items: [
    { path: "frameworks/native/services/inputflinger/reader/", note: "InputReader：原始事件加工" },
    { path: "frameworks/native/services/inputflinger/dispatcher/", note: "InputDispatcher：目标选择与 ANR" },
  ]},
];

const FAQS: Faq[] = [
  { q: "onSaveInstanceState 到底什么时机被调？", a: "系统认为 Activity「可能被销毁」时：按 Home、转屏、内存回收前。注意：用户主动 finish 不会触发——那是确定性死亡，不需要存档。Android 9 后它被挪到 onStop 之前、onPause 之后。" },
  { q: "Service 和 IntentService 还推荐用吗？", a: "IntentService 已废弃：后台限制下它随时被杀。定时任务用 WorkManager，前台长任务用带通知的 foreground service，即时执行用新的 JobIntentService 替代方案。" },
  { q: "为什么 ContentProvider 在 Application.onCreate 之前初始化？", a: "进程启动时 AMS 要求先发布 provider 再让应用跑代码——别的进程可能正等着查询它。所以 provider 的 onCreate 里拿不到自定义初始化结果，这是启动优化的经典陷阱。" },
  { q: "广播注册在清单里和代码里有区别吗？", a: "Android 8 起大部分隐式广播禁止静态注册（清单声明收不到）。例外是少数系统广播（开机、包变化）。动态注册随组件生命周期，静态注册随应用常驻——按需选择。" },
  { q: "ATMS 和 WMS 都在 wm 包，什么关系？", a: "Android 10 重构后二者同包协作：ATMS 管「Activity 在哪个栈、什么状态」，WMS 管「窗口画在哪、怎么动」。一次转场由 ATMS 发起、WMS 执行动画，ActivityRecord 与 WindowState 一一对应。" },
];

const CHECKS: Check[] = [
  { id: "c1", text: "画出六态生命周期图，标出每条边的回调" },
  { id: "c2", text: "dumpsys activity 找到自家 Activity 的 state 与 task" },
  { id: "c3", text: "在 ViewGroup 里演示一次事件拦截并解释路线变化" },
  { id: "c4", text: "解释 oom_adj 分档与后台进程被杀的次序" },
  { id: "c5", text: "说清 ContentProvider 先于 Application 初始化的原因" },
  { id: "c6", text: "在 frameworks/base 改一行日志并验证转场流程" },
];

function LifecycleLab() {
  const [sel, setSel] = useState("resumed");
  const st = LC_STATES.find((x) => x.id === sel)!;
  const related = LC_EDGES.filter(([a, b]) => a === sel || b === sel);
  return (
    <div className="rounded-lg border border-edge bg-pane overflow-hidden">
      <div className="p-5">
        <div className="flex flex-wrap items-center gap-2.5">
          {LC_STATES.map((x) => (
            <button key={x.id} onClick={() => setSel(x.id)} className={`font-mono text-[12px] px-3.5 py-2 rounded-lg border-2 transition-all duration-300 ${sel === x.id ? "border-amber/60 bg-amber/[0.1] text-amber scale-[1.04]" : "border-edge text-dim hover:border-edge2 hover:text-ink"}`} aria-pressed={sel === x.id}>
              {x.name}
            </button>
          ))}
        </div>
        <div key={sel} className="panel-in mt-5 grid sm:grid-cols-[1fr_260px] gap-5">
          <div className="rounded-lg border border-edge bg-abyss/60 px-5 py-4">
            <p className="font-display font-bold text-[15px] text-ink">{st.name}</p>
            <p className="mt-2 text-[13px] leading-[1.85] text-dim">{st.desc}</p>
          </div>
          <div>
            <p className="font-mono text-[10.5px] tracking-[0.22em] text-faint uppercase mb-2.5">相关的边</p>
            <ul className="space-y-2">
              {related.map(([a, b, cb]) => (
                <li key={`${a}-${b}-${cb}`} className="font-mono text-[11.5px] text-dim flex items-center gap-2">
                  <span className={a === sel ? "text-amber" : ""}>{a}</span>
                  <svg width="16" height="10" viewBox="0 0 22 12" fill="none" className="text-droid/70 shrink-0"><path d="M1 6h18m-5-5 5 5-5 5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
                  <span className={b === sel ? "text-amber" : ""}>{b}</span>
                  <span className="text-faint">· {cb}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}

function InputLab() {
  const [cur, setCur] = useState(0);
  const s = INPUT_STEPS[cur];
  return (
    <div className="rounded-lg border border-edge bg-pane overflow-hidden">
      <div className="p-5">
        <div className="flex flex-wrap items-center gap-y-2.5">
          {INPUT_STEPS.map((x, i) => (
            <span key={x.name} className="flex items-center">
              <button onClick={() => setCur(i)} className={`font-mono text-[11.5px] px-3 py-1.5 rounded-lg border transition-all duration-300 ${i === cur ? "border-cyan/60 bg-cyan/[0.1] text-cyan" : i < cur ? "border-droid/40 text-droid" : "border-edge text-faint hover:text-dim"}`}>
                {i + 1}. {x.name}
              </button>
              {i < INPUT_STEPS.length - 1 && (
                <svg width="20" height="10" viewBox="0 0 22 12" fill="none" className={`mx-1.5 transition-colors duration-300 ${i < cur ? "text-droid/70" : "text-edge2"}`}><path d="M1 6h18m-5-5 5 5-5 5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
              )}
            </span>
          ))}
        </div>
        <div key={cur} className="panel-in mt-5 rounded-lg border border-edge bg-abyss/60 px-5 py-4 flex items-start gap-3">
          <span className={`font-mono text-[10px] px-2 py-0.5 rounded border shrink-0 mt-0.5 ${s.layer === "native" ? "text-amber border-amber/40" : "text-cyan border-cyan/40"}`}>
            {s.layer === "native" ? "native 层" : "Java 层"}
          </span>
          <p className="text-[13px] leading-[1.85] text-dim">{s.desc}</p>
        </div>
      </div>
    </div>
  );
}

function SrcIndex() {
  const [copied, setCopied] = useState<string | null>(null);
  const copy = async (p: string) => {
    try { await navigator.clipboard.writeText(p); setCopied(p); window.setTimeout(() => setCopied((c) => (c === p ? null : c)), 1400); } catch { setCopied(null); }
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
                <button key={it.path} onClick={() => copy(it.path)} className="w-full flex flex-col sm:flex-row sm:items-center gap-x-4 gap-y-1 px-5 py-3 text-left transition-colors duration-200 hover:bg-pane2/50 group" aria-label={`复制路径 ${it.path}`}>
                  <code className={`font-mono text-[11.5px] shrink-0 transition-colors duration-200 break-all sm:w-[54%] ${on ? "text-droid" : "text-cyan/90"}`}>{it.path}</code>
                  <span className="text-[12.5px] text-dim flex-1">{it.note}</span>
                  <span className={`font-mono text-[10.5px] shrink-0 transition-all duration-200 ${on ? "text-droid opacity-100" : "text-faint opacity-0 group-hover:opacity-100"}`}>{on ? "✓ 已复制" : "点击复制"}</span>
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

export function SubsystemFramework({ onClose }: { onClose: () => void }) {
  return (
    <LessonShell stage={SUB_STAGE} kicker="Subsystem Deep Dive · 03 / 08 应用框架" bigLabel="S3" sections={SECTIONS} checkKey="aosp-subsystem-framework-checks" checks={CHECKS} onClose={onClose}
      chips={<><Chip tone="amber">角色 · 系统服务的大脑</Chip><Chip tone="plain">100+ 系统服务</Chip><Chip tone="green">主源 · frameworks/base</Chip><Chip tone="cyan">联动 · 阶段 03 Framework 核心</Chip></>}
    >
      {({ checks, toggle }) => (
        <>
          <section id="fw-position" className="scroll-mt-10">
            <SectionHead no="F-01" title="全景定位" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              应用眼里的一切「系统能力」，都是 framework 层服务的投影。先认清四个主角：
            </p>
            <div className="grid sm:grid-cols-2 gap-3.5">
              {SYSTEM_TREE.map(([t, d, p]) => (
                <div key={t} className="group rounded-lg border border-edge bg-pane p-5 transition-all duration-300 hover:border-amber/40 hover:-translate-y-[2px]">
                  <p className="font-display font-bold text-[14px] text-ink font-mono">{t}</p>
                  <p className="mt-2 text-[12.5px] leading-relaxed text-dim">{d}</p>
                  <code className="mt-3 block font-mono text-[10.5px] text-faint break-all">{p}</code>
                </div>
              ))}
            </div>
          </section>

          <section id="fw-lifecycle" className="scroll-mt-10">
            <SectionHead no="F-02" title="Activity 生命周期状态机" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">生命周期不是线性流程，而是一台<span className="text-ink font-medium">六态状态机</span>：点任意状态，看它的含义与所有进出的边：</p>
            <LifecycleLab />
            <div className="mt-5">
              <Callout tone="note" title="配置变化是隐形重启">转屏 / 深色模式切换会 destroy 再 create 整个 Activity。不想重启就声明 android:configChanges，或把状态交给 ViewModel——它是跨重建幸存的官方答案。</Callout>
            </div>
          </section>

          <section id="fw-ams" className="scroll-mt-10">
            <SectionHead no="F-03" title="AMS：进程与组件的裁判" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">Android 10 之后 AMS 交出了 Activity 栈，专管四件事：</p>
            <SpecTable head={["职责", "机制", "备注"]} rows={AMS_ROWS} />
            <div className="mt-5">
              <CodeBlock
                title="terminal · 看 AMS 眼里的世界"
                code={`adb shell dumpsys activity processes | grep -A3 com.example\n# 看 oom adj、进程状态、关联组件\nadb shell dumpsys activity oom`}
              />
            </div>
          </section>

          <section id="fw-wms" className="scroll-mt-10">
            <SectionHead no="F-04" title="WMS：窗口的仲裁者" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">每个可见的像素区域都是一个 Window。WMS 的核心 API 对应四个动作：</p>
            <SpecTable head={["动作", "内部机制", "备注"]} rows={WMS_ROWS} />
            <div className="mt-5">
              <CodeBlock title="terminal · 窗口全景" code={`adb shell dumpsys window | grep -E "mCurrentFocus|mFocusedApp"\nadb shell dumpsys window windows | grep -B2 -A8 com.example`} />
            </div>
          </section>

          <section id="fw-input" className="scroll-mt-10">
            <SectionHead no="F-05" title="输入事件分发模拟器" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">一次触摸从硬件到你的 onClick 要过五站，跨越 native 与 Java 两层。点站点逐步看：</p>
            <InputLab />
            <div className="mt-5">
              <Callout tone="warn" title="ANR 的输入侧成因">InputDispatcher 派发后默认等 5 秒回应；应用主线程卡住，事件积压，5 秒一到就是那条著名的「应用无响应」。所有输入卡顿最终都是主线程卡顿。</Callout>
            </div>
          </section>

          <section id="fw-pms" className="scroll-mt-10">
            <SectionHead no="F-06" title="PMS：APK 的户籍科" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">安装一个 APK，PMS 走三步：</p>
            <div className="rounded-lg border border-edge bg-pane divide-y divide-edge/60 overflow-hidden">
              {PMS_FLOWS.map(([t, d, o]) => (
                <div key={t} className="flex flex-wrap sm:flex-nowrap items-baseline gap-x-4 gap-y-1 px-5 py-3 transition-colors duration-200 hover:bg-pane2/50">
                  <span className="font-display font-bold text-[14px] text-ink w-[70px] shrink-0">{t}</span>
                  <span className="text-[13px] text-dim flex-1">{d}</span>
                  <code className="font-mono text-[11px] text-faint">{o}</code>
                </div>
              ))}
            </div>
          </section>

          <section id="fw-content" className="scroll-mt-10">
            <SectionHead no="F-07" title="ContentProvider 与广播" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              组件间数据共享的官方通道是 ContentProvider：跨进程时它走 Binder，同进程时直连本地对象。广播则是「一对多」的通知机制，Android 8 后隐式广播大幅收紧——静态注册的清单广播大多失效，动态注册成为主流。
            </p>
            <CodeBlock
              title="terminal · 查询与发送"
              code={`adb shell content query --uri content://settings/system\nadb shell am broadcast -a com.example.ACTION_TEST`}
            />
          </section>

          <section id="fw-src" className="scroll-mt-10">
            <SectionHead no="F-08" title="源码索引（点按复制）" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">三组入口，服务端 / 应用侧 / 输入子系统：</p>
            <SrcIndex />
          </section>

          <section id="fw-checks" className="scroll-mt-10">
            <SectionHead no="F-09" title="实践清单" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">六项全部点亮即视为吃透本子系统：</p>
            <Checklist items={CHECKS} state={checks} toggle={toggle} milestone="FW" completeMsg="应用框架深度篇通关。四大组件的幕后机制已无盲区。" />
          </section>

          <section id="fw-faq" className="scroll-mt-10">
            <SectionHead no="F-10" title="常见坑与排障" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">框架层的坑多是「版本行为变化」，五个高频场景：</p>
            <FaqList faqs={FAQS} />
          </section>
        </>
      )}
    </LessonShell>
  );
}
