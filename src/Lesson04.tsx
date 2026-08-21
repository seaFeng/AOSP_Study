import { useEffect, useState } from "react";
import { STAGES } from "./data";
import type { Check, Faq, LessonSection } from "./lessonKit";
import { Callout, Checklist, FaqList, LessonShell, SectionHead, SpecTable } from "./lessonKit";
import { Chip, CodeBlock, useReducedMotion } from "./lib";

/* ================= data ================= */

const SECTIONS: LessonSection[] = [
  { id: "l4-goals", no: "4.1", title: "学习目标" },
  { id: "l4-journey", no: "4.2", title: "一帧的旅程：从绘制到上屏" },
  { id: "l4-render", no: "4.3", title: "View 渲染管线" },
  { id: "l4-sf", no: "4.4", title: "SurfaceFlinger 合成" },
  { id: "l4-vsync", no: "4.5", title: "VSYNC 与缓冲策略" },
  { id: "l4-hwc", no: "4.6", title: "GPU 与硬件合成器" },
  { id: "l4-src", no: "4.7", title: "源码索引（点按复制）" },
  { id: "l4-trace", no: "4.8", title: "跟踪与调试实战" },
  { id: "l4-checks", no: "4.9", title: "阶段验收清单" },
  { id: "l4-faq", no: "4.10", title: "常见坑与排障" },
];

const OBJECTIVES = [
  ["讲得清", "说出一帧画面要穿过哪三条线程、哪两个队列才能上屏"],
  ["追得到", "用 Perfetto 抓一次渲染时序，指出超时发生在哪个阶段"],
  ["看得见", "会用 dumpsys SurfaceFlinger 找到自己 App 的 Layer 与 Buffer 状态"],
  ["调得顺", "用 gfxinfo 量化卡顿，并亲手消灭一处过度绘制"],
] as const;

type Lane = "ui" | "rt" | "sf" | "disp";

const LANE_META: Record<Lane, { label: string; cls: string }> = {
  ui: { label: "UI 线程", cls: "text-cyan border-cyan/40 bg-cyan/[0.08]" },
  rt: { label: "RenderThread", cls: "text-amber border-amber/40 bg-amber/[0.08]" },
  sf: { label: "SurfaceFlinger", cls: "text-droid border-droid/40 bg-droid/[0.08]" },
  disp: { label: "显示链路", cls: "text-rose border-rose/40 bg-rose/[0.08]" },
};

type FrameStep = { name: string; lane: Lane; who: string; path: string; points: string[] };

const FRAME_JOURNEY: FrameStep[] = [
  {
    name: "VSYNC-APP 到来",
    lane: "ui",
    who: "显示驱动的节拍信号，经 Choreographer 送达 UI 线程",
    path: "frameworks/base/core/java/android/view/Choreographer.java",
    points: [
      "DisplayEventReceiver 收到 vsync-app 回调",
      "Choreographer 按 输入→动画→遍历 顺序执行回调",
      "安排本帧的 performTraversals",
    ],
  },
  {
    name: "View 树遍历",
    lane: "ui",
    who: "ViewRootImpl 主持，从根节点开始丈量与布局",
    path: "frameworks/base/core/java/android/view/ViewRootImpl.java",
    points: [
      "performTraversals 启动本帧工作",
      "measure：自顶向下问每个 View「你想要多大」",
      "layout：把测量结果落成坐标",
    ],
  },
  {
    name: "录制显示列表",
    lane: "ui",
    who: "绘制指令只「录制」不「执行」——硬件加速的关键设计",
    path: "frameworks/base/graphics/java/android/graphics/RenderNode.java",
    points: [
      "draw 阶段生成 DisplayList（绘制指令序列）",
      "未变化的子树直接复用上一帧的列表",
      "脏区域最小化，重绘成本可控",
    ],
  },
  {
    name: "RenderThread 回放",
    lane: "rt",
    who: "渲染线程接手，把 DisplayList 翻译成 GL / Vulkan 命令",
    path: "frameworks/base/libs/hwui/renderthread/CanvasContext.cpp",
    points: [
      "RenderProxy 把帧数据移交给 RenderThread",
      "HWUI 回放显示列表、处理阴影与圆角等效果",
      "UI 线程至此解放，可以处理下一帧输入",
    ],
  },
  {
    name: "GPU 光栅化",
    lane: "rt",
    who: "矢量指令变成像素：GPU 把帧画进当前 Buffer",
    path: "GPU 驱动（厂商实现）",
    points: [
      "顶点与片元着色，帧缓冲填充完成",
      "swapBuffers / queueBuffer 交出 Buffer",
      "Buffer 状态：FREE → DEQUEUED → QUEUED",
    ],
  },
  {
    name: "入队 BufferQueue",
    lane: "sf",
    who: "生产者与消费者的交接站：App 生产，SurfaceFlinger 消费",
    path: "frameworks/native/libs/gui/BufferQueue.cpp",
    points: [
      "新 Buffer 进入队列，唤醒 SurfaceFlinger",
      "三缓冲策略下最多同时存在 3 个 Buffer",
      "acquireBuffer 取出待合成帧，旧帧归还",
    ],
  },
  {
    name: "SurfaceFlinger 合成",
    lane: "sf",
    who: "收集所有可见 Layer，按 Z 序合成一张完整画面",
    path: "frameworks/native/services/surfaceflinger/SurfaceFlinger.cpp",
    points: [
      "处理积压的窗口事务（Transaction）",
      "计算可见区域，剔除被完全遮挡的 Layer",
      "输出合成帧给显示链路",
    ],
  },
  {
    name: "HWC 上屏",
    lane: "disp",
    who: "硬件合成器决定每层「直连显示」还是「交给 GPU」",
    path: "frameworks/native/services/surfaceflinger/DisplayHardware/HWComposer.cpp",
    points: [
      "简单层走 Overlay 直出，零 GPU 开销",
      "复杂层由 GPU 合成后再 scanout",
      "像素抵达面板——这一帧的旅程结束",
    ],
  },
];

const RENDER_ROWS = [
  ["软件绘制", "CPU 在 Bitmap 上逐像素画", "Canvas 全走 CPU；兼容兜底，慢且耗电"],
  ["硬件加速", "CPU 录制指令，GPU 执行光栅化", "默认模式；动画流畅的根基"],
  ["RenderThread", "Android 5.0 起绘制移出主线程", "UI 线程只管录制，GPU 活儿全交给它"],
  ["DisplayList", "绘制指令的可缓存序列", "子树未变化时直接复用，跳过重录"],
] as const;

const SF_TERMS = [
  ["Layer", "合成世界的基本单位：一个窗口就是一个 Layer，带位置、Z 序与 Buffer"],
  ["BufferQueue", "生产者（App）与消费者（SF）之间的环形队列，三缓冲是默认配置"],
  ["Transaction", "一批窗口属性变更的原子提交：位置、大小、可见性一起生效"],
  ["VSYNC-SF", "专门给合成器的节拍信号，与 vsync-app 相位错开，错开即流水线"],
] as const;

const RATE_ROWS = [
  ["60 Hz", "16.6 ms", "基准线：「16 毫秒」焦虑的出处"],
  ["90 Hz", "11.1 ms", "中高端主流，预算缩水 1/3"],
  ["120 Hz", "8.3 ms", "旗舰标配，CPU/GPU 预算直接腰斩"],
  ["LTPO 可变", "1~120 Hz", "按内容调速：阅读时降频省电，滑动时拉满"],
] as const;

const HWC_ROWS = [
  ["设备合成", "HWC 直接 Overlay 上屏", "零 GPU 开销：视频、纯色背景最划算"],
  ["客户端合成", "GPU 渲染到帧缓冲再显示", "层数超限或混合复杂时回退，功耗上升"],
  ["混合模式", "HWC 逐层仲裁", "多数设备的默认策略：能直连就直连"],
] as const;

type SrcItem = { path: string; note: string };
const SRC_INDEX: { group: string; items: SrcItem[] }[] = [
  {
    group: "应用侧渲染",
    items: [
      { path: "frameworks/base/core/java/android/view/ViewRootImpl.java", note: "绘制三部曲的发起者，本帧工作的总调度" },
      { path: "frameworks/base/core/java/android/view/Choreographer.java", note: "VSYNC 回调入口与帧节奏管理" },
      { path: "frameworks/base/core/java/android/view/RenderNode.java", note: "DisplayList 的 Java 侧载体" },
    ],
  },
  {
    group: "HWUI 渲染引擎",
    items: [
      { path: "frameworks/base/libs/hwui/", note: "硬件加速 UI 引擎：显示列表、着色器、效果" },
      { path: "frameworks/base/libs/hwui/renderthread/", note: "RenderThread 主循环与 GL/Vulkan 后端" },
      { path: "frameworks/base/libs/hwui/pipeline/", note: "帧管线：从帧数据到绘制提交" },
    ],
  },
  {
    group: "合成与显示",
    items: [
      { path: "frameworks/native/services/surfaceflinger/", note: "合成器主体：主循环、Layer 管理、事务" },
      { path: "frameworks/native/libs/gui/", note: "BufferQueue / Surface / GraphicBuffer 三件套" },
      { path: "frameworks/native/services/surfaceflinger/DisplayHardware/HWComposer.cpp", note: "HWC 对接层：合成策略仲裁" },
    ],
  },
  {
    group: "HWC HAL",
    items: [
      { path: "hardware/interfaces/graphics/composer/", note: "composer HAL 接口定义（HIDL → AIDL 演进中）" },
      { path: "hardware/libhardware/include/hardware/hwcomposer2.h", note: "HWC2 经典接口头文件" },
    ],
  },
];

const FAQS: Faq[] = [
  {
    q: "为什么高刷屏上我的应用还是感觉卡？",
    a: "刷新率只决定「节拍」，不决定「踩没踩上节拍」。120 Hz 把帧预算压到 8.3 ms，主线程一次重布局就可能超时。先用 Perfetto 看是哪条轨道（measure / draw / GPU）超预算，再谈优化；必要时用 setFrameRate 声明内容帧率，避免无效拉满。",
  },
  {
    q: "丢帧和卡顿是一回事吗？怎么量化？",
    a: "不完全是：丢帧是单帧超时，卡顿是用户感知。量化工具链是 gfxinfo（历史帧耗时分布）+ Perfetto 的 Expected/Actual 帧轨道。经验阈值：60 Hz 下 95 分位 > 16.6 ms 就该动手；同时关注 janky frames 占比。",
  },
  {
    q: "过度绘制（Overdraw）怎么发现和消灭？",
    a: "开发者选项里打开「调试 GPU 过度绘制」，屏幕上色越深叠得越多。常见元凶：窗口背景 + 布局背景 + 控件背景三层同色。解法：theme 里去掉 windowBackground、根布局 setBackground(null)、复杂背景用 ClipRect 裁掉被遮区域。",
  },
  {
    q: "SurfaceView 和 TextureView 到底怎么选？",
    a: "SurfaceView 有独立的 Layer 直通合成器，适合视频/相机/Camera 预览——但动画和变形受限；TextureView 走普通 View 管线可任意变换，代价是多一次 GPU 拷贝。Android 10+ 的 SurfaceControl 让 SurfaceView 也能动画化，新项目优先 SurfaceView。",
  },
  {
    q: "改了 SurfaceFlinger 代码，怎么快速验证？",
    a: "SurfaceFlinger 是独立 native 进程：m SurfaceFlinger 后 adb root && adb remount，push 二进制替换 /system/bin/surfaceflinger 再 kill 该进程即可重启生效——比整机重刷快一个数量级。日志看 logcat 的 SurfaceFlinger tag。",
  },
];

const CHECKS: Check[] = [
  { id: "c1", text: "画出一帧的完整旅程图，标清三条线程与两次队列交接" },
  { id: "c2", text: "dumpsys SurfaceFlinger 找到自己 App 的 Layer 与 Buffer 状态" },
  { id: "c3", text: "跑一次 gfxinfo，解释 janky frames 的含义与阈值" },
  { id: "c4", text: "说清 vsync-app 与 vsync-sf 的相位差为什么能提速" },
  { id: "c5", text: "用 Perfetto 抓渲染时序，定位一次真实超时的阶段" },
  { id: "c6", text: "打开过度绘制调试，找到并消灭一处多层重绘" },
];

/* ================= frame journey ================= */

function FrameJourneyPlayer() {
  const reduced = useReducedMotion();
  const [cur, setCur] = useState(0);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!playing) return;
    if (cur >= FRAME_JOURNEY.length - 1) {
      setPlaying(false);
      return;
    }
    const t = window.setTimeout(() => setCur((c) => c + 1), 1600);
    return () => window.clearTimeout(t);
  }, [playing, cur]);

  const play = () => {
    if (reduced) {
      setCur(FRAME_JOURNEY.length - 1);
      return;
    }
    setCur(0);
    setPlaying(true);
  };

  const s = FRAME_JOURNEY[cur];
  const lane = LANE_META[s.lane];

  return (
    <div className="rounded-lg border border-edge bg-pane overflow-hidden">
      <div className="flex items-center justify-between px-5 h-12 border-b border-edge bg-pane2/60">
        <span className="font-mono text-[11.5px] text-dim">
          <span className="text-droid">$</span> perfetto --track one_frame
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
            {reduced ? "直接到终点" : cur === FRAME_JOURNEY.length - 1 && !playing ? "重新跟踪" : "跟踪一帧"}
          </button>
        </div>
      </div>

      <div className="grid lg:grid-cols-[310px_1fr]">
        <div className="border-b lg:border-b-0 lg:border-r border-edge p-4">
          <ol className="relative">
            <span className="absolute left-[9px] top-2 bottom-2 w-px bg-edge" aria-hidden />
            {FRAME_JOURNEY.map((j, i) => {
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

        <div key={cur} className="panel-in p-5 sm:p-6 flex flex-col">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <span className="font-mono text-[11px] text-faint">
              站点 {cur + 1} / {FRAME_JOURNEY.length}
            </span>
            <span className="font-display font-bold text-xl text-ink">{s.name}</span>
            <span className={`font-mono text-[10.5px] px-2 py-0.5 rounded border ${lane.cls}`}>{lane.label}</span>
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

/* ================= vsync lab ================= */

const RATES = [
  { hz: 60, budget: "16.6", pct: 100 },
  { hz: 90, budget: "11.1", pct: 67 },
  { hz: 120, budget: "8.3", pct: 50 },
  { hz: 144, budget: "6.9", pct: 42 },
];

const BUFFER_STATES = [
  { key: "draw", label: "绘制中", cls: "border-amber/50 bg-amber/[0.1] text-amber", dot: "bg-amber" },
  { key: "queue", label: "队列中", cls: "border-cyan/50 bg-cyan/[0.1] text-cyan", dot: "bg-cyan" },
  { key: "screen", label: "已上屏", cls: "border-droid/50 bg-droid/[0.12] text-droid2", dot: "bg-droid" },
];

function VsyncLab() {
  const reduced = useReducedMotion();
  const [rate, setRate] = useState(1); // index into RATES
  const [phase, setPhase] = useState(0);

  useEffect(() => {
    if (reduced) return;
    const t = window.setInterval(() => setPhase((p) => (p + 1) % 3), 900);
    return () => window.clearInterval(t);
  }, [reduced]);

  const r = RATES[rate];

  return (
    <div className="rounded-lg border border-edge bg-pane overflow-hidden">
      <div className="grid lg:grid-cols-2">
        {/* rate picker */}
        <div className="p-5 sm:p-6 border-b lg:border-b-0 lg:border-r border-edge">
          <p className="font-mono text-[10.5px] tracking-[0.24em] text-faint uppercase">帧预算对照</p>
          <div className="mt-3 grid grid-cols-4 gap-2">
            {RATES.map((rt, i) => (
              <button
                key={rt.hz}
                onClick={() => setRate(i)}
                className={`rounded-lg border px-2 py-2.5 text-center transition-all duration-200 ${
                  rate === i
                    ? "border-droid/60 bg-droid/[0.1] -translate-y-[1px]"
                    : "border-edge hover:border-edge2 hover:-translate-y-[1px]"
                }`}
                aria-pressed={rate === i}
              >
                <span className={`block font-display font-bold text-[15px] leading-none ${rate === i ? "text-droid" : "text-ink"}`}>
                  {rt.hz}
                </span>
                <span className="block mt-1 font-mono text-[9.5px] text-faint">Hz</span>
              </button>
            ))}
          </div>
          <div className="mt-5">
            <div className="flex items-baseline justify-between mb-2">
              <span className="font-mono text-[11px] text-dim">每帧可用时间</span>
              <span className="font-display font-bold text-2xl text-ink">
                {r.budget}
                <span className="text-[13px] text-faint font-mono ml-1">ms</span>
              </span>
            </div>
            <div className="h-[10px] rounded-full bg-edge overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-droid to-droid2 transition-all duration-700 ease-out"
                style={{ width: `${r.pct}%` }}
              />
            </div>
            <p className="mt-2 font-mono text-[10.5px] text-faint">
              相对 60 Hz（16.6 ms）的预算比例 —— 120 Hz 不是「更流畅」这么简单，是每个阶段都要提速
            </p>
          </div>
          <div className="mt-5">
            <SpecTable head={["刷新率", "帧预算", "说明"]} rows={RATE_ROWS} />
          </div>
        </div>

        {/* triple buffering */}
        <div className="p-5 sm:p-6 flex flex-col">
          <div className="flex items-center justify-between">
            <p className="font-mono text-[10.5px] tracking-[0.24em] text-faint uppercase">三缓冲流转</p>
            {!reduced && (
              <span className="flex items-center gap-1.5 font-mono text-[10px] text-faint">
                <span className="live-dot inline-block w-1.5 h-1.5 rounded-full bg-cyan" />
                流转中
              </span>
            )}
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2.5">
            {[0, 1, 2].map((i) => {
              const st = BUFFER_STATES[(i + phase) % 3];
              return (
                <div
                  key={i}
                  className={`rounded-lg border px-3 py-4 text-center transition-all duration-500 ${st.cls}`}
                >
                  <span className={`inline-block w-2 h-2 rounded-full ${st.dot} transition-colors duration-500`} />
                  <p className="mt-2 font-mono text-[11px] font-medium">Buffer {String.fromCharCode(65 + i)}</p>
                  <p className="mt-0.5 text-[11px] opacity-90">{st.label}</p>
                </div>
              );
            })}
          </div>
          <div className="mt-4 space-y-2">
            {[
              ["vsync-app", "给 App 的节拍：该画下一帧了"],
              ["vsync-sf", "给合成器的节拍：该取帧上屏了"],
            ].map(([k, v]) => (
              <div key={k} className="flex items-baseline gap-3 text-[12.5px]">
                <code className="font-mono text-[11.5px] text-amber shrink-0">{k}</code>
                <span className="text-dim">{v}</span>
              </div>
            ))}
          </div>
          <p className="mt-auto pt-5 text-[12.5px] leading-[1.8] text-faint border-t border-edge/70">
            <span className="text-droid">▸ Project Butter</span>（4.1）的精髓：两个 VSYNC 相位错开，让
            <span className="text-dim"> 绘制 </span>与<span className="text-dim"> 合成 </span>流水线并行——代价是一帧的固有延迟。
          </p>
        </div>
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

/* ================= lesson 04 ================= */

export function Lesson04({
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
  const stage = STAGES[3];
  return (
    <LessonShell
      stage={stage}
      sections={SECTIONS}
      checkKey="aosp-lesson04-checks"
      checks={CHECKS}
      prev={prev}
      next={next}
      onClose={onClose}
      onNavigate={onNavigate}
      chips={
        <>
          <Chip tone="green">⏱ 约 16 学时</Chip>
          <Chip tone="plain">难度 · 进阶</Chip>
          <Chip tone="cyan">前置 · 阶段 03 通关</Chip>
          <Chip tone="amber">产出 · 帧旅程图 × Perfetto 时序</Chip>
        </>
      }
    >
      {({ checks, toggle }) => (
        <>
          {/* 4.1 goals */}
          <section id="l4-goals" className="scroll-mt-10">
            <SectionHead no="4.1" title="学习目标" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              用户感知的「流畅」，是三条线程、两个队列、一颗 GPU
              在毫秒尺度上精密接力的结果。这一章把「一帧」拆成可以逐个观察的零件。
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

          {/* 4.2 journey */}
          <section id="l4-journey" className="scroll-mt-10">
            <SectionHead no="4.2" title="一帧的旅程：从绘制到上屏" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              从 VSYNC 敲下节拍，到像素抵达面板，一帧要穿过
              <span className="text-ink font-medium"> 三个执行者、两次队列交接</span>。
              点「跟踪一帧」逐站观察——注意每站右侧的线程徽章，卡顿排查就是在这条链上找超时的环节。
            </p>
            <FrameJourneyPlayer />
          </section>

          {/* 4.3 render pipeline */}
          <section id="l4-render" className="scroll-mt-10">
            <SectionHead no="4.3" title="View 渲染管线" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              硬件加速的核心思想：<span className="text-ink font-medium">UI 线程只「说」要画什么，真正的像素活交给 GPU</span>。
              中间桥梁就是 DisplayList——可缓存、可复用、可跨线程回放的指令序列。
            </p>
            <SpecTable head={["概念", "机制", "意义"]} rows={RENDER_ROWS} />
            <div className="mt-5 space-y-4">
              <CodeBlock
                title="java · 绘制三部曲（ViewRootImpl.performTraversals）"
                code={`// 1) measure：自顶向下协商尺寸\nperformMeasure(childWidthMeasureSpec, childHeightMeasureSpec);\n\n// 2) layout：把协商结果落成坐标\nperformLayout(lp, mWidth, mHeight);\n\n// 3) draw：录制显示列表（硬件加速路径）\nperformDraw();  // → ThreadedRenderer.draw → RenderThread`}
                note="measure/layout 全在 UI 线程同步执行——这就是「布局过深导致卡顿」的原理"
              />
              <Callout tone="warn" title="主线程的红线">
                invalidate 只是标记脏区，真正的测量布局绘制发生在下一次 VSYNC。在 onDraw 里分配对象、
                在 measure 里做 IO，都是在透支那 16.6 ms——帧预算里没有「下不为例」。
              </Callout>
            </div>
          </section>

          {/* 4.4 surfaceflinger */}
          <section id="l4-sf" className="scroll-mt-10">
            <SectionHead no="4.4" title="SurfaceFlinger 合成" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              每个窗口都是一块「画布」，SurfaceFlinger 是把所有画布叠成最终画面的装裱师。
              先记住四个核心名词，再读源码就不会迷路：
            </p>
            <div className="grid sm:grid-cols-2 gap-3.5">
              {SF_TERMS.map(([k, v]) => (
                <div key={k} className="rounded-lg border border-edge bg-pane p-5 transition-all duration-300 hover:border-droid/40 hover:-translate-y-[2px]">
                  <code className="font-mono text-[13px] text-droid">{k}</code>
                  <p className="mt-2 text-[12.5px] leading-relaxed text-dim">{v}</p>
                </div>
              ))}
            </div>
            <div className="mt-5">
              <Callout tone="note" title="合成器的主循环">
                SurfaceFlinger 是个永不退出的事件循环：等 VSYNC-SF → 消费事务队列 → 重建 Layer 树 →
                逐层决定合成方式 → 提交显示。读懂{" "}
                <span className="font-mono text-[12.5px] text-cyan">SurfaceFlinger::onMessageReceived</span>{" "}
                这一个函数，整个合成器就入门了。
              </Callout>
            </div>
          </section>

          {/* 4.5 vsync */}
          <section id="l4-vsync" className="scroll-mt-10">
            <SectionHead no="4.5" title="VSYNC 与缓冲策略" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              VSYNC 是显示面板的心跳。切换刷新率看帧预算如何被压缩，再看三块 Buffer
              如何在「绘制 → 排队 → 上屏」之间流转：
            </p>
            <VsyncLab />
          </section>

          {/* 4.6 hwc */}
          <section id="l4-hwc" className="scroll-mt-10">
            <SectionHead no="4.6" title="GPU 与硬件合成器" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              合成的最后一公里由 HWC（Hardware Composer）裁决：能让显示控制器直出的层绝不惊动
              GPU。这条策略直接决定功耗——也是视频播放比滑动列表省电的原因之一。
            </p>
            <SpecTable head={["策略", "路径", "代价 / 收益"]} rows={HWC_ROWS} />
            <div className="mt-5 space-y-4">
              <CodeBlock
                title="terminal · 查看每个 Layer 的合成方式"
                code={`adb shell dumpsys SurfaceFlinger | grep -A 4 "Layer name"\n# 关注 compositionType：\n#   DEVICE  → HWC 直连上屏（便宜）\n#   CLIENT  → GPU 合成（贵）`}
                note="大面积 CLIENT 合成 + 高功耗？多半是某层用到了 HWC 不支持的混合模式"
              />
              <Callout tone="tip" title="SurfaceControl：跨进程的画笔">
                Android 10 开放给应用层的 SurfaceControl API，允许 App 直接创建/变换 Layer——
                SurfaceView 动画化、系统级转场都靠它。它是应用与合成器对话的官方通道。
              </Callout>
            </div>
          </section>

          {/* 4.7 src */}
          <section id="l4-src" className="scroll-mt-10">
            <SectionHead no="4.7" title="源码索引（点按复制）" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              本章源码横跨 Java 框架、C++ 引擎与 HAL 三层，点按即复制：
            </p>
            <SrcIndex />
          </section>

          {/* 4.8 trace */}
          <section id="l4-trace" className="scroll-mt-10">
            <SectionHead no="4.8" title="跟踪与调试实战" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              渲染问题的排查有四件武器，从轻到重排列：
            </p>
            <div className="space-y-5">
              <CodeBlock
                title="武器 1 · gfxinfo：帧耗时分布"
                code={`adb shell dumpsys gfxinfo com.example.app\n# 关注：\n#   Total frames rendered / Janky frames\n#   50th / 90th / 95th percentile（ms）`}
                note="重置统计：adb shell dumpsys gfxinfo <pkg> reset，然后复现卡顿场景再拉数据"
              />
              <CodeBlock
                title="武器 2 · dumpsys SurfaceFlinger：Layer 全档案"
                code={`adb shell dumpsys SurfaceFlinger > sf.txt\n# 找你的 App：搜包名，看 Layer 尺寸、格式、Buffer 状态\n# 看 VSYNC 对齐：sf.txt 里的 refresh-rate 与 hwc 合成方式`}
              />
              <CodeBlock
                title="武器 3 · Perfetto：逐帧时序图"
                code={`# ui.perfetto.dev 打开网页版，设备连上即可抓\n# 勾选 atrack：gfx（帧生命周期）、view（UI 线程）、sched\n# 看 Expected vs Actual Frame：缺口即超时阶段`}
                note="Frame Timeline 轨道是 2022 年后 Android 性能分析的默认答案"
              />
              <CodeBlock
                title="武器 4 · 开发者选项三连"
                code={`# 1) 显示 GPU 渲染模式分析 —— 竖条超过绿线即超预算\n# 2) 调试 GPU 过度绘制 —— 色块越深叠得越狠\n# 3) StrictMode（代码层）—— 揪出主线程 IO 与网络`}
              />
            </div>
          </section>

          {/* 4.9 checks */}
          <section id="l4-checks" className="scroll-mt-10">
            <SectionHead no="4.9" title="阶段验收清单" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              六项全部点亮才算通关。这一章的每一项都要在真实设备上「留下证据」：
            </p>
            <Checklist
              items={CHECKS}
              state={checks}
              toggle={toggle}
              milestone="M-04"
              completeMsg="阶段 04 通关。画面的旅程已了然——下一章潜入 ART 与内核的地下世界。"
            />
          </section>

          {/* 4.10 faq */}
          <section id="l4-faq" className="scroll-mt-10">
            <SectionHead no="4.10" title="常见坑与排障" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              渲染类问题的特点是「现象在屏幕，根因在管线」，五个高频场景：
            </p>
            <FaqList faqs={FAQS} />
          </section>
        </>
      )}
    </LessonShell>
  );
}
