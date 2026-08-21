import { useEffect, useState } from "react";
import { STAGES } from "./data";
import type { Check, Faq, LessonSection } from "./lessonKit";
import { Callout, Checklist, FaqList, LessonShell, SectionHead, SpecTable } from "./lessonKit";
import { Chip, CodeBlock, useReducedMotion } from "./lib";

/* ================= data ================= */

const SECTIONS: LessonSection[] = [
  { id: "l5-goals", no: "5.1", title: "学习目标" },
  { id: "l5-pipeline", no: "5.2", title: "ART 编译管线全景" },
  { id: "l5-aotjit", no: "5.3", title: "AOT、JIT 与 Profile 引导" },
  { id: "l5-gc", no: "5.4", title: "GC 与内存模型" },
  { id: "l5-bionic", no: "5.5", title: "bionic 与动态链接器" },
  { id: "l5-binderdrv", no: "5.6", title: "Binder 驱动：一次拷贝的真相" },
  { id: "l5-kernelfeat", no: "5.7", title: "Android 内核特性巡礼" },
  { id: "l5-src", no: "5.8", title: "源码索引（点按复制）" },
  { id: "l5-trace", no: "5.9", title: "跟踪与调试实战" },
  { id: "l5-checks", no: "5.10", title: "阶段验收清单" },
  { id: "l5-faq", no: "5.11", title: "常见坑与排障" },
];

const OBJECTIVES = [
  ["讲得清", "把「源码 → 字节码 → 机器码」的三段编译与运行时 JIT 讲成一条时间线"],
  ["追得到", "从 Runtime::Start 出发，定位解释器、JIT 与 GC 的代码入口"],
  ["测得出", "会用 dexopt、meminfo、Perfetto 量化一个应用「被编译到了什么程度」"],
  ["钻得深", "敢打开 binder.c，把一次 ioctl 的内核旅程读出形状"],
] as const;

type PipeStep = { name: string; phase: "tool" | "install" | "runtime" | "bg"; who: string; path: string; points: string[] };

const PHASE_META: Record<PipeStep["phase"], { label: string; cls: string }> = {
  tool: { label: "构建期", cls: "text-cyan border-cyan/40 bg-cyan/[0.08]" },
  install: { label: "安装期", cls: "text-amber border-amber/40 bg-amber/[0.08]" },
  runtime: { label: "运行时", cls: "text-droid border-droid/40 bg-droid/[0.08]" },
  bg: { label: "后台优化", cls: "text-rose border-rose/40 bg-rose/[0.08]" },
};

const PIPELINE: PipeStep[] = [
  {
    name: "javac → d8",
    phase: "tool",
    who: "构建工具链：把 Java 变成 Android 世界通行的字节码",
    path: "com.android.tools.r8（d8 / R8）",
    points: [
      ".java 编译为 .class",
      "d8 脱糖并合并为 .dex 字节码",
      "R8 顺手完成收缩与混淆",
    ],
  },
  {
    name: "打包进 APK",
    phase: "tool",
    who: "classes.dex 成为 APK 的心脏",
    path: "build/soong · aapt2",
    points: [
      "方法数超 65536 时 multidex 分片",
      "签名与 zipalign 就位",
      "此刻还没有任何机器码",
    ],
  },
  {
    name: "安装触发编译",
    phase: "install",
    who: "PMS 扫描完 APK，召唤 dex2oat 上场",
    path: "frameworks/base/services/.../pm/ → art/dex2oat/",
    points: [
      "安装耗时的大头就在这一刻",
      "为应用生成 .oat / .vdex / .art",
      "编译策略由 pm.dexopt.* 属性决定",
    ],
  },
  {
    name: "dex2oat · AOT",
    phase: "install",
    who: "ART 的编译器：字节码 → 原生机器码",
    path: "art/dex2oat/dex2oat_main.cc",
    points: [
      "speed-profile 模式只预编译热点方法",
      "boot.art 启动镜像被所有进程共享",
      "产物直接决定冷启动速度",
    ],
  },
  {
    name: "解释执行冷代码",
    phase: "runtime",
    who: "没被 AOT 覆盖的方法，逐条解释执行",
    path: "art/runtime/interpreter/interpreter.cc",
    points: [
      "启动延迟最低，吞吐最低",
      "同时开始记录热点 profile",
      "「首次启动慢」的根源之一",
    ],
  },
  {
    name: "JIT 热点升级",
    phase: "runtime",
    who: "跑得热的字节码，当场编译成机器码",
    path: "art/runtime/jit/jit.cc",
    points: [
      "产物进 JIT code cache，即时生效",
      "缓存有限，冷方法会被淘汰",
      "JIT 与解释器无缝切换",
    ],
  },
  {
    name: "Profile 收集",
    phase: "bg",
    who: "运行时顺手记账：哪些方法、哪些类型最热",
    path: "art/runtime/jit/profile_compilation_info.cc",
    points: [
      "周期性落盘 /data/misc/profiles/",
      "记录热点方法与类层次信息",
      "这是下一轮编译的「考纲」",
    ],
  },
  {
    name: "后台 PGO 重编译",
    phase: "bg",
    who: "充电且空闲时，按 profile 重新 dex2oat",
    path: "installd · cmd package compile",
    points: [
      "用真实使用数据指导 AOT",
      "应用「越用越快」的系统级机制",
      "Profile-Guided Optimization 闭环完成",
    ],
  },
];

const AOT_JIT_ROWS = [
  ["时机", "安装后 / 后台空闲", "方法变热的瞬间"],
  ["输入", "profile 热点 + dex 全量", "单个热点方法的字节码"],
  ["产物", ".oat 落盘，重启仍在", "JIT code cache，进程内易失"],
  ["代价", "安装慢、占磁盘", "运行时占 CPU 与内存"],
  ["角色", "决定冷启动与稳态下限", "兜住长尾与动态加载的代码"],
] as const;

const GC_CARDS = [
  ["Concurrent Copying", "Android 8+ 默认收集器：复制存活对象的并发 GC，停顿目标压进毫秒以内", "art/runtime/gc/collector/concurrent_copying.cc"],
  ["分代设计", "年轻代半空间快速回收短命对象；老年代标记-压缩兜底长命对象", "art/runtime/gc/space/"],
  ["暂停 vs 并发", "只有根扫描等极短阶段需要 stop-the-world，其余与 Java 线程并发", "art/runtime/thread_list.cc"],
  ["后台 GC", "应用切后台触发完整回收，尽量在前台无感时把内存还回去", "art/runtime/gc/heap.cc"],
] as const;

const BIONIC_ROWS = [
  ["libc.so", "系统调用封装、pthread、malloc（scudo）", "bionic/libc/"],
  ["libm.so", "数学库，按架构做了大量汇编优化", "bionic/libm/"],
  ["libdl.so", "dlopen / dlsym 动态加载接口", "bionic/libdl/"],
  ["linker64", "动态链接器本体：加载、重定位、命名空间隔离", "bionic/linker/"],
] as const;

const KERNEL_FEATS = [
  ["GKI 通用内核", "内核与厂商模块解耦：同一份内核镜像跨设备，厂商差异挪进 vendor_boot 模块", "kernel/common/ · bootable/libbootloader/"],
  ["Binder 驱动", "binderfs 动态挂载实例，每个容器一份独立 binder 设备", "drivers/android/binder.c"],
  ["ashmem → memfd", "匿名共享内存的旧实现退役，memfd 接棒提供可密封的共享文件", "mm/memfd.c"],
  ["ion → dma-heap", "图形内存分配统一到 dma-buf heaps，5.15 内核起 ion 正式退场", "drivers/dma-buf/"],
  ["PSI 压力监测", "Pressure Stall Information 量化 CPU / 内存 / IO 饥饿，LMK 决策的数据源", "kernel/sched/psi.c"],
  ["lowmemorykiller", "从内核驱动退回用户态 lmkd，按 oom_adj 与 PSI 信号回收进程", "system/memory/lmkd/"],
] as const;

type SrcItem = { path: string; note: string };
const SRC_INDEX: { group: string; items: SrcItem[] }[] = [
  {
    group: "ART 运行时",
    items: [
      { path: "art/runtime/runtime.cc", note: "Runtime::Start —— ART 的总开关" },
      { path: "art/runtime/interpreter/interpreter.cc", note: "解释器主循环" },
      { path: "art/runtime/jit/jit.cc", note: "JIT 编译线程与触发策略" },
      { path: "art/runtime/gc/heap.cc", note: "GC 触发条件与收集器调度" },
    ],
  },
  {
    group: "编译工具",
    items: [
      { path: "art/dex2oat/dex2oat_main.cc", note: "dex2oat 入口：AOT 编译全流程" },
      { path: "art/libdexfile/dex_file.cc", note: "dex 文件格式的解析器" },
      { path: "art/oatdump/", note: "反查 .oat 产物：被编译了哪些方法" },
    ],
  },
  {
    group: "bionic 与链接器",
    items: [
      { path: "bionic/libc/", note: "libc 本体：系统调用与 pthread" },
      { path: "bionic/linker/linker.cpp", note: "linker64 主流程：加载与重定位" },
      { path: "bionic/linker/linker_namespaces.cpp", note: "链接器命名空间隔离的实现" },
    ],
  },
  {
    group: "内核侧",
    items: [
      { path: "kernel/common/drivers/android/binder.c", note: "Binder 驱动：ioctl、事务与映射" },
      { path: "kernel/common/drivers/android/binderfs.c", note: "binderfs 动态实例" },
      { path: "kernel/common/mm/memfd.c", note: "memfd：ashmem 的接班人" },
    ],
  },
];

const FAQS: Faq[] = [
  {
    q: "为什么应用刚装完第一次启动特别慢？",
    a: "安装时 dex2oat 默认只编译启动关键路径（speed-profile），大量代码第一次运行时还在解释执行；用几天后 profile 攒够、后台 PGO 重编译完成，速度才「长」上来。想立刻全量编译：adb shell cmd package compile -m speed -f <pkg>。",
  },
  {
    q: "Dalvik 和 ART 到底差在哪？",
    a: "字节码同为 dex，差别在执行：Dalvik 全程 JIT，ART 在安装期引入 AOT；ART 的 GC 改为大并发低停顿，对象模型、JNI 与异常处理也都重写。5.0 起 Dalvik 退役，但「Dalvik 虚拟机」的说法仍在文档里阴魂不散。",
  },
  {
    q: "Binder 的一次拷贝到底省在哪一次？",
    a: "传统管道要两次：发送方用户态 → 内核缓冲 → 接收方用户态。Binder 的内核缓冲被同时映射进收发双方的虚拟地址空间，发送方一次 copy_from_user 写入后，接收方直接读同一物理页——省掉的是「内核 → 接收方」那次拷贝。",
  },
  {
    q: "怎么确认 dex2oat 真的编译了我的方法？",
    a: "adb shell dumpsys package dexopt <pkg> 看每个 dex 的编译状态（speed-profile / verify / quicken）；更底层用 oatdump 反汇编 .oat 产物，或开 -Xcompiler-filter 调试参数观察编译边界。",
  },
  {
    q: "GKI 内核的 dmesg 全是地址没符号，怎么读？",
    a: "发布内核剥离了符号表。拿对应版本的 vmlinux（带调试信息）配合 addr2line / scripts/decode_stacktrace.sh 反解；或者直接上 ftrace + trace-cmd 跟踪函数级事件，绕开裸地址。",
  },
];

const CHECKS: Check[] = [
  { id: "c1", text: "画出 d8 → dex2oat → JIT → PGO 的编译时间线，标出各自触发时机" },
  { id: "c2", text: "定位 Runtime::Start，说清 ART 虚拟机启动的前五步" },
  { id: "c3", text: "用 dumpsys package dexopt 检查一个应用的真实编译状态" },
  { id: "c4", text: "画出 Binder 一次拷贝的内存布局图，标出共享映射" },
  { id: "c5", text: "打开 binder.c，顺着 binder_ioctl 读完一次事务的收发" },
  { id: "c6", text: "用 Perfetto 抓出包含 ART 轨道的完整主线程时间线" },
];

/* ================= pipeline player ================= */

function PipelinePlayer() {
  const reduced = useReducedMotion();
  const [cur, setCur] = useState(0);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!playing) return;
    if (cur >= PIPELINE.length - 1) {
      setPlaying(false);
      return;
    }
    const t = window.setTimeout(() => setCur((c) => c + 1), 1700);
    return () => window.clearTimeout(t);
  }, [playing, cur]);

  const play = () => {
    if (reduced) {
      setCur(PIPELINE.length - 1);
      return;
    }
    setCur(0);
    setPlaying(true);
  };

  const s = PIPELINE[cur];
  const ph = PHASE_META[s.phase];

  return (
    <div className="rounded-lg border border-edge bg-pane overflow-hidden">
      <div className="flex items-center justify-between px-5 h-12 border-b border-edge bg-pane2/60">
        <span className="font-mono text-[11.5px] text-dim">
          <span className="text-droid">$</span> art --follow-bytecode
        </span>
        <div className="flex items-center gap-2">
          {playing && (
            <span className="hidden sm:flex items-center gap-1.5 font-mono text-[10.5px] text-amber">
              <span className="live-dot inline-block w-1.5 h-1.5 rounded-full bg-amber" />
              编译中
            </span>
          )}
          <button
            onClick={play}
            className="font-mono text-[11.5px] px-3 py-1.5 rounded border border-droid/40 bg-droid/[0.08] text-droid hover:bg-droid/[0.15] transition-colors duration-200 flex items-center gap-1.5"
          >
            <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor">
              <path d="M7 4.5v15l13-7.5L7 4.5Z" />
            </svg>
            {reduced ? "直接到终点" : cur === PIPELINE.length - 1 && !playing ? "重新播放" : "播放编译管线"}
          </button>
        </div>
      </div>

      <div className="grid lg:grid-cols-[310px_1fr]">
        <div className="border-b lg:border-b-0 lg:border-r border-edge p-4">
          <ol className="relative">
            <span className="absolute left-[9px] top-2 bottom-2 w-px bg-edge" aria-hidden />
            {PIPELINE.map((p, i) => {
              const state = i < cur ? "past" : i === cur ? "now" : "future";
              return (
                <li key={p.name}>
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
                      {p.name}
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
              环节 {cur + 1} / {PIPELINE.length}
            </span>
            <span className="font-display font-bold text-xl text-ink">{s.name}</span>
            <span className={`font-mono text-[10.5px] px-2 py-0.5 rounded border ${ph.cls}`}>{ph.label}</span>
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

/* ================= binder one-copy lab ================= */

function BinderCopyLab() {
  const [mode, setMode] = useState<"binder" | "pipe">("binder");
  const binder = mode === "binder";

  const Node = ({ title, sub, tone }: { title: string; sub: string; tone: "cyan" | "amber" | "droid" }) => {
    const map = {
      cyan: "border-cyan/40 text-cyan",
      amber: "border-amber/40 text-amber",
      droid: "border-droid/40 text-droid",
    }[tone];
    return (
      <div className={`rounded-lg border bg-pane px-4 py-3 text-center ${map}`}>
        <p className="font-mono text-[12px] font-medium">{title}</p>
        <p className="mt-0.5 font-mono text-[10px] text-faint">{sub}</p>
      </div>
    );
  };

  const Arrow = ({ copy }: { copy?: number }) => (
    <div className="flex flex-col items-center mx-1.5 shrink-0">
      <svg width="46" height="12" viewBox="0 0 46 12" fill="none" className={copy ? "text-rose" : "text-droid/70"}>
        <path d="M1 6h40m-6-5 6 5-6 5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span className={`font-mono text-[9.5px] mt-0.5 ${copy ? "text-rose" : "text-faint"}`}>
        {copy ? `拷贝 #${copy}` : "共享映射"}
      </span>
    </div>
  );

  return (
    <div className="rounded-lg border border-edge bg-pane overflow-hidden">
      <div className="flex items-center gap-2 px-5 h-12 border-b border-edge bg-pane2/60">
        <span className="font-mono text-[11px] text-faint mr-2">数据通路对比 ·</span>
        {(["binder", "pipe"] as const).map((m) => (
          <button
            key={m}
            onClick={() => setMode(m)}
            className={`font-mono text-[11.5px] px-3 py-1.5 rounded border transition-all duration-200 ${
              mode === m
                ? m === "binder"
                  ? "border-droid/50 bg-droid/[0.1] text-droid"
                  : "border-rose/50 bg-rose/[0.08] text-rose"
                : "border-edge text-faint hover:text-dim hover:border-edge2"
            }`}
          >
            {m === "binder" ? "Binder · 一次拷贝" : "传统管道 · 两次拷贝"}
          </button>
        ))}
      </div>

      <div key={mode} className="panel-in p-5 sm:p-7">
        <div className="flex flex-wrap items-center justify-center gap-y-4">
          <Node title="发送方用户态" sub="Parcel 数据" tone="cyan" />
          <Arrow copy={1} />
          <Node title="内核缓冲区" sub={binder ? "binder_buffer" : "pipe / socket buf"} tone="amber" />
          <Arrow copy={binder ? undefined : 2} />
          <Node title="接收方用户态" sub={binder ? "直接读同一物理页" : "copy_to_user 落盘"} tone="droid" />
        </div>

        {binder && (
          <div className="mt-6 rounded-lg border border-droid/30 bg-droid/[0.05] px-5 py-4">
            <p className="font-mono text-[11px] tracking-[0.2em] text-droid mb-2">▸ 秘密在 vm_area_struct</p>
            <p className="text-[13px] leading-[1.9] text-dim">
              Binder 驱动为每个进程维护一块内核缓冲，并把它的物理页
              <span className="text-ink font-medium">同时映射进发送方与接收方的虚拟地址空间</span>。发送方一次
              <span className="font-mono text-[12px] text-cyan"> copy_from_user</span>{" "}
              写入后，接收方直接就能读——中间不存在第二次拷贝，这是管道与 socket 做不到的。
            </p>
          </div>
        )}
        {!binder && (
          <div className="mt-6 rounded-lg border border-rose/30 bg-rose/[0.05] px-5 py-4">
            <p className="font-mono text-[11px] tracking-[0.2em] text-rose mb-2">▸ 传统 IPC 的两次拷贝</p>
            <p className="text-[13px] leading-[1.9] text-dim">
              pipe / socket 的路径：发送方 <span className="font-mono text-[12px] text-cyan">copy_from_user</span> 进内核 →
              接收方 <span className="font-mono text-[12px] text-cyan">copy_to_user</span>{" "}
              再拷一次。数据越大越吃亏——这也是高频跨进程通信必须用 Binder 的底层原因。
            </p>
          </div>
        )}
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
                  <code className={`font-mono text-[11.5px] shrink-0 transition-colors duration-200 break-all sm:w-[48%] ${on ? "text-droid" : "text-cyan/90"}`}>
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

/* ================= lesson 05 ================= */

export function Lesson05({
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
  const stage = STAGES[4];
  return (
    <LessonShell
      stage={stage}
      sections={SECTIONS}
      checkKey="aosp-lesson05-checks"
      checks={CHECKS}
      prev={prev}
      next={next}
      onClose={onClose}
      onNavigate={onNavigate}
      chips={
        <>
          <Chip tone="green">⏱ 约 18 学时</Chip>
          <Chip tone="plain">难度 · 进阶</Chip>
          <Chip tone="cyan">前置 · 阶段 04 通关</Chip>
          <Chip tone="amber">产出 · ART 编译模型图 × Binder 路径图</Chip>
        </>
      }
    >
      {({ checks, toggle }) => (
        <>
          {/* 5.1 goals */}
          <section id="l5-goals" className="scroll-mt-10">
            <SectionHead no="5.1" title="学习目标" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              前面四章都在用户态打转，这一章<span className="text-ink font-medium">向下钻两层</span>：先看 ART
              如何把字节码变成飞起来的机器码，再看 Binder 与那些 Android 特有的内核设施如何托住整个世界。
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

          {/* 5.2 pipeline */}
          <section id="l5-pipeline" className="scroll-mt-10">
            <SectionHead no="5.2" title="ART 编译管线全景" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              一段 Java 代码要经历<span className="text-ink font-medium">构建、安装、运行、后台</span>四个时态才跑到满速。
              点「播放编译管线」，看 .java 一路变成机器码的八站旅程——右侧徽章标着每一站发生的时态。
            </p>
            <PipelinePlayer />
          </section>

          {/* 5.3 aot/jit */}
          <section id="l5-aotjit" className="scroll-mt-10">
            <SectionHead no="5.3" title="AOT、JIT 与 Profile 引导" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              Android 7 起 ART 走「混合编译」：安装期 AOT 打底、运行期 JIT 救场、profile 在两者之间牵线。
              一张表看清分工：
            </p>
            <SpecTable head={["维度", "AOT（dex2oat）", "JIT"]} rows={AOT_JIT_ROWS} />
            <div className="mt-5 space-y-5">
              <CodeBlock
                title="terminal · 手动操纵编译策略"
                code={`# 查看当前编译状态：verify / quicken / speed-profile / speed\nadb shell dumpsys package dexopt | grep -A6 com.example.app\n\n# 强制全量编译（研究用，真实场景交给系统）\nadb shell cmd package compile -m speed -f com.example.app\n\n# 清空编译产物，回到「刚安装」状态\nadb shell cmd package compile --reset com.example.app`}
                note="对比 reset 前后 am start -W 的 TotalTime，能直观感受 AOT 的价值"
              />
              <Callout tone="note" title="「越用越快」不是错觉">
                profile 文件躺在 <span className="font-mono text-[12.5px] text-cyan">/data/misc/profiles/</span>，
                记录你真实点过的热点。系统在充电空闲时拿它重编译——同一个应用，老用户的启动速度真的更快。
              </Callout>
            </div>
          </section>

          {/* 5.4 gc */}
          <section id="l5-gc" className="scroll-mt-10">
            <SectionHead no="5.4" title="GC 与内存模型" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              移动端 GC 的第一性原理是<span className="text-ink font-medium">别让用户看见停顿</span>。ART 的并发复制收集器把
              stop-the-world 压缩到只剩极短的根扫描：
            </p>
            <div className="grid sm:grid-cols-2 gap-3.5">
              {GC_CARDS.map(([t, d, p]) => (
                <div key={t} className="rounded-lg border border-edge bg-pane p-5 transition-all duration-300 hover:border-amber/40 hover:-translate-y-[2px]">
                  <p className="font-display font-bold text-[14.5px] text-ink">{t}</p>
                  <p className="mt-2 text-[12.5px] leading-relaxed text-dim">{d}</p>
                  <code className="mt-3 block font-mono text-[10.5px] text-faint break-all">{p}</code>
                </div>
              ))}
            </div>
            <div className="mt-5 space-y-5">
              <CodeBlock
                title="terminal · 内存视角两连"
                code={`adb shell dumpsys meminfo com.example.app\n# Native Heap / Java Heap / Graphics 分区一目了然\n\nadb shell am dumpheap com.example.app /data/local/tmp/app.hprof\nadb pull /data/local/tmp/app.hprof    # 拖进 Android Studio 分析`}
              />
              <Callout tone="tip" title="GC 日志是免费的">
                logcat 里过滤 tag <span className="font-mono text-[12.5px] text-droid">art</span>{" "}
                就能看到每次 GC 的类型、回收量与暂停时长（形如 Explicit concurrent copying GC freed…），调内存问题的第一现场。
              </Callout>
            </div>
          </section>

          {/* 5.5 bionic */}
          <section id="l5-bionic" className="scroll-mt-10">
            <SectionHead no="5.5" title="bionic 与动态链接器" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              Android 不用 glibc，自己养了一套 bionic：更小、更快、许可更宽松。所有 native 代码——包括 ART
              自己——都跑在它和 linker64 之上：
            </p>
            <SpecTable head={["组件", "职责", "源码"]} rows={BIONIC_ROWS} />
            <div className="mt-5 space-y-4">
              <Callout tone="warn" title="链接器命名空间：乱链接的时代结束了">
                Android 7 起应用不能再随手 dlopen 系统私有库（libandroid_runtime 之类）：linker
                把进程拆成多个命名空间，只有 <span className="font-mono text-[12.5px] text-amber">/system/etc/public.libraries.txt</span>{" "}
                白名单里的 NDK 库可跨界。看到「dlopen failed: library not found」先查这里。
              </Callout>
              <CodeBlock
                title="terminal · 观察链接过程"
                code={`# 看进程加载了哪些库\nadb shell cat /proc/$(pidof com.example.app)/maps | grep '\\.so'\n\n# 打开 linker 调试日志\nadb shell setprop debug.ld.app.com.example.app dlopen,dlerror\nadb logcat -s linker`}
              />
            </div>
          </section>

          {/* 5.6 binder driver */}
          <section id="l5-binderdrv" className="scroll-mt-10">
            <SectionHead no="5.6" title="Binder 驱动：一次拷贝的真相" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              「一次拷贝」被引用了无数次，但很少有人真正画出内存布局。切换下面两种模式，对比数据在用户态与内核之间的走法：
            </p>
            <BinderCopyLab />
            <div className="mt-5 space-y-5">
              <CodeBlock
                title="terminal · 内核侧的 Binder 观察点"
                code={`# 事务队列（需 root）\nadb shell cat /sys/kernel/debug/binder/transactions\n\n# 用 ftrace 抓一次 ioctl 的内核旅程\nadb shell "echo 1 > /sys/kernel/tracing/events/binder/enable"\nadb shell cat /sys/kernel/tracing/trace_pipe`}
              />
              <Callout tone="note" title="oneway 的代价与红利">
                标记 oneway 的调用走异步队列：驱动把数据塞进目标进程就返回，不阻塞调用方。输入派发、回调通知大量使用；
                代价是没有返回值，服务端的崩溃也传不回来。
              </Callout>
            </div>
          </section>

          {/* 5.7 kernel features */}
          <section id="l5-kernelfeat" className="scroll-mt-10">
            <SectionHead no="5.7" title="Android 内核特性巡礼" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              Android 在内核上刻下了自己的印记。六张卡片，六个「只有 Android 才这样」的设施：
            </p>
            <div className="grid sm:grid-cols-2 gap-3.5">
              {KERNEL_FEATS.map(([t, d, p]) => (
                <div key={t} className="rounded-lg border border-edge bg-pane p-5 transition-all duration-300 hover:border-cyan/40 hover:-translate-y-[2px]">
                  <p className="font-display font-bold text-[14.5px] text-ink">{t}</p>
                  <p className="mt-2 text-[12.5px] leading-relaxed text-dim">{d}</p>
                  <code className="mt-3 block font-mono text-[10.5px] text-faint break-all">{p}</code>
                </div>
              ))}
            </div>
          </section>

          {/* 5.8 src */}
          <section id="l5-src" className="scroll-mt-10">
            <SectionHead no="5.8" title="源码索引（点按复制）" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              本章源码横跨 art/、bionic/ 与 kernel/ 三棵树，按主题分四组，点按即复制：
            </p>
            <SrcIndex />
          </section>

          {/* 5.9 trace */}
          <section id="l5-trace" className="scroll-mt-10">
            <SectionHead no="5.9" title="跟踪与调试实战" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              四个武器，分别对准编译状态、内存、运行时事件与内核：
            </p>
            <div className="space-y-5">
              <CodeBlock
                title="武器 1 · Perfetto：ART 轨道全开"
                code={`# 在 ui.perfetto.dev 配置 track: art、dalvik、binder\n# 或命令行快速抓 10 秒\nadb shell perfetto -c - --txt -o /data/misc/perfetto-traces/trace <<EOF\nbuffers: { size_kb: 63488 }\ndata_sources: { config { name: "linux.ftrace" } }\nduration_ms: 10000\nEOF`}
                note="ART 轨道里能看见 JIT 编译事件、GC 暂停与锁竞争"
              />
              <CodeBlock
                title="武器 2 · 进程内存地图"
                code={`adb shell cat /proc/$(pidof com.example.app)/maps | grep -E "oat|vdex|art"\n# base.odex 的地址范围，就是 AOT 产物被映射进来的位置`}
              />
              <CodeBlock
                title="武器 3 · VM 参数调优位"
                code={`adb shell getprop | grep dalvik.vm\n# dalvik.vm.heapgrowthlimit=256m\n# dalvik.vm.jitinitialsize=...\n# 系统属性即 VM 的配置文件`}
              />
              <CodeBlock
                title="武器 4 · 内核侧 dmesg + ftrace"
                code={`adb shell su -c dmesg | grep -E "binder|lowmemory"\nadb shell "cat /proc/pressure/memory"   # PSI：内存饥饿程度`}
              />
            </div>
          </section>

          {/* 5.10 checks */}
          <section id="l5-checks" className="scroll-mt-10">
            <SectionHead no="5.10" title="阶段验收清单" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              六项全部点亮才算通关。本章的验收跨越用户态与内核，每一项都要求「既说得出，也找得到」：
            </p>
            <Checklist
              items={CHECKS}
              state={checks}
              toggle={toggle}
              milestone="M-05"
              completeMsg="阶段 05 通关。从字节码到内核的纵深已打通——最后一站：把知识做成作品。"
            />
          </section>

          {/* 5.11 faq */}
          <section id="l5-faq" className="scroll-mt-10">
            <SectionHead no="5.11" title="常见坑与排障" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              运行时与内核的问题往往「现象在应用层，根因在地基」，五个高频场景：
            </p>
            <FaqList faqs={FAQS} />
          </section>
        </>
      )}
    </LessonShell>
  );
}
