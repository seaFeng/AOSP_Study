import { useEffect, useState } from "react";
import { STAGES } from "./data";
import type { Stage } from "./data";
import type { Check, Faq, LessonSection } from "./lessonKit";
import { Callout, Checklist, FaqList, LessonShell, SectionHead, SpecTable } from "./lessonKit";
import { Chip, CodeBlock, useReducedMotion } from "./lib";

const SECTIONS: LessonSection[] = [
  { id: "l5-goals", no: "5.1", title: "学习目标" },
  { id: "l5-pipeline", no: "5.2", title: "ART 编译管线全景" },
  { id: "l5-jit", no: "5.3", title: "AOT、JIT 与 Profile 引导" },
  { id: "l5-gc", no: "5.4", title: "GC 与内存模型" },
  { id: "l5-bionic", no: "5.5", title: "bionic 与动态链接器" },
  { id: "l5-binder", no: "5.6", title: "Binder 驱动：一次拷贝的真相" },
  { id: "l5-features", no: "5.7", title: "Android 内核特性巡礼" },
  { id: "l5-src", no: "5.8", title: "源码索引（点按复制）" },
  { id: "l5-trace", no: "5.9", title: "跟踪与调试实战" },
  { id: "l5-checks", no: "5.10", title: "阶段验收清单" },
  { id: "l5-faq", no: "5.11", title: "常见坑与排障" },
];

const OBJECTIVES = [
  ["讲得清", "说清一段 Java 代码从安装到执行经历的全部编译形态"],
  ["追得到", "用 oatdump 与 /proc 找到编译产物与内存布局的证据"],
  ["测得出", "会量化 GC 停顿与 dex2oat 耗时，把感觉变成数字"],
  ["钻得深", "读懂一次 Binder ioctl 在内核里的完整路径"],
] as const;

type PipeStep = { name: string; phase: "build" | "install" | "runtime" | "bg"; who: string; path: string; points: string[] };
const PHASE_META: Record<PipeStep["phase"], { label: string; cls: string }> = {
  build: { label: "构建期", cls: "text-cyan border-cyan/40 bg-cyan/[0.08]" },
  install: { label: "安装期", cls: "text-amber border-amber/40 bg-amber/[0.08]" },
  runtime: { label: "运行时", cls: "text-droid border-droid/40 bg-droid/[0.08]" },
  bg: { label: "后台优化", cls: "text-rose border-rose/40 bg-rose/[0.08]" },
};

const PIPE: PipeStep[] = [
  { name: "d8 编译 dex", phase: "build", who: "Gradle/Soong 把 .java 变成 classes.dex", path: "art/tools/", points: ["字节码是 ART 的输入格式", "R8 在此前已完成混淆与收缩", "多 dex 分包也在这一步决定"] },
  { name: "APK 安装触发", phase: "install", who: "PackageManager 调用 installd 做 dexopt", path: "frameworks/base/services/core/java/com/android/server/pm/", points: ["installd 以 root 代为执行 dex2oat", "编译策略由 pm.dexopt.install 决定", "首次安装的「正在优化」就是它"] },
  { name: "dex2oat 预编译", phase: "install", who: "ART 的离线编译器，产出 .oat / .vdex", path: "art/dex2oat/", points: ["speed-profile：只编译 Profile 里的热点", "oat = 机器码 + 元数据", "vdex 存快速校验的 dex 副本"] },
  { name: "解释执行", phase: "runtime", who: "冷代码从解释器起步", path: "art/runtime/interpreter/", points: ["启动快，执行慢", "解释器同时采集执行热度", "hotness 计数器达到阈值触发 JIT"] },
  { name: "JIT 热点升级", phase: "runtime", who: "后台 JIT 线程把热点编译成机器码", path: "art/runtime/jit/", points: ["分层：简单 JIT → OSR 全量 JIT", "代码缓存在进程内，重启失效", "Profile 持续写入磁盘"] },
  { name: "Profile 收集", phase: "runtime", who: "记录哪些方法/类真的被用到", path: "art/runtime/jit/profile_compilation_info.cc", points: ["cur/ 与 ref/ 两份 profile 合并", "应用空闲或充电时触发", "是「越用越快」的数据来源"] },
  { name: "PGO 重编译", phase: "bg", who: "后台守护进程依据 Profile 重跑 dex2oat", path: "frameworks/base/cmds/dexoptanalyzer/", points: ["idle 时执行，用户无感", "下一次启动直接吃到 AOT", "OTA 大版本后全量重来一遍"] },
];

const JIT_ROWS = [
  ["何时编译", "安装后 / 后台空闲", "执行中，热点出现即编译"],
  ["编译范围", "Profile 命中的方法（或全部）", "单次运行的热点方法"],
  ["产物寿命", "落盘持久化（.oat）", "进程内存，重启失效"],
  ["启动影响", "首启快（已预编译）", "首启慢，越用越快"],
  ["典型策略", "speed-profile（Android 9+ 默认）", "始终与 AOT 协作，不单独开关"],
] as const;

const GC_CARDS = [
  ["并发复制", "Concurrent Copying GC：大部分阶段与应用线程并发，只在翻转时短暂停顿"],
  ["分代假设", "年轻代对象朝生暮死：Minor GC 频繁但便宜，Major GC 少而彻底"],
  ["停顿控制", "暂停目标默认 < 5 ms：读屏障 + 并发标记让 STW 只剩「翻转」一瞬"],
  ["后台 GC", "应用切后台时主动压缩整理，回前台时内存更紧凑、分配更快"],
] as const;

const BIONIC_ROWS = [
  ["libc", "C 标准库的 Android 实现", "系统调用包装与字符串/内存函数"],
  ["linker", "动态链接器", "dlopen / 命名空间隔离 / RELRO"],
  ["libm", "数学库", "按架构优化的浮点实现"],
  ["libdl", "动态加载接口", "dlsym 查符号的后端"],
] as const;

const KERNEL_FEATURES = [
  ["GKI", "Generic Kernel Image：所有设备共享同一内核二进制，厂商差异收进 vendor 模块"],
  ["binderfs", "动态挂载 binder 设备：容器与多实例场景不再靠静态设备节点"],
  ["memfd", "ashmem 的接班人：标准 Linux 匿名共享内存文件，配合 F_SEAL 防篡改"],
  ["dma-heap", "ion 的接班人：统一的 DMA 缓冲分配接口，图形与相机都走它"],
  ["PSI", "Pressure Stall Information：量化 CPU/内存/IO 压力，lmkd 的决策依据"],
  ["lmkd", "Low Memory Killer Daemon：用户态的内存杀手，按 oom_adj 回收进程"],
] as const;

type SrcItem = { path: string; note: string };
const SRC_INDEX: { group: string; items: SrcItem[] }[] = [
  { group: "ART 核心", items: [
    { path: "art/runtime/", note: "虚拟机主体：线程、GC、解释器、JIT" },
    { path: "art/dex2oat/", note: "离线 AOT 编译器" },
    { path: "art/libdexfile/", note: "dex 格式解析库" },
    { path: "art/compiler/", note: "优化管道（optimizing compiler）" },
  ]},
  { group: "bionic 与链接", items: [
    { path: "bionic/libc/", note: "libc：syscall 包装与基础函数" },
    { path: "bionic/linker/", note: "动态链接器与命名空间" },
  ]},
  { group: "内核", items: [
    { path: "kernel/common/", note: "GKI 内核源码树" },
    { path: "kernel/common/drivers/android/", note: "binder / binderfs 驱动" },
    { path: "kernel/common/mm/", note: "内存管理与 PSI" },
  ]},
];

const FAQS: Faq[] = [
  { q: "应用第一次打开特别慢，是 dex2oat 没跑完吗？", a: "多半是。Android 9 起默认 speed-profile：安装时只做轻量编译，真正的 AOT 等后台收集够 Profile 再补。清数据或刚 OTA 之后首启慢是预期行为，用几次后才会「热」起来。" },
  { q: "ART 和 Dalvik 的本质差别是什么？", a: "Dalvik 纯解释 + 运行时 JIT，优化窗口短；ART 把编译重心移到安装期与后台（AOT + Profile），运行时 JIT 只补漏。代价是安装体积与时间，收益是全生命周期的执行效率。" },
  { q: "怎么确认某个方法被 AOT 还是 JIT 了？", a: "oatdump --oat-file=<path> 看方法是否带 Compiled 标记；运行时则开 -verbose:jit 或用 simpleperf 采样，热点落在 oat 段即 AOT，落在 jit-cache 段即 JIT。" },
  { q: "GC 日志里 ConcurrentCopying 的 pause 为什么还有几毫秒？", a: "翻转（flip）阶段必须 STW：交换 GC 角色与读屏障状态。ART 把这一瞬压到 1~3 ms，其余标记/复制都在并发进行。想再低只能靠减少分配速率。" },
  { q: "Binder「一次拷贝」到底省在哪一次？", a: "传统 IPC 要「用户→内核→用户」两次拷贝；Binder 的接收方 mmap 了驱动缓冲区，发送方 copy_from_user 写入的那页物理内存，接收方地址空间里直接可读——省掉的是第二次。" },
];

const CHECKS: Check[] = [
  { id: "c1", text: "画出 dex → oat 的编译管线，标出每个阶段的触发时机" },
  { id: "c2", text: "用 getprop 读出本机的 pm.dexopt.* 策略" },
  { id: "c3", text: "oatdump 找到一个 Compiled 标记的方法" },
  { id: "c4", text: "抓一次 GC 日志，读出 ConcurrentCopying 的暂停时长" },
  { id: "c5", text: "在 /proc/<pid>/maps 里找到 binder 的共享映射区" },
  { id: "c6", text: "讲清 speed-profile 策略下「越用越快」的完整闭环" },
];

function PipelinePlayer() {
  const reduced = useReducedMotion();
  const [cur, setCur] = useState(0);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (!playing) return;
    if (cur >= PIPE.length - 1) { setPlaying(false); return; }
    const t = window.setTimeout(() => setCur((c) => c + 1), 1700);
    return () => window.clearTimeout(t);
  }, [playing, cur]);
  const play = () => {
    if (reduced) { setCur(PIPE.length - 1); return; }
    setCur(0);
    setPlaying(true);
  };
  const s = PIPE[cur];
  const ph = PHASE_META[s.phase];
  return (
    <div className="rounded-lg border border-edge bg-pane overflow-hidden">
      <div className="flex items-center justify-between px-5 h-12 border-b border-edge bg-pane2/60">
        <span className="font-mono text-[11.5px] text-dim"><span className="text-droid">$</span> art --trace-compile</span>
        <div className="flex items-center gap-2">
          {playing && (
            <span className="hidden sm:flex items-center gap-1.5 font-mono text-[10.5px] text-amber"><span className="live-dot inline-block w-1.5 h-1.5 rounded-full bg-amber" />推进中</span>
          )}
          <button onClick={play} className="font-mono text-[11.5px] px-3 py-1.5 rounded border border-droid/40 bg-droid/[0.08] text-droid hover:bg-droid/[0.15] transition-colors duration-200 flex items-center gap-1.5">
            <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15l13-7.5L7 4.5Z" /></svg>
            {reduced ? "直接到终点" : cur === PIPE.length - 1 && !playing ? "重新推进" : "推进编译管线"}
          </button>
        </div>
      </div>
      <div className="grid lg:grid-cols-[310px_1fr]">
        <div className="border-b lg:border-b-0 lg:border-r border-edge p-4">
          <ol className="relative">
            <span className="absolute left-[9px] top-2 bottom-2 w-px bg-edge" aria-hidden />
            {PIPE.map((j, i) => {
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
            <span className="font-mono text-[11px] text-faint">站点 {cur + 1} / {PIPE.length}</span>
            <span className="font-display font-bold text-xl text-ink">{s.name}</span>
            <span className={`font-mono text-[10.5px] px-2 py-0.5 rounded border ${ph.cls}`}>{ph.label}</span>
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

function CopyLab() {
  const [mode, setMode] = useState<"binder" | "pipe">("binder");
  const isBinder = mode === "binder";
  return (
    <div className="rounded-lg border border-edge bg-pane overflow-hidden">
      <div className="px-5 py-4 border-b border-edge bg-pane2/50 flex flex-wrap items-center gap-2">
        <span className="font-mono text-[10.5px] tracking-[0.2em] text-faint uppercase mr-1">数据通路</span>
        {[
          { id: "binder" as const, name: "Binder · 一次拷贝" },
          { id: "pipe" as const, name: "管道 · 两次拷贝" },
        ].map((x) => (
          <button key={x.id} onClick={() => setMode(x.id)} className={`font-mono text-[12px] px-3 py-1.5 rounded border transition-all duration-200 ${mode === x.id ? "border-droid/50 bg-droid/[0.1] text-droid" : "border-edge text-faint hover:text-dim hover:border-edge2"}`}>{x.name}</button>
        ))}
      </div>
      <div key={mode} className="panel-in p-5">
        <div className="grid sm:grid-cols-3 gap-3">
          {isBinder ? (
            <>
              <div className="rounded-lg border border-cyan/30 bg-cyan/[0.05] p-4">
                <p className="font-mono text-[11px] text-cyan mb-1.5">发送方用户态</p>
                <p className="text-[12px] text-dim leading-relaxed">Parcel 数据躺在自己的堆内存里</p>
              </div>
              <div className="rounded-lg border border-droid/40 bg-droid/[0.06] p-4 flex flex-col justify-center">
                <p className="font-mono text-[11px] text-droid mb-1.5">内核 · 共享映射区</p>
                <p className="text-[12px] text-dim leading-relaxed">copy_from_user <span className="text-droid font-bold">1 次</span> → 同一物理页映射进接收方</p>
              </div>
              <div className="rounded-lg border border-amber/30 bg-amber/[0.05] p-4">
                <p className="font-mono text-[11px] text-amber mb-1.5">接收方用户态</p>
                <p className="text-[12px] text-dim leading-relaxed">mmap 的地址直接可读，零额外拷贝</p>
              </div>
            </>
          ) : (
            <>
              <div className="rounded-lg border border-cyan/30 bg-cyan/[0.05] p-4">
                <p className="font-mono text-[11px] text-cyan mb-1.5">发送方用户态</p>
                <p className="text-[12px] text-dim leading-relaxed">write() 触发<span className="text-rose font-bold"> 第 1 次拷贝</span></p>
              </div>
              <div className="rounded-lg border border-edge bg-pane2 p-4 flex flex-col justify-center">
                <p className="font-mono text-[11px] text-dim mb-1.5">内核缓冲区</p>
                <p className="text-[12px] text-dim leading-relaxed">数据在这里中转</p>
              </div>
              <div className="rounded-lg border border-amber/30 bg-amber/[0.05] p-4">
                <p className="font-mono text-[11px] text-amber mb-1.5">接收方用户态</p>
                <p className="text-[12px] text-dim leading-relaxed">read() 触发<span className="text-rose font-bold"> 第 2 次拷贝</span></p>
              </div>
            </>
          )}
        </div>
        <p className="mt-4 text-[13px] leading-[1.9] text-dim">
          {isBinder
            ? "接收方进程启动时就 mmap 了这段内核缓冲区：驱动写入的物理页与接收方「看到」的是同一块，于是整条链路上只发生一次拷贝。这段映射每进程 1 MB - 8 KB，也是事务大小的上限。"
            : "传统路径必须进出内核两次：数据先拷进内核缓冲区，再被接收方拷走。数据量越大，Binder 的优势越明显——这正是 Android 选它做系统总线的原因。"}
        </p>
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

export function Lesson05({ onClose, onNavigate, prev, next }: { onClose: () => void; onNavigate?: (id: string) => void; prev?: Stage; next?: Stage }) {
  const stage = STAGES[4];
  return (
    <LessonShell stage={stage} sections={SECTIONS} checkKey="aosp-lesson05-checks" checks={CHECKS} prev={prev} next={next} onClose={onClose} onNavigate={onNavigate}
      chips={<><Chip tone="green">⏱ 约 18 学时</Chip><Chip tone="plain">难度 · 进阶 → 深入</Chip><Chip tone="cyan">前置 · 阶段 04 通关</Chip><Chip tone="amber">产出 · 编译管线图 × 内核证据链</Chip></>}
    >
      {({ checks, toggle }) => (
        <>
          <section id="l5-goals" className="scroll-mt-10">
            <SectionHead no="5.1" title="学习目标" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              前面四章都在「系统之上」，这一章向下两层：<span className="text-ink font-medium">代码如何被执行</span>（ART），以及<span className="text-ink font-medium">系统靠什么运转</span>（内核）。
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

          <section id="l5-pipeline" className="scroll-mt-10">
            <SectionHead no="5.2" title="ART 编译管线全景" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">一段 Java 代码从写下到执行，要穿过构建、安装、运行与后台四个时态。点「推进编译管线」看它的一生：</p>
            <PipelinePlayer />
          </section>

          <section id="l5-jit" className="scroll-mt-10">
            <SectionHead no="5.3" title="AOT、JIT 与 Profile 引导" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">两个编译器不是竞争关系，而是接力：AOT 管「已知热点」，JIT 管「现场热点」，Profile 是它们之间的信使。</p>
            <SpecTable head={["维度", "AOT（dex2oat）", "JIT（运行时）"]} rows={JIT_ROWS} />
            <div className="mt-5 space-y-5">
              <CodeBlock
                title="terminal · 手动操纵编译策略"
                code={`adb shell getprop | grep dexopt          # 查看各场景的默认策略\nadb shell cmd package compile -m speed-profile -f com.example.app\nadb shell cmd package compile -m reset com.example.app   # 清空产物回到解释执行\nadb shell cmd package compile -a -m speed                 # 全量 AOT（慎用，极慢）`}
                note="reset 之后能亲眼看到应用「从慢变快」的全过程——理解 PGO 的最佳实验"
              />
              <Callout tone="note" title="「越用越快」的闭环">解释采集热度 → JIT 现场提速 → Profile 落盘 → 空闲时 dex2oat 预编译 → 下次启动直接 AOT。Android 9 之后这条闭环默认开启，无需任何配置。</Callout>
            </div>
          </section>

          <section id="l5-gc" className="scroll-mt-10">
            <SectionHead no="5.4" title="GC 与内存模型" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">ART 的 GC 为手机而生：停顿要短、后台要勤、内存要省。四个设计支柱：</p>
            <div className="grid sm:grid-cols-2 gap-3.5">
              {GC_CARDS.map(([t, d]) => (
                <div key={t} className="rounded-lg border border-edge bg-pane p-5 transition-all duration-300 hover:border-cyan/40 hover:-translate-y-[2px]">
                  <p className="font-display font-bold text-[14.5px] text-ink">{t}</p>
                  <p className="mt-2.5 text-[12.5px] leading-relaxed text-dim">{d}</p>
                </div>
              ))}
            </div>
            <div className="mt-5 space-y-5">
              <CodeBlock
                title="terminal · 内存与 GC 观测"
                code={`adb shell dumpsys meminfo com.example.app    # PSS/RSS 与对象统计\nadb shell am dumpheap com.example.app /data/local/tmp/app.hprof\nadb logcat -s art                            # GC 日志：原因、耗时、回收量`}
              />
              <Callout tone="tip" title="hprof 工作流">am dumpheap 导出的 hprof 需要用 hprof-conv 转成标准格式，再拖进 Android Studio Profiler / MAT 分析——内存泄漏排查的标准姿势。</Callout>
            </div>
          </section>

          <section id="l5-bionic" className="scroll-mt-10">
            <SectionHead no="5.5" title="bionic 与动态链接器" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">Android 不用 glibc：bionic 更小、更快、许可证更干净，ART 与所有 native 库都跑在它之上。</p>
            <SpecTable head={["组件", "角色", "看点"]} rows={BIONIC_ROWS} />
            <div className="mt-5 space-y-5">
              <CodeBlock
                title="terminal · 链接器视角"
                code={`adb shell cat /proc/<pid>/maps | grep -E "libc|linker"   # 内存里的库布局\nadb shell setprop debug.ld.all "dlopen,dlerror"          # 打开链接器调试日志\nadb logcat -s linker`}
                note="命名空间隔离（namespace）让 vendor 库与 system 库互不污染——Treble 在链接层的体现"
              />
              <Callout tone="warn" title="为什么不能随便 dlopen 系统私有库">linker 的命名空间与白名单会拒绝跨边界加载：从 Android 7 起，应用 dlopen 非 NDK 库直接报错。要调系统能力，走 NDK 公开接口。</Callout>
            </div>
          </section>

          <section id="l5-binder" className="scroll-mt-10">
            <SectionHead no="5.6" title="Binder 驱动：一次拷贝的真相" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">第三章讲了 Binder 的用法，这里看它在内核里的家。切换两种数据通路，直观对比拷贝次数：</p>
            <CopyLab />
            <div className="mt-5">
              <CodeBlock
                title="terminal · 在 /proc 里找到证据"
                code={`adb shell cat /proc/<pid>/maps | grep binder\n# 7f... r--p ... /dev/binder   ← 进程 mmap 的共享映射区\nadb shell su -c cat /sys/kernel/debug/binder/proc/<pid>`}
                note="debugfs 里能看到每个进程的事务队列、线程池与引用计数"
              />
            </div>
          </section>

          <section id="l5-features" className="scroll-mt-10">
            <SectionHead no="5.7" title="Android 内核特性巡礼" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">这些特性大多已从「Android 私货」并入 Linux 主线——读内核时认准它们：</p>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {KERNEL_FEATURES.map(([t, d]) => (
                <div key={t} className="rounded-lg border border-edge bg-pane p-5 transition-all duration-300 hover:border-droid/40 hover:-translate-y-[2px]">
                  <p className="font-display font-bold text-[14.5px] text-ink font-mono">{t}</p>
                  <p className="mt-2.5 text-[12.5px] leading-relaxed text-dim">{d}</p>
                </div>
              ))}
            </div>
          </section>

          <section id="l5-src" className="scroll-mt-10">
            <SectionHead no="5.8" title="源码索引（点按复制）" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">art/、bionic/、kernel/ 三棵树，三组入口：</p>
            <SrcIndex />
          </section>

          <section id="l5-trace" className="scroll-mt-10">
            <SectionHead no="5.9" title="跟踪与调试实战" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">四件武器，覆盖编译、内存、运行与内核四个层面：</p>
            <div className="space-y-5">
              <CodeBlock title="武器 1 · oatdump：看 AOT 产物" code={`adb pull /data/app/.../oat/arm64/base.odex\noatdump --oat-file=base.odex --output=base.txt\n# 搜 \"Compiled\"：哪些方法被预编译一目了然`} />
              <CodeBlock title="武器 2 · simpleperf：统一采样" code={`simpleperf record -p <pid> -g --duration 10\nsimpleperf report\n# 同时采样 Java/JIT/AOT/native 栈，不再需要两套工具`} />
              <CodeBlock title="武器 3 · VM 属性" code={`adb shell getprop dalvik.vm.heapsize\nadb shell getprop dalvik.vm.usejit\nadb shell getprop pm.dexopt.install`} />
              <CodeBlock title="武器 4 · dmesg 与 ftrace" code={`adb shell su -c dmesg | grep -E "binder|lowmemory"\nadb shell su -c \"echo 1 > /sys/kernel/debug/tracing/tracing_on\"`} />
            </div>
          </section>

          <section id="l5-checks" className="scroll-mt-10">
            <SectionHead no="5.10" title="阶段验收清单" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">六项全部点亮才算通关本章：</p>
            <Checklist items={CHECKS} state={checks} toggle={toggle} milestone="M-05" completeMsg="阶段 05 通关。从应用一路钻到了内核——最后一章，把这一切变成你的作品。" />
          </section>

          <section id="l5-faq" className="scroll-mt-10">
            <SectionHead no="5.11" title="常见坑与排障" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">运行时与内核的疑问大多来自「看不见的后台行为」，五个高频场景：</p>
            <FaqList faqs={FAQS} />
          </section>
        </>
      )}
    </LessonShell>
  );
}
