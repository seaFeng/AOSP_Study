import { useEffect, useState } from "react";
import type { Stage } from "./data";
import type { Check, Faq, LessonSection } from "./lessonKit";
import { Callout, Checklist, FaqList, LessonShell, SectionHead, SpecTable } from "./lessonKit";
import { Chip, CodeBlock, useReducedMotion } from "./lib";

const SUB_STAGE: Stage = {
  id: "sub-graphics", no: "04", title: "图形合成", en: "SurfaceFlinger · Deep Dive", hours: "", tone: "cyan",
  goal: "屏幕上每一个像素都经过 SurfaceFlinger 之手。本篇用三个可操作模型——合成管线播放器、BufferQueue 状态机与 HWC 策略切换器——把合成器拆给你看。",
  modules: [],
};

const SECTIONS: LessonSection[] = [
  { id: "gx-position", no: "G-01", title: "全景定位" },
  { id: "gx-pipeline", no: "G-02", title: "合成管线五拍" },
  { id: "gx-bq", no: "G-03", title: "BufferQueue 四态循环" },
  { id: "gx-layer", no: "G-04", title: "Layer 与 Z 序" },
  { id: "gx-hwc", no: "G-05", title: "HWC 合成策略实验室" },
  { id: "gx-src", no: "G-06", title: "源码索引（点按复制）" },
  { id: "gx-debug", no: "G-07", title: "调试武器库" },
  { id: "gx-checks", no: "G-08", title: "实践清单" },
  { id: "gx-faq", no: "G-09", title: "常见坑与排障" },
];

const SF_JOBS = [
  ["收", "接收各应用经 BufferQueue 入队的 GraphicBuffer"],
  ["排", "按 Z 序与可见性排列 Layer，剔除被完全遮挡的层"],
  ["合", "能硬件叠加的交 HWC，剩下的用 GPU 画成一张图"],
  ["发", "把最终帧 Present 给显示控制器，按面板节拍上屏"],
] as const;

const GX_STEPS = [
  { fn: "waitForEvent()", title: "等待 VSYNC-sf", desc: "合成器的主循环睡在事件上：VSYNC 信号、事务提交、Layer 变化都会唤醒它。", code: "SurfaceFlinger.cpp" },
  { fn: "handleTransaction()", title: "消化事务", desc: "应用通过 SurfaceControl.Transaction 提交的 Layer 增删、属性修改在这里生效。", code: "SurfaceFlinger.cpp" },
  { fn: "latchBuffers()", title: "收割 Buffer", desc: "把各 Layer 队列里待显示的 Buffer 锁定为「这一帧的版本」——latch 之后内容不再变。", code: "Layer.cpp" },
  { fn: "composeSurfaces()", title: "合成决策", desc: "询问 HWC：哪些层能硬件叠加？不能的交给 GPU 合成到目标帧。", code: "CompositionEngine/" },
  { fn: "presentDisplay()", title: "Present 上屏", desc: "把合成结果交给显示 HAL，等 retire fence 确认显示完成，循环回到第 1 拍。", code: "Display.cpp" },
] as const;

type BqState = "FREE" | "DEQUEUED" | "QUEUED" | "ACQUIRED";
const BQ_STEPS = [
  { action: "dequeueBuffer", who: "生产者（RenderThread）", desc: "应用从队列借出一块空闲 Buffer，准备往里画。" },
  { action: "queueBuffer", who: "生产者（RenderThread）", desc: "画完了，带着时间戳与脏区归还入队，并附上 fence 告诉消费者「GPU 何时画完」。" },
  { action: "acquireBuffer", who: "消费者（SurfaceFlinger）", desc: "合成器在 latch 阶段取走最新一帧；积压的旧帧被跳过（跳帧发生在这里）。" },
  { action: "releaseBuffer", who: "消费者（SurfaceFlinger）", desc: "这帧显示完毕，Buffer 回到空闲池，等下一次被借走。" },
] as const;

const LAYER_ROWS = [
  ["Z 序", "layerStack + z 值", "状态栏永远压着应用，靠双重排序"],
  ["可见区", "可见区域计算", "被完全遮住的层跳过合成——省电第一闸"],
  ["Buffer 类型", "GraphicBuffer", "跨进程像素载体，底层是 dma-buf 分配"],
  ["事务原子性", "SurfaceControl.Transaction", "多个属性变更一帧内原子应用"],
] as const;

type HwcMode = "device" | "client" | "mixed";
const HWC_MODES: { id: HwcMode; name: string; gpu: number; hwc: number; desc: string }[] = [
  { id: "device", name: "全部 DEVICE", gpu: 15, hwc: 85, desc: "所有 Layer 都由显示控制器硬件叠加：GPU 几乎不干活，功耗最低。限制：层数、缩放与特效能力受硬件约束。" },
  { id: "client", name: "全部 CLIENT", gpu: 85, hwc: 15, desc: "GPU 把所有层画成一张 framebuffer 再显示：圆角、模糊、复杂混合全靠它。能力最全，代价是 GPU 满载、功耗最高。" },
  { id: "mixed", name: "混合策略（默认）", gpu: 45, hwc: 55, desc: "SurfaceFlinger 每帧询问 HWC：简单层硬件叠加、复杂层 GPU 合成。真实设备绝大多数帧都是这种混合形态。" },
];

type SrcItem = { path: string; note: string };
const SRC_INDEX: { group: string; items: SrcItem[] }[] = [
  { group: "合成器", items: [
    { path: "frameworks/native/services/surfaceflinger/SurfaceFlinger.cpp", note: "主循环与事务处理" },
    { path: "frameworks/native/services/surfaceflinger/Layer.cpp", note: "Layer 属性与 Buffer 管理" },
    { path: "frameworks/native/services/surfaceflinger/Scheduler/", note: "VSYNC 调度与 VRR" },
  ]},
  { group: "缓冲与图形", items: [
    { path: "frameworks/native/libs/gui/", note: "BufferQueue 生产者/消费者" },
    { path: "frameworks/native/libs/ui/", note: "GraphicBuffer、像素格式" },
    { path: "frameworks/native/libs/renderengine/", note: "GPU 合成引擎（SkiaGL/SkiaVk）" },
  ]},
  { group: "显示 HAL", items: [
    { path: "hardware/interfaces/graphics/composer/", note: "Composer HAL（AIDL/HIDL）" },
    { path: "hardware/libhardware/modules/hwcomposer/", note: "HWC2 参考实现" },
  ]},
];

const FAQS: Faq[] = [
  { q: "dumpsys SurfaceFlinger 里 layer 名字看不懂？", a: "应用层一般叫 <包名>/<Activity 全名>#<id>，状态栏是 StatusBar，导航栏是 NavigationBar0，开机动画是 BootAnimation。先 grep 包名定位自家 layer，再看它的 Buffer 状态与 compositionType。" },
  { q: "BufferQueue 满了会怎样？", a: "dequeueBuffer 阻塞（或超时返回错误），RenderThread 被背压停住——这是系统自带的限帧机制。动画「匀速但掉帧」经常是这里：绘制慢导致队列常满。" },
  { q: "什么是 fence，为什么到处都有它？", a: "GPU 是异步的：queueBuffer 时 GPU 可能还没画完。fence 是一个「完成信号」，消费者等到 fence signal 才敢读这块 Buffer。acquire / release / present fence 分别守护三段交接。" },
  { q: "强制 GPU 渲染开关到底改了什么？", a: "它让合成器放弃硬件叠加、全部走 CLIENT 合成。开发者选项里打开后功耗明显上升——正好用来对比 HWC 的省电价值。" },
  { q: "高刷屏上 SurfaceFlinger 做了哪些额外工作？", a: "Scheduler 要根据内容动态选择刷新率（VRR）：滑动时 120 Hz、静止时降到 10~30 Hz，VSYNC 周期随之伸缩。帧预算与相位错开的原理不变，只是节拍更快。" },
];

const CHECKS: Check[] = [
  { id: "c1", text: "默写 BufferQueue 四态循环与每次交接的参与者" },
  { id: "c2", text: "dumpsys 里找到自家应用 layer 的 compositionType" },
  { id: "c3", text: "解释 latch 阶段与「跳帧」的关系" },
  { id: "c4", text: "说清三种 fence 各守护哪段交接" },
  { id: "c5", text: "对比开/关强制 GPU 渲染的功耗差异" },
  { id: "c6", text: "讲清 VSYNC-app 与 VSYNC-sf 为什么要错相" },
];

function GxPipeline() {
  const reduced = useReducedMotion();
  const [cur, setCur] = useState(0);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (!playing) return;
    const t = window.setTimeout(() => setCur((c) => (c + 1) % GX_STEPS.length), 1800);
    return () => window.clearTimeout(t);
  }, [playing, cur]);
  const s = GX_STEPS[cur];
  return (
    <div className="rounded-lg border border-edge bg-pane overflow-hidden">
      <div className="flex items-center justify-between px-5 h-12 border-b border-edge bg-pane2/60">
        <span className="font-mono text-[11.5px] text-dim"><span className="text-droid">$</span> surfaceflinger --main-loop</span>
        <button onClick={() => { if (reduced) { setCur(3); return; } setCur(0); setPlaying((p) => !p); }} className="font-mono text-[11.5px] px-3 py-1.5 rounded border border-droid/40 bg-droid/[0.08] text-droid hover:bg-droid/[0.15] transition-colors duration-200 flex items-center gap-1.5">
          {playing ? (<><span className="inline-block w-2 h-2 bg-droid rounded-[2px]" />暂停循环</>) : (<><svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15l13-7.5L7 4.5Z" /></svg>运转合成循环</>)}
        </button>
      </div>
      <div className="grid lg:grid-cols-[300px_1fr]">
        <div className="border-b lg:border-b-0 lg:border-r border-edge p-4">
          <ol className="relative">
            <span className="absolute left-[9px] top-2 bottom-2 w-px bg-edge" aria-hidden />
            {GX_STEPS.map((st, i) => {
              const on = i === cur;
              return (
                <li key={st.fn}>
                  <button onClick={() => { setPlaying(false); setCur(i); }} className={`relative w-full flex items-center gap-3.5 px-2 py-[7px] rounded text-left transition-all duration-300 ${on ? "bg-droid/[0.09]" : "hover:bg-pane2/60"}`} aria-current={on}>
                    <span className={`relative z-10 w-[19px] h-[19px] rounded-full border-2 flex items-center justify-center shrink-0 transition-all duration-300 ${on ? "bg-abyss border-droid boot-active-node" : "bg-abyss border-edge2"}`}>
                      <span className={`font-mono text-[9px] ${on ? "text-droid" : "text-faint"}`}>{i + 1}</span>
                    </span>
                    <span className="min-w-0">
                      <span className={`block text-[13px] font-medium leading-tight transition-colors duration-300 ${on ? "text-droid2" : "text-dim"}`}>{st.title}</span>
                      <span className="block font-mono text-[10px] text-faint mt-0.5 truncate">{st.fn}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </div>
        <div key={cur} className="panel-in p-5 sm:p-6 flex flex-col">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="font-mono text-[11px] text-faint">节拍 {cur + 1} / {GX_STEPS.length}</span>
            <span className="font-display font-bold text-xl text-ink">{s.title}</span>
            <code className="ml-auto font-mono text-[11px] text-cyan/90">{s.fn}</code>
          </div>
          <p className="mt-3.5 text-[13.5px] leading-[1.9] text-dim">{s.desc}</p>
          <div className="mt-auto pt-5">
            <p className="font-mono text-[10.5px] tracking-[0.22em] text-faint uppercase mb-2">代码入口</p>
            <code className="inline-block font-mono text-[12px] px-3 py-1.5 rounded bg-abyss border border-edge text-cyan/90">{s.code}</code>
          </div>
        </div>
      </div>
    </div>
  );
}

function BufferQueueLab() {
  const reduced = useReducedMotion();
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (!playing) return;
    const t = window.setTimeout(() => setStep((s) => (s + 1) % BQ_STEPS.length), 1600);
    return () => window.clearTimeout(t);
  }, [playing, step]);
  const fired = step === 0 ? BQ_STEPS.length - 1 : step - 1;
  const states: BqState[] = step === 0 ? ["FREE", "DEQUEUED", "QUEUED", "ACQUIRED"] : BQ_STEPS.map((_, i) => BQ_STEPS[(step + i) % BQ_STEPS.length].action === "dequeueBuffer" ? "DEQUEUED" : BQ_STEPS[(step + i) % BQ_STEPS.length].action === "queueBuffer" ? "QUEUED" : BQ_STEPS[(step + i) % BQ_STEPS.length].action === "acquireBuffer" ? "ACQUIRED" : "FREE");
  const info = BQ_STEPS[fired];
  const EDGE_TO: Record<BqState, string> = { DEQUEUED: "border-cyan/60", QUEUED: "border-amber/60", ACQUIRED: "border-droid/60", FREE: "border-edge2" };
  const TEXT_TO: Record<BqState, string> = { DEQUEUED: "text-cyan", QUEUED: "text-amber", ACQUIRED: "text-droid", FREE: "text-faint" };
  return (
    <div className="rounded-lg border border-edge bg-pane overflow-hidden">
      <div className="flex items-center justify-between px-5 h-12 border-b border-edge bg-pane2/60">
        <span className="font-mono text-[11.5px] text-dim"><span className="text-droid">$</span> bufferqueue --watch</span>
        <button onClick={() => { if (reduced) { setStep(2); return; } setStep(1); setPlaying((p) => !p); }} className="font-mono text-[11.5px] px-3 py-1.5 rounded border border-droid/40 bg-droid/[0.08] text-droid hover:bg-droid/[0.15] transition-colors duration-200 flex items-center gap-1.5">
          {playing ? (<><span className="inline-block w-2 h-2 bg-droid rounded-[2px]" />暂停循环</>) : (<><svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15l13-7.5L7 4.5Z" /></svg>运转 Buffer 循环</>)}
        </button>
      </div>
      <div className="p-5 grid lg:grid-cols-[1fr_300px] gap-6">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            {states.map((st, i) => (
              <span key={i} className="flex items-center gap-2">
                <span className={`font-mono text-[11.5px] px-3.5 py-2.5 rounded-lg border-2 bg-abyss transition-all duration-500 ${EDGE_TO[st]}`}>
                  <span className={TEXT_TO[st]}>{st}</span>
                  <span className="block text-[9px] text-faint mt-0.5">buffer #{i}</span>
                </span>
                {i < 3 && <svg width="20" height="12" viewBox="0 0 22 12" fill="none" className="text-edge2"><path d="M1 6h18m-5-5 5 5-5 5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>}
              </span>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1.5 font-mono text-[10.5px] text-faint">
            <span><span className="text-cyan">■</span> 应用绘制中</span>
            <span><span className="text-amber">■</span> 等待合成</span>
            <span><span className="text-droid">■</span> 合成器使用</span>
            <span>■ 空闲</span>
          </div>
        </div>
        <div key={fired} className="panel-in rounded-lg border border-edge bg-abyss/60 px-5 py-4">
          <p className="font-mono text-[11px] text-droid mb-1.5">{info.action}()</p>
          <p className="font-mono text-[10px] text-faint mb-2">{info.who}</p>
          <p className="text-[12.5px] leading-[1.85] text-dim">{info.desc}</p>
        </div>
      </div>
    </div>
  );
}

function HwcLab() {
  const [mode, setMode] = useState<HwcMode>("mixed");
  const m = HWC_MODES.find((x) => x.id === mode)!;
  return (
    <div className="rounded-lg border border-edge bg-pane overflow-hidden">
      <div className="px-5 py-4 border-b border-edge bg-pane2/50 flex flex-wrap items-center gap-2">
        <span className="font-mono text-[10.5px] tracking-[0.2em] text-faint uppercase mr-1">合成策略</span>
        {HWC_MODES.map((x) => (
          <button key={x.id} onClick={() => setMode(x.id)} className={`font-mono text-[11.5px] px-3 py-1.5 rounded border transition-all duration-200 ${mode === x.id ? "border-droid/50 bg-droid/[0.1] text-droid" : "border-edge text-faint hover:text-dim hover:border-edge2"}`}>{x.name}</button>
        ))}
      </div>
      <div key={mode} className="panel-in p-5">
        <div className="space-y-3">
          <div>
            <div className="flex justify-between font-mono text-[11px] mb-1.5"><span className="text-amber">GPU 负载</span><span className="text-amber">{m.gpu}%</span></div>
            <div className="h-4 rounded bg-edge overflow-hidden"><div className="h-full rounded bg-amber/80 transition-all duration-700 ease-out" style={{ width: `${m.gpu}%` }} /></div>
          </div>
          <div>
            <div className="flex justify-between font-mono text-[11px] mb-1.5"><span className="text-droid">HWC 硬件叠加</span><span className="text-droid">{m.hwc}%</span></div>
            <div className="h-4 rounded bg-edge overflow-hidden"><div className="h-full rounded bg-droid/80 transition-all duration-700 ease-out" style={{ width: `${m.hwc}%` }} /></div>
          </div>
        </div>
        <p className="mt-4 text-[13px] leading-[1.9] text-dim">{m.desc}</p>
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

export function SubsystemGraphics({ onClose }: { onClose: () => void }) {
  return (
    <LessonShell stage={SUB_STAGE} kicker="Subsystem Deep Dive · 04 / 08 图形合成" bigLabel="S4" sections={SECTIONS} checkKey="aosp-subsystem-graphics-checks" checks={CHECKS} onClose={onClose}
      chips={<><Chip tone="cyan">角色 · 屏幕的总调度</Chip><Chip tone="plain">VSYNC 节拍器</Chip><Chip tone="green">主源 · services/surfaceflinger</Chip><Chip tone="amber">联动 · 阶段 04 图形与渲染</Chip></>}
    >
      {({ checks, toggle }) => (
        <>
          <section id="gx-position" className="scroll-mt-10">
            <SectionHead no="G-01" title="全景定位" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">应用只管「画好自己的那块」，把帧交给系统；SurfaceFlinger 负责把几十块画布拼成一整屏。它的日常工作就四个动词：</p>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {SF_JOBS.map(([t, d], i) => (
                <div key={t} className="group rounded-lg border border-edge bg-pane p-5 transition-all duration-300 hover:border-cyan/40 hover:-translate-y-[2px]">
                  <div className="flex items-baseline gap-3">
                    <span className="font-display font-bold text-2xl text-cyan/80">{`0${i + 1}`}</span>
                    <span className="font-display font-bold text-[15px] text-ink">{t}</span>
                  </div>
                  <p className="mt-2.5 text-[12px] leading-relaxed text-dim">{d}</p>
                </div>
              ))}
            </div>
          </section>

          <section id="gx-pipeline" className="scroll-mt-10">
            <SectionHead no="G-02" title="合成管线五拍" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">合成器的主循环跟着 VSYNC-sf 的节拍周而复始。点「运转合成循环」：</p>
            <GxPipeline />
          </section>

          <section id="gx-bq" className="scroll-mt-10">
            <SectionHead no="G-03" title="BufferQueue 四态循环" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">每个窗口背后都有一块 BufferQueue：三块 Buffer 在生产者与消费者之间永不落地地流转。<span className="text-ink font-medium">四态循环</span>是理解丢帧、背压与 fence 的钥匙：</p>
            <BufferQueueLab />
            <div className="mt-5">
              <Callout tone="note" title="为什么默认三块">双缓冲时 GPU 一忙就撕裂或等待；三块让「绘制 / 排队 / 显示」各占一块，流水线不断流。代价是多一帧的内存与一帧的显示延迟——Triple Buffering 是空间换时间的经典交易。</Callout>
            </div>
          </section>

          <section id="gx-layer" className="scroll-mt-10">
            <SectionHead no="G-04" title="Layer 与 Z 序" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">屏幕上的每个窗口、每个悬浮元素都是一个 Layer：</p>
            <SpecTable head={["概念", "机制", "看点"]} rows={LAYER_ROWS} />
            <div className="mt-5">
              <Callout tone="tip" title="SurfaceControl 事务时代">Android 10 起窗口属性修改走 SurfaceControl.Transaction：转场动画可以在合成器侧批量编排，不占 UI 线程——新系统转场更顺的架构原因就在这里。</Callout>
            </div>
          </section>

          <section id="gx-hwc" className="scroll-mt-10">
            <SectionHead no="G-05" title="HWC 合成策略实验室" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">硬件合成器（HWC）决定每一帧「谁干活」。切换三种策略，看 GPU 与硬件的负载变化：</p>
            <HwcLab />
            <div className="mt-5">
              <CodeBlock title="terminal · 查看每层的真实合成方式" code={`adb shell dumpsys SurfaceFlinger | grep -B2 -A6 "compositionType"\n# compositionType=DEVICE  ← 硬件叠加，省电\n# compositionType=CLIENT  ← GPU 合成，能力全但费电`} />
            </div>
          </section>

          <section id="gx-src" className="scroll-mt-10">
            <SectionHead no="G-06" title="源码索引（点按复制）" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">图形栈三组入口：</p>
            <SrcIndex />
          </section>

          <section id="gx-debug" className="scroll-mt-10">
            <SectionHead no="G-07" title="调试武器库" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">三件武器：</p>
            <div className="space-y-5">
              <CodeBlock title="武器 1 · 合成器全貌" code={`adb shell dumpsys SurfaceFlinger\n# Layer 列表、Z 序、Buffer 状态、刷新率、fence 信息`} />
              <CodeBlock title="武器 2 · 单帧延迟" code={`adb shell dumpsys SurfaceFlinger --latency <layer名>\n# 每帧的 desired/actual present 时间，算帧间隔抖动`} />
              <CodeBlock title="武器 3 · Perfetto 图形轨道" code={`# 轨道：surfaceflinger / gpu / hwc\n# 能对齐「应用 queue → SF latch → present」的完整时间线`} />
            </div>
          </section>

          <section id="gx-checks" className="scroll-mt-10">
            <SectionHead no="G-08" title="实践清单" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">六项全部点亮即视为吃透本子系统：</p>
            <Checklist items={CHECKS} state={checks} toggle={toggle} milestone="GX" completeMsg="图形合成深度篇通关。像素的旅程已无盲区——去阶段 04 把应用侧的管线接上。" />
          </section>

          <section id="gx-faq" className="scroll-mt-10">
            <SectionHead no="G-09" title="常见坑与排障" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">合成层的问题最难凭空想象，五个高频场景：</p>
            <FaqList faqs={FAQS} />
          </section>
        </>
      )}
    </LessonShell>
  );
}
