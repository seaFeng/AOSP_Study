import { useEffect, useState } from "react";
import { STAGES } from "./data";
import type { Stage } from "./data";
import type { Check, Faq, LessonSection } from "./lessonKit";
import { Callout, Checklist, FaqList, LessonShell, SectionHead, SpecTable } from "./lessonKit";
import { Chip, CodeBlock, useReducedMotion } from "./lib";

const SECTIONS: LessonSection[] = [
  { id: "l4-goals", no: "4.1", title: "学习目标" },
  { id: "l4-journey", no: "4.2", title: "一帧的旅程" },
  { id: "l4-view", no: "4.3", title: "View 渲染管线" },
  { id: "l4-sf", no: "4.4", title: "SurfaceFlinger 合成" },
  { id: "l4-vsync", no: "4.5", title: "VSYNC 与缓冲策略" },
  { id: "l4-hwc", no: "4.6", title: "GPU 与硬件合成器" },
  { id: "l4-src", no: "4.7", title: "源码索引（点按复制）" },
  { id: "l4-trace", no: "4.8", title: "跟踪与调试实战" },
  { id: "l4-checks", no: "4.9", title: "阶段验收清单" },
  { id: "l4-faq", no: "4.10", title: "常见坑与排障" },
];

const OBJECTIVES = [
  ["讲得清", "说清一帧画面从 View.draw 到屏幕亮起的八站旅程，不漏线程边界"],
  ["追得到", "用 dumpsys SurfaceFlinger 在真机上找到自家应用的 Layer"],
  ["看得见", "看懂 gfxinfo 与 Perfetto 轨道，把「卡」量化成毫秒"],
  ["调得顺", "解释 VSYNC 相位、Triple Buffering 与丢帧的因果关系"],
] as const;

type FrameStep = { name: string; thread: "ui" | "rt" | "sf" | "disp"; who: string; path: string; points: string[] };
const THREAD_META: Record<FrameStep["thread"], { label: string; cls: string }> = {
  ui: { label: "UI 线程", cls: "text-cyan border-cyan/40 bg-cyan/[0.08]" },
  rt: { label: "RenderThread", cls: "text-amber border-amber/40 bg-amber/[0.08]" },
  sf: { label: "SurfaceFlinger", cls: "text-droid border-droid/40 bg-droid/[0.08]" },
  disp: { label: "显示链路", cls: "text-rose border-rose/40 bg-rose/[0.08]" },
};

const FRAME: FrameStep[] = [
  { name: "VSYNC 到来", thread: "ui", who: "显示节拍器敲响，Choreographer 唤醒 UI 线程", path: "frameworks/base/core/java/android/view/Choreographer.java", points: ["VSYNC-app 信号经 SurfaceFlinger 分发", "Choreographer 按 input → animation → traversal 顺序派发", "一帧的倒计时正式开始"] },
  { name: "View 遍历", thread: "ui", who: "performTraversals 三部曲：测量、布局、记录", path: "frameworks/base/core/java/android/view/ViewRootImpl.java", points: ["measure 自顶向下量尺寸", "layout 摆放每个 View 的位置", "draw 不真正画像素，只录制显示列表"] },
  { name: "录制显示列表", thread: "ui", who: "硬件加速下 UI 线程产出的是「绘制指令」", path: "frameworks/base/graphics/java/android/graphics/RecordingCanvas.java", points: ["RenderNode 记录 draw 调用序列", "属性动画只改 RenderNode，不重录", "这是 Android 动画流畅的底层原因"] },
  { name: "RenderThread 回放", thread: "rt", who: "专职渲染线程接管，UI 线程随即解放", path: "frameworks/base/libs/hwui/renderthread/RenderProxy.cpp", points: ["syncFrameState 同步显示列表", "逐条回放为 OpenGL/Vulkan 命令", "UI 线程已可处理下一帧输入"] },
  { name: "GPU 光栅化", thread: "rt", who: "显示列表变成真实像素，写入 Buffer", path: "frameworks/base/libs/hwui/pipeline/skia/SkiaOpenGLPipeline.cpp", points: ["Skia 把命令流提交给 GPU 驱动", "像素写入从 BufferQueue 借来的 GraphicBuffer", "耗时大头：过度绘制与巨型纹理"] },
  { name: "入队 BufferQueue", thread: "rt", who: "生产端把画好的 Buffer 交给队列", path: "frameworks/native/libs/gui/BufferQueueProducer.cpp", points: ["queueBuffer 附带时间戳与 damage 区域", "BufferQueue 是生产者/消费者的解耦点", "队列满则背压，自然限帧"] },
  { name: "SurfaceFlinger 合成", thread: "sf", who: "VSYNC-sf 到达，收集各 Layer 合成整屏", path: "frameworks/native/services/surfaceflinger/SurfaceFlinger.cpp", points: ["按 Z 序排列所有可见 Layer", "能硬件叠加的交给 HWC，其余 GPU 合成", "输出一整帧 framebuffer"] },
  { name: "HWC 上屏", thread: "disp", who: "显示控制器把帧扫描到面板", path: "hardware/interfaces/graphics/composer/", points: ["Display HAL 接管 framebuffer", "面板按自身刷新率扫描显示", "用户终于看见这一帧"] },
];

const VIEW_ROWS = [
  ["RenderNode", "一棵 View 的绘制录像带", "属性动画改它即可，不触发重绘"],
  ["DisplayList", "RenderNode 里的指令序列", "draw 阶段录制，RenderThread 回放"],
  ["硬件加速", "5.0 起默认开启的绘制模式", "software 模式已属维护状态"],
  ["invalidate", "请求重绘的入口", "只标脏，真正绘制在下一轮遍历"],
] as const;

const BUFFER_STATES = [
  ["FREE", "空闲：可被 dequeue 借走", "text-faint"],
  ["DEQUEUED", "已借出：App 正在往里画", "text-cyan"],
  ["QUEUED", "已入队：画完了等合成", "text-amber"],
  ["ACQUIRED", "已取走：SurfaceFlinger 使用中", "text-droid"],
] as const;

const HWC_ROWS = [
  ["DEVICE 叠加", "显示控制器直接扫描多层 Buffer", "零 GPU 参与，最省电"],
  ["CLIENT 合成", "GPU 先把多层画成一张图再显示", "圆角、模糊等效果必走此路"],
  ["混合策略", "简单层硬件叠、复杂层 GPU 合", "HWC 每帧动态决策"],
] as const;

type SrcItem = { path: string; note: string };
const SRC_INDEX: { group: string; items: SrcItem[] }[] = [
  { group: "应用侧", items: [
    { path: "frameworks/base/core/java/android/view/ViewRootImpl.java", note: "窗口与 View 树的桥，遍历发起者" },
    { path: "frameworks/base/core/java/android/view/Choreographer.java", note: "VSYNC 订阅与帧回调分发" },
    { path: "frameworks/base/core/java/android/view/ThreadedRenderer.java", note: "Java 侧与 RenderThread 的接口" },
  ]},
  { group: "HWUI 渲染线程", items: [
    { path: "frameworks/base/libs/hwui/renderthread/", note: "RenderThread、RenderProxy、CanvasContext" },
    { path: "frameworks/base/libs/hwui/pipeline/skia/", note: "Skia OpenGL / Vulkan 两条管线" },
  ]},
  { group: "合成与显示", items: [
    { path: "frameworks/native/services/surfaceflinger/", note: "合成器主循环、Scheduler、Layer" },
    { path: "frameworks/native/libs/gui/", note: "BufferQueue 生产者/消费者" },
    { path: "frameworks/native/libs/ui/", note: "GraphicBuffer 与像素格式" },
  ]},
  { group: "HWC HAL", items: [
    { path: "hardware/interfaces/graphics/composer/", note: "Composer HAL AIDL 接口" },
    { path: "hardware/libhardware/modules/hwcomposer/", note: "HWC2 参考实现" },
  ]},
];

const FAQS: Faq[] = [
  { q: "120 Hz 屏幕上为什么还是感觉卡？", a: "刷新率只决定「帧槽」多少，帧预算反而从 16.6 ms 压缩到 8.3 ms。UI 线程或 RenderThread 任何一段超时都直接丢槽。先用 gfxinfo framestats 看各段耗时分布，再决定是砍布局层级还是挪动画实现。" },
  { q: "JankStats 说丢了 3 帧，怎么对应到代码？", a: "一帧 16.6 ms，丢 3 帧 ≈ 50 ms 的缺口。打开 Perfetto 的 view 与 gfx 轨道，对照时间轴看缺口落在 measure/layout 还是 GPU 段——前者砍视图层级，后者查过度绘制与大纹理。" },
  { q: "布局里套了十几层，一定卡吗？", a: "层级深不必然卡：measure/layout 是 O(n)，真正致命的是「宽而深」的反复测量（LinearLayout + layout_weight 嵌套）。用 Layout Inspector 看 measure 次数，一个 View 被量三四次就该重构。" },
  { q: "SurfaceView 和 TextureView 怎么选？", a: "视频、相机、游戏画布用 SurfaceView：它有独立 Layer，绕开 View 合成，延迟最低。需要随 View 一起做变换动画才用 TextureView，代价是多一次 GPU 拷贝且更费电。" },
  { q: "想快速验证合成方式改了没？", a: "adb shell dumpsys SurfaceFlinger | grep -A3 <layerName>，看 compositionType 是 DEVICE 还是 CLIENT；再对比打开/关闭「强制 GPU 渲染」的功耗差异，硬件叠加的价值一目了然。" },
];

const CHECKS: Check[] = [
  { id: "c1", text: "默写一帧八站旅程，标出每站所在线程" },
  { id: "c2", text: "用 dumpsys SurfaceFlinger 找到自家应用的 Layer" },
  { id: "c3", text: "解释 Triple Buffering 如何用空间换时间" },
  { id: "c4", text: "gfxinfo 实测：说出应用 p95 帧耗时" },
  { id: "c5", text: "在 Perfetto 里定位一次真实丢帧的元凶段" },
  { id: "c6", text: "说清 HWC DEVICE 与 CLIENT 合成的分工与代价" },
];

function FrameJourney() {
  const reduced = useReducedMotion();
  const [cur, setCur] = useState(0);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (!playing) return;
    if (cur >= FRAME.length - 1) { setPlaying(false); return; }
    const t = window.setTimeout(() => setCur((c) => c + 1), 1600);
    return () => window.clearTimeout(t);
  }, [playing, cur]);
  const play = () => {
    if (reduced) { setCur(FRAME.length - 1); return; }
    setCur(0);
    setPlaying(true);
  };
  const s = FRAME[cur];
  const t = THREAD_META[s.thread];
  return (
    <div className="rounded-lg border border-edge bg-pane overflow-hidden">
      <div className="flex items-center justify-between px-5 h-12 border-b border-edge bg-pane2/60">
        <span className="font-mono text-[11.5px] text-dim"><span className="text-droid">$</span> frame --follow-one</span>
        <div className="flex items-center gap-2">
          {playing && (
            <span className="hidden sm:flex items-center gap-1.5 font-mono text-[10.5px] text-amber"><span className="live-dot inline-block w-1.5 h-1.5 rounded-full bg-amber" />跟踪中</span>
          )}
          <button onClick={play} className="font-mono text-[11.5px] px-3 py-1.5 rounded border border-droid/40 bg-droid/[0.08] text-droid hover:bg-droid/[0.15] transition-colors duration-200 flex items-center gap-1.5">
            <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15l13-7.5L7 4.5Z" /></svg>
            {reduced ? "直接到终点" : cur === FRAME.length - 1 && !playing ? "重新跟踪" : "跟踪一帧"}
          </button>
        </div>
      </div>
      <div className="grid lg:grid-cols-[310px_1fr]">
        <div className="border-b lg:border-b-0 lg:border-r border-edge p-4">
          <ol className="relative">
            <span className="absolute left-[9px] top-2 bottom-2 w-px bg-edge" aria-hidden />
            {FRAME.map((j, i) => {
              const state = i < cur ? "past" : i === cur ? "now" : "future";
              return (
                <li key={j.name}>
                  <button onClick={() => { setPlaying(false); setCur(i); }} className={`relative w-full flex items-center gap-3.5 px-2 py-[7px] rounded text-left transition-all duration-300 ${state === "now" ? "bg-droid/[0.09]" : "hover:bg-pane2/60"}`} aria-current={state === "now"}>
                    <span className={`relative z-10 w-[19px] h-[19px] rounded-full border-2 flex items-center justify-center shrink-0 transition-all duration-300 ${state === "past" ? "bg-droid border-droid" : state === "now" ? "bg-abyss border-droid boot-active-node" : "bg-abyss border-edge2"}`}>
                      {state === "past" ? (
                        <svg width="9" height="9" viewBox="0 0 24 24" fill="none"><path d="M4 12.5 9.5 18 20 6.5" stroke="var(--color-abyss)" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
                      ) : (
                        <span className={`font-mono text-[9px] ${state === "now" ? "text-droid" : "text-faint"}`}>{i + 1}</span>
                      )}
                    </span>
                    <span className={`block text-[13px] font-medium leading-tight transition-colors duration-300 ${state === "now" ? "text-droid2" : state === "past" ? "text-ink" : "text-faint"}`}>{j.name}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </div>
        <div key={cur} className="panel-in p-5 sm:p-6 flex flex-col">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <span className="font-mono text-[11px] text-faint">站点 {cur + 1} / {FRAME.length}</span>
            <span className="font-display font-bold text-xl text-ink">{s.name}</span>
            <span className={`font-mono text-[10.5px] px-2 py-0.5 rounded border ${t.cls}`}>{t.label}</span>
          </div>
          <p className="mt-2.5 text-[13px] text-dim">{s.who}</p>
          <ul className="mt-4 space-y-2.5">
            {s.points.map((p) => (
              <li key={p} className="flex gap-3 text-[13.5px] leading-relaxed">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" className="mt-[3px] shrink-0 text-droid"><path d="M5 12h14m-6-6 6 6-6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
                <span className="text-dim">{p}</span>
              </li>
            ))}
          </ul>
          <div className="mt-auto pt-5">
            <p className="font-mono text-[10.5px] tracking-[0.22em] text-faint uppercase mb-2">代码入口</p>
            <code className="inline-block font-mono text-[11.5px] px-3 py-1.5 rounded bg-abyss border border-edge text-cyan/90 break-all">{s.path}</code>
          </div>
        </div>
      </div>
    </div>
  );
}

function VsyncLab() {
  const reduced = useReducedMotion();
  const [hz, setHz] = useState(60);
  const budget = Math.round(10000 / hz) / 10;
  const ratio = 16.6 / budget;
  return (
    <div className="rounded-lg border border-edge bg-pane overflow-hidden">
      <div className="px-5 py-4 border-b border-edge bg-pane2/50 flex flex-wrap items-center gap-2">
        <span className="font-mono text-[10.5px] tracking-[0.2em] text-faint uppercase mr-1">刷新率</span>
        {[60, 90, 120, 144].map((v) => (
          <button key={v} onClick={() => setHz(v)} className={`font-mono text-[12px] px-3 py-1.5 rounded border transition-all duration-200 ${hz === v ? "border-droid/50 bg-droid/[0.1] text-droid" : "border-edge text-faint hover:text-dim hover:border-edge2"}`}>{v} Hz</button>
        ))}
        <span className="ml-auto font-mono text-[11px] text-dim">帧预算 <span className={budget < 10 ? "text-rose" : "text-droid"}>{budget} ms</span></span>
      </div>
      <div key={hz} className="panel-in p-5 grid sm:grid-cols-[1fr_240px] gap-6">
        <div>
          <p className="font-mono text-[10.5px] tracking-[0.22em] text-faint uppercase mb-3">相对 60 Hz 的预算压缩</p>
          <div className="h-6 rounded bg-edge overflow-hidden">
            <div className={`h-full rounded bar-fill ${budget < 10 ? "bg-rose" : hz > 60 ? "bg-amber" : "bg-droid"}`} style={{ width: `${Math.min(100, (1 / ratio) * 100)}%`, animation: reduced ? "none" : undefined }} />
          </div>
          <p className="mt-3 text-[12.5px] leading-relaxed text-dim">
            {hz === 60
              ? "60 Hz 是基线：UI 线程 + RenderThread + 合成共享 16.6 ms，传统优化资料都以它为标尺。"
              : `${hz} Hz 下每帧只有 ${budget} ms。同样的布局层级与绘制量，在 60 Hz 刚好及格，到这里可能直接丢帧——高刷屏的「卡」往往不是退步，是预算缩水。`}
          </p>
        </div>
        <div className="sm:border-l sm:border-edge sm:pl-6">
          <p className="font-mono text-[10.5px] tracking-[0.22em] text-faint uppercase mb-3">三缓冲流转</p>
          <div className="space-y-2">
            {BUFFER_STATES.map(([st, d, cls], i) => (
              <div key={st} className="flex items-center gap-2.5">
                <span className={`w-2 h-2 rounded-full ${!reduced ? "live-dot" : ""} ${cls.replace("text-", "bg-")}`} style={{ animationDelay: `${i * 0.4}s` }} />
                <code className={`font-mono text-[11px] w-[86px] ${cls}`}>{st}</code>
                <span className="text-[11px] text-faint">{d}</span>
              </div>
            ))}
          </div>
          <p className="mt-3 text-[11.5px] leading-relaxed text-faint">Project Butter 之后 UI / RT / SF 三方相位错开，各占一 Buffer，流水线不停摆。</p>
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
                  <code className={`font-mono text-[11.5px] shrink-0 transition-colors duration-200 break-all sm:w-[52%] ${on ? "text-droid" : "text-cyan/90"}`}>{it.path}</code>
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

export function Lesson04({ onClose, onNavigate, prev, next }: { onClose: () => void; onNavigate?: (id: string) => void; prev?: Stage; next?: Stage }) {
  const stage = STAGES[3];
  return (
    <LessonShell stage={stage} sections={SECTIONS} checkKey="aosp-lesson04-checks" checks={CHECKS} prev={prev} next={next} onClose={onClose} onNavigate={onNavigate}
      chips={<><Chip tone="green">⏱ 约 16 学时</Chip><Chip tone="plain">难度 · 进阶</Chip><Chip tone="cyan">前置 · 阶段 03 通关</Chip><Chip tone="amber">产出 · 一帧旅程图 × 丢帧归因</Chip></>}
    >
      {({ checks, toggle }) => (
        <>
          <section id="l4-goals" className="scroll-mt-10">
            <SectionHead no="4.1" title="学习目标" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              用户感知到的「流畅」，是一条横跨四个线程的流水线。这一章把<span className="text-ink font-medium">一帧的完整旅程</span>拆开，让「卡顿」从此只是一个可以定位的工程问题。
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

          <section id="l4-journey" className="scroll-mt-10">
            <SectionHead no="4.2" title="一帧的旅程" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">点「跟踪一帧」，看一个画面如何穿过 UI 线程、RenderThread、SurfaceFlinger 与显示链路——<span className="text-ink font-medium">线程徽章</span>标出了每一次交接。</p>
            <FrameJourney />
          </section>

          <section id="l4-view" className="scroll-mt-10">
            <SectionHead no="4.3" title="View 渲染管线" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">硬件加速的本质：UI 线程不再画像素，而是<span className="text-ink font-medium">录制指令</span>。四个名词撑起这套机制：</p>
            <SpecTable head={["名词", "是什么", "为什么重要"]} rows={VIEW_ROWS} />
            <div className="mt-5 space-y-5">
              <CodeBlock
                title="java · performTraversals 的三段式（ViewRootImpl 精简）"
                code={`// frameworks/base/core/java/android/view/ViewRootImpl.java\nprivate void performTraversals() {\n    performMeasure(childWidth, childHeight);   // 量\n    performLayout(lp, mWidth, mHeight);        // 摆\n    performDraw();                             // 录（硬件加速下）\n}`}
                note="软件绘制时代 performDraw 真的画像素；硬件加速下它只把指令录进 RenderNode"
              />
              <Callout tone="warn" title="UI 线程是单点故障">遍历期间 UI 线程被任何长任务占用（序列化、正则、同步 Binder），整条流水线的第一站就断了——这就是「主线程卡顿」的底层含义。</Callout>
            </div>
          </section>

          <section id="l4-sf" className="scroll-mt-10">
            <SectionHead no="4.4" title="SurfaceFlinger 合成" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">每个窗口是一块 Layer，SurfaceFlinger 是总装车间：收 Buffer、排 Z 序、合成、交付。记住它的主循环节拍，dumpsys 输出就读得懂了。</p>
            <div className="rounded-lg border border-edge bg-pane p-5">
              <div className="flex flex-wrap items-center gap-y-2.5">
                {["等待 VSYNC-sf", "收集可见 Layer", "决定合成策略", "HWC 提交 / GPU 合成", "Present 上屏"].map((f, i, arr) => (
                  <span key={f} className="flex items-center">
                    <code className="font-mono text-[12px] px-3 py-1.5 rounded bg-abyss border border-edge text-droid/90">{f}</code>
                    {i < arr.length - 1 && <svg width="22" height="12" viewBox="0 0 22 12" fill="none" className="mx-1.5 text-droid/70"><path d="M1 6h18m-5-5 5 5-5 5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>}
                  </span>
                ))}
              </div>
              <p className="mt-4 text-[12.5px] leading-relaxed text-faint"><span className="text-droid">▸</span> SurfaceFlinger.cpp 的 onMessageReceived 与 commit/present 两段是这个循环的源码骨架。</p>
            </div>
          </section>

          <section id="l4-vsync" className="scroll-mt-10">
            <SectionHead no="4.5" title="VSYNC 与缓冲策略" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">刷新率越高，帧预算越紧。切换下面的刷新率，直观感受预算压缩与三缓冲的分工：</p>
            <VsyncLab />
            <div className="mt-5">
              <Callout tone="note" title="为什么有两个 VSYNC？">VSYNC-app 唤醒应用画帧，VSYNC-sf 唤醒合成器收帧，二者相位错开约半帧——流水线三段（UI / RT / SF）才能同时开工而不互相等待。</Callout>
            </div>
          </section>

          <section id="l4-hwc" className="scroll-mt-10">
            <SectionHead no="4.6" title="GPU 与硬件合成器" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">HWC（Hardware Composer）是显示控制器自带的合成能力，能绕开 GPU 直接叠层上屏：</p>
            <SpecTable head={["策略", "机制", "代价 / 收益"]} rows={HWC_ROWS} />
            <div className="mt-5 space-y-5">
              <CodeBlock
                title="terminal · 查看每层的合成方式"
                code={`adb shell dumpsys SurfaceFlinger | grep -B2 -A6 "compositionType"\n# compositionType=DEVICE  ← 硬件叠加，省电\n# compositionType=CLIENT  ← GPU 合成，能力全但费电`}
              />
              <Callout tone="tip" title="SurfaceControl 时代">Android 10 起 SurfaceFlinger 事务化（SurfaceControl.Transaction），转场动画可以在合成器侧编排，不再占用 UI 线程——这是新版系统转场更顺的架构原因。</Callout>
            </div>
          </section>

          <section id="l4-src" className="scroll-mt-10">
            <SectionHead no="4.7" title="源码索引（点按复制）" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">图形栈横跨 Java、C++ 与 HAL 三层，四组入口按旅程顺序排列：</p>
            <SrcIndex />
          </section>

          <section id="l4-trace" className="scroll-mt-10">
            <SectionHead no="4.8" title="跟踪与调试实战" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">四件武器，从粗到细量化每一帧：</p>
            <div className="space-y-5">
              <CodeBlock title="武器 1 · gfxinfo：帧耗时分布" code={`adb shell dumpsys gfxinfo com.example.app framestats\n# Draw / Prepare / Process / Execute 四段毫秒数\n# 关注 p95 而非平均值——卡顿是长尾问题`} />
              <CodeBlock title="武器 2 · dumpsys SurfaceFlinger：Layer 全景" code={`adb shell dumpsys SurfaceFlinger\n# 每个 Layer 的尺寸、格式、compositionType、刷新状态\nadb shell dumpsys SurfaceFlinger --latency <layer>`} />
              <CodeBlock title="武器 3 · Perfetto：帧级时间轴" code={`# https://ui.perfetto.dev 打开抓取文件\n# 轨道：view（UI 线程遍历）/ gfx（RenderThread）/ surfaceflinger\n# 红色 FrameMissed 切片 = 一帧超预算`} />
              <CodeBlock title="武器 4 · 开发者选项可视化" code={`# 「GPU 呈现模式分析」：每帧一根柱，三段颜色对应 UI/同步/GPU\n# 「调试 GPU 过度绘制」：红 = 同像素被画 4 次以上`} />
            </div>
          </section>

          <section id="l4-checks" className="scroll-mt-10">
            <SectionHead no="4.9" title="阶段验收清单" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">六项全部点亮才算通关本章：</p>
            <Checklist items={CHECKS} state={checks} toggle={toggle} milestone="M-04" completeMsg="阶段 04 通关。画面如何上屏已无盲区——下一章钻进 ART 与内核。" />
          </section>

          <section id="l4-faq" className="scroll-mt-10">
            <SectionHead no="4.10" title="常见坑与排障" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">图形问题的误区最多，五个高频场景先打预防针：</p>
            <FaqList faqs={FAQS} />
          </section>
        </>
      )}
    </LessonShell>
  );
}
