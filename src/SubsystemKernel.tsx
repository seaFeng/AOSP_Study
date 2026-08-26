import { useEffect, useState } from "react";
import type { Stage } from "./data";
import type { Check, Faq, LessonSection } from "./lessonKit";
import { Callout, Checklist, FaqList, LessonShell, SectionHead, SpecTable } from "./lessonKit";
import { Chip, CodeBlock, useReducedMotion } from "./lib";

const SUB_STAGE: Stage = {
  id: "sub-kernel", no: "07", title: "Linux 内核", en: "Kernel · Deep Dive", hours: "", tone: "cyan",
  goal: "Android 的一切都跑在 Linux 内核上：调度、内存、Binder 驱动、GKI。本篇用启动序列跟踪器、initcall 浏览器与系统调用步进器，把地基拆给你看。",
  modules: [],
};

const SECTIONS: LessonSection[] = [
  { id: "kn-position", no: "K-01", title: "全景定位" },
  { id: "kn-boot", no: "K-02", title: "内核启动：start_kernel → init" },
  { id: "kn-initcall", no: "K-03", title: "initcall 等级制度" },
  { id: "kn-syscall", no: "K-04", title: "一次系统调用的全程" },
  { id: "kn-sched", no: "K-05", title: "调度：CFS 与 EAS" },
  { id: "kn-drivers", no: "K-06", title: "Android 特有驱动巡礼" },
  { id: "kn-gki", no: "K-07", title: "GKI 与 vendor 模块" },
  { id: "kn-src", no: "K-08", title: "源码索引（点按复制）" },
  { id: "kn-debug", no: "K-09", title: "调试武器库" },
  { id: "kn-checks", no: "K-10", title: "实践清单" },
  { id: "kn-faq", no: "K-11", title: "常见坑与排障" },
];

const KERNEL_JOBS = [
  ["进程与调度", "谁先跑、跑在哪颗核上：CFS + EAS 的分工"],
  ["内存管理", "伙伴系统、slab、zram 压缩与 lmkd 协同"],
  ["IPC 地基", "binder / binderfs：Android 通信的物理层"],
  ["驱动与硬件", "display、camera、sensor 驱动与 HAL 的接口"],
] as const;

type BootStep = { name: string; phase: string; desc: string; code: string };
const KBOOT: BootStep[] = [
  { name: "_start（汇编入口）", phase: "架构初始化", desc: "bootloader 交棒的第一条指令：设置栈、关 MMU 依赖、跳到 C 世界。", code: "arch/arm64/kernel/head.S" },
  { name: "start_kernel()", phase: "核心子系统", desc: "内核的 main：初始化调度器、内存、中断、时间——按固定顺序点亮所有子系统。", code: "init/main.c" },
  { name: "setup_arch + mm_init", phase: "核心子系统", desc: "解析设备树、建立页表、接管物理内存——此后 kmalloc 才可用。", code: "arch/arm64/kernel/setup.c" },
  { name: "do_initcalls()", phase: "驱动注册", desc: "按等级执行所有驱动初始化函数（见 initcall 等级制度）——绝大多数驱动在这一步「点名」。", code: "init/main.c" },
  { name: "rest_init() 分线程", phase: "交棒用户态", desc: "PID 1 留给 kernel_init 线程，PID 2 是 kthreadd——此后内核世界一分为二。", code: "init/main.c" },
  { name: "run_init_process", phase: "交棒用户态", desc: "按 init=/ 参数依次尝试 exec：/system/bin/init 成功即用户态开始，内核退居幕后。", code: "init/main.c" },
];

type InitLevel = { id: string; name: string; when: string; members: string; grep: string };
const INITCALLS: InitLevel[] = [
  { id: "pure", name: "pure_initcall (0)", when: "最早：无依赖的基础设施", members: "参数早期处理、锁校验", grep: "pure_initcall(" },
  { id: "core", name: "core_initcall (1)", when: "核心子系统", members: "kobject、驱动核心、类注册", grep: "core_initcall(" },
  { id: "postcore", name: "postcore_initcall (2)", when: "核心之后", members: "总线探测准备、电源管理基础", grep: "postcore_initcall(" },
  { id: "arch", name: "arch_initcall (3)", when: "架构相关", members: "平台设备注册、时钟树", grep: "arch_initcall(" },
  { id: "subsys", name: "subsys_initcall (4)", when: "子系统", members: "网络协议栈、输入子系统", grep: "subsys_initcall(" },
  { id: "fs", name: "fs_initcall (5)", when: "文件系统", members: "ext4/f2fs 注册、procfs", grep: "fs_initcall(" },
  { id: "device", name: "device_initcall (6)", when: "设备（module_init 的真身）", members: "绝大多数驱动：platform_driver 注册", grep: "module_init → device_initcall" },
  { id: "late", name: "late_initcall (7)", when: "最晚", members: "依赖多方的收尾初始化", grep: "late_initcall(" },
];

type ScStep = { name: string; zone: "user" | "entry" | "kernel" | "exit"; desc: string };
const SC_STEPS: ScStep[] = [
  { name: "ioctl(fd, BINDER_WRITE_READ, &bwr)", zone: "user", desc: "bionic 的 ioctl 包装函数：参数装进寄存器，发起 svc 指令。" },
  { name: "el0_sync 异常入口", zone: "entry", desc: "CPU 从 EL0 陷入 EL1：保存现场、识别是系统调用而非中断。" },
  { name: "sys_call_table 查表", zone: "kernel", desc: "按系统调用号跳到 sys_ioctl 实现——号码表是 ABI 的一部分，永不重排。" },
  { name: "binder_ioctl()", zone: "kernel", desc: "驱动主体：解析命令、路由事务、唤醒目标线程（见 Binder 深度篇）。" },
  { name: "返回路径 eret", zone: "exit", desc: "恢复现场、把返回值放进 x0，eret 回 EL0——一次往返通常几微秒。" },
];
const ZONE_META: Record<ScStep["zone"], { label: string; cls: string }> = {
  user: { label: "用户态", cls: "text-cyan border-cyan/40 bg-cyan/[0.08]" },
  entry: { label: "异常入口", cls: "text-amber border-amber/40 bg-amber/[0.08]" },
  kernel: { label: "内核态", cls: "text-droid border-droid/40 bg-droid/[0.08]" },
  exit: { label: "返回", cls: "text-rose border-rose/40 bg-rose/[0.08]" },
};

const SCHED_ROWS = [
  ["CFS", "完全公平调度器：按虚拟运行时间分配 CPU", "桌面级公平的底座"],
  ["EAS", "能耗感知调度：大小核异构下的最优放置", "手机省电的关键补丁"],
  ["sched group", "top-app / foreground / background / system 四档", "Android 把 oom_adj 映射进调度权重"],
  ["uclamp", "按组限制 CPU 利用率上下限", "后台应用被「限流」的实现"],
] as const;

const ANDROID_DRIVERS = [
  ["binder", "IPC 的物理层：事务路由与一次拷贝", "drivers/android/binder.c"],
  ["binderfs", "动态挂载 binder 设备，容器友好", "drivers/android/binderfs.c"],
  ["memfd", "ashmem 接班人：匿名共享内存文件", "mm/memfd.c"],
  ["dma-heap", "ion 接班人：统一 DMA 缓冲分配", "drivers/dma-buf/"],
  ["PSI", "压力失速信息：lmkd 的决策依据", "kernel/sched/psi.c"],
  ["ashmem→", "已退役：被 memfd + F_SEAL 取代", "staging/android（历史）"],
] as const;

const GKI_POINTS = [
  ["一个内核，所有设备", "GKI 二进制由 Google 统一构建发布，厂商不再各自维护内核分支"],
  ["vendor 模块", "厂商差异收进可加载内核模块（.ko），随 vendor_boot 分发"],
  ["KMI 守门", "Kernel Module Interface 冻结：模块依赖的符号不允许破坏性变更"],
  ["ABI 监控", "每次内核更新自动比对符号表，破坏 KMI 的提交无法合入"],
] as const;

type SrcItem = { path: string; note: string };
const SRC_INDEX: { group: string; items: SrcItem[] }[] = [
  { group: "通用入口", items: [
    { path: "kernel/common/", note: "GKI 内核源码树（android-mainline / android14-6.1 等分支）" },
    { path: "kernel/common/init/main.c", note: "start_kernel：内核的 main" },
    { path: "kernel/common/kernel/sched/", note: "CFS / EAS / PSI" },
  ]},
  { group: "Android 特有", items: [
    { path: "kernel/common/drivers/android/", note: "binder / binderfs" },
    { path: "kernel/common/mm/memfd.c", note: "共享内存文件" },
    { path: "kernel/common/drivers/dma-buf/", note: "dma-heap 分配器" },
  ]},
  { group: "GKI 与构建", items: [
    { path: "kernel/build.config.gki", note: "GKI 构建配置" },
    { path: "kernel/abi/", note: "KMI 符号表（abi_gki_aarch64.stg）" },
  ]},
];

const FAQS: Faq[] = [
  { q: "android-mainline、android14-6.1 这些分支怎么选？", a: "学习读 android-mainline（最新主线）；对照设备选对应 LTS 分支（如 android14-6.1 = Android 14 的 6.1 内核）。厂商内核 = GKI 分支 + vendor 补丁，差异用 git diff 看。" },
  { q: "内核崩溃（panic）日志去哪找？", a: "能连 adb 时：adb shell dmesg | tail；起不来时看 pstore：重启后 /sys/fs/pstore/console-ramoops 保留上次日志。部分设备还有 last_kmsg / ramdump。" },
  { q: "怎么知道 binder 是内置还是模块？", a: "zcat /proc/config.gz | grep ANDROID_BINDER：y 是内置，m 是模块；lsmod | grep binder 看是否已加载。GKI 设备上 binder 通常内置，binderfs 可选。" },
  { q: "驱动里阻塞为什么会导致 ANR？", a: "应用线程发起 ioctl 后在内核里睡眠等待；如果驱动迟迟不返回，Binder 超时（前台 5s 输入 / 10s 服务）触发 ANR。驱动里不能持有用户态可控的慢锁。" },
  { q: "GKI 设备能自己加驱动吗？", a: "能，但只能以 vendor 模块形式，且只能用 KMI 白名单内的符号。需要新内核能力时要么等上游、要么走 staging——这正是 GKI「一次适配，长期受益」的代价与纪律。" },
];

const CHECKS: Check[] = [
  { id: "c1", text: "默写 start_kernel 到 exec init 的六步序列" },
  { id: "c2", text: "解释 module_init 与 device_initcall 的关系" },
  { id: "c3", text: "用 ftrace 跟踪一次 ioctl 的函数路径" },
  { id: "c4", text: "读出本机 sched group 的权重配置" },
  { id: "c5", text: "确认 binder 在本机的编译形态（y / m）" },
  { id: "c6", text: "解释 KMI 冻结对厂商模块的约束" },
];

function KBootPlayer() {
  const reduced = useReducedMotion();
  const [cur, setCur] = useState(0);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (!playing) return;
    if (cur >= KBOOT.length - 1) { setPlaying(false); return; }
    const t = window.setTimeout(() => setCur((c) => c + 1), 1700);
    return () => window.clearTimeout(t);
  }, [playing, cur]);
  const play = () => {
    if (reduced) { setCur(KBOOT.length - 1); return; }
    setCur(0);
    setPlaying(true);
  };
  const s = KBOOT[cur];
  return (
    <div className="rounded-lg border border-edge bg-pane overflow-hidden">
      <div className="flex items-center justify-between px-5 h-12 border-b border-edge bg-pane2/60">
        <span className="font-mono text-[11.5px] text-dim"><span className="text-droid">$</span> kernel --boot-sequence</span>
        <div className="flex items-center gap-2">
          {playing && <span className="hidden sm:flex items-center gap-1.5 font-mono text-[10.5px] text-amber"><span className="live-dot inline-block w-1.5 h-1.5 rounded-full bg-amber" />引导中</span>}
          <button onClick={play} className="font-mono text-[11.5px] px-3 py-1.5 rounded border border-droid/40 bg-droid/[0.08] text-droid hover:bg-droid/[0.15] transition-colors duration-200 flex items-center gap-1.5">
            <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15l13-7.5L7 4.5Z" /></svg>
            {reduced ? "直接到终点" : cur === KBOOT.length - 1 && !playing ? "重新引导" : "播放内核启动"}
          </button>
        </div>
      </div>
      <div className="grid lg:grid-cols-[310px_1fr]">
        <div className="border-b lg:border-b-0 lg:border-r border-edge p-4">
          <ol className="relative">
            <span className="absolute left-[9px] top-2 bottom-2 w-px bg-edge" aria-hidden />
            {KBOOT.map((j, i) => {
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
                    <span className="min-w-0">
                      <span className={`block font-mono text-[11.5px] leading-tight transition-colors duration-300 ${state === "now" ? "text-droid2" : state === "past" ? "text-ink" : "text-faint"}`}>{j.name}</span>
                      <span className="block font-mono text-[9.5px] text-faint mt-0.5">{j.phase}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </div>
        <div key={cur} className="panel-in p-5 sm:p-6 flex flex-col">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="font-mono text-[11px] text-faint">步骤 {cur + 1} / {KBOOT.length}</span>
            <span className="font-display font-bold text-xl text-ink">{s.name}</span>
            <span className="ml-auto font-mono text-[10.5px] px-2 py-0.5 rounded border border-amber/30 text-amber">{s.phase}</span>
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

function InitcallBrowser() {
  const [sel, setSel] = useState("device");
  const l = INITCALLS.find((x) => x.id === sel)!;
  return (
    <div className="rounded-lg border border-edge bg-pane overflow-hidden">
      <div className="p-5">
        <div className="grid sm:grid-cols-2 gap-2">
          {INITCALLS.map((x) => (
            <button key={x.id} onClick={() => setSel(x.id)} className={`text-left font-mono text-[11.5px] px-3.5 py-2.5 rounded-lg border transition-all duration-200 ${sel === x.id ? "border-droid/50 bg-droid/[0.1] text-droid" : "border-edge text-dim hover:border-edge2 hover:text-ink"}`}>
              {x.name}
            </button>
          ))}
        </div>
        <div key={sel} className="panel-in mt-4 rounded-lg border border-edge bg-abyss/60 px-5 py-4">
          <p className="font-mono text-[11px] text-amber mb-2">{l.when}</p>
          <p className="text-[13px] leading-[1.85] text-dim">{l.members}</p>
          <p className="mt-3 font-mono text-[11px] text-faint">
            查找命令：<code className="text-cyan/90">rg "{l.grep}" kernel/common/ --type c</code>
          </p>
        </div>
      </div>
    </div>
  );
}

function SyscallLab() {
  const [cur, setCur] = useState(0);
  const s = SC_STEPS[cur];
  const z = ZONE_META[s.zone];
  return (
    <div className="rounded-lg border border-edge bg-pane overflow-hidden">
      <div className="p-5">
        <div className="flex flex-wrap items-center gap-2">
          {SC_STEPS.map((x, i) => (
            <span key={x.name} className="flex items-center gap-2">
              <button onClick={() => setCur(i)} className={`font-mono text-[11px] px-3 py-1.5 rounded-lg border transition-all duration-300 ${i === cur ? "border-droid/50 bg-droid/[0.1] text-droid" : i < cur ? "border-edge text-dim" : "border-edge text-faint hover:text-dim"}`}>
                {i + 1}
              </button>
              {i < SC_STEPS.length - 1 && <svg width="16" height="10" viewBox="0 0 22 12" fill="none" className={`transition-colors duration-300 ${i < cur ? "text-droid/70" : "text-edge2"}`}><path d="M1 6h18m-5-5 5 5-5 5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>}
            </span>
          ))}
        </div>
        <div key={cur} className="panel-in mt-4 rounded-lg border border-edge bg-abyss/60 px-5 py-4">
          <div className="flex flex-wrap items-center gap-3 mb-2">
            <code className="font-mono text-[12.5px] text-ink">{SC_STEPS[cur].name}</code>
            <span className={`font-mono text-[10px] px-2 py-0.5 rounded border ${z.cls}`}>{z.label}</span>
          </div>
          <p className="text-[13px] leading-[1.85] text-dim">{s.desc}</p>
        </div>
        <p className="mt-3 font-mono text-[11px] text-faint">一次 ioctl 往返通常几微秒——Binder 的开销大头不在陷入，而在事务路由。</p>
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

export function SubsystemKernel({ onClose }: { onClose: () => void }) {
  return (
    <LessonShell stage={SUB_STAGE} kicker="Subsystem Deep Dive · 07 / 08 Linux 内核" bigLabel="S7" sections={SECTIONS} checkKey="aosp-subsystem-kernel-checks" checks={CHECKS} onClose={onClose}
      chips={<><Chip tone="cyan">角色 · 一切的地基</Chip><Chip tone="plain">GKI · LTS 分支</Chip><Chip tone="green">主源 · kernel/common</Chip><Chip tone="amber">联动 · 阶段 05 运行时与内核</Chip></>}
    >
      {({ checks, toggle }) => (
        <>
          <section id="kn-position" className="scroll-mt-10">
            <SectionHead no="K-01" title="全景定位" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">Android 内核 = Linux 主线 + 一组 Android 补丁（正逐步并入主线）。它对上回答四个问题：</p>
            <div className="grid sm:grid-cols-2 gap-3.5">
              {KERNEL_JOBS.map(([t, d]) => (
                <div key={t} className="group rounded-lg border border-edge bg-pane p-5 transition-all duration-300 hover:border-cyan/40 hover:-translate-y-[2px]">
                  <p className="font-display font-bold text-[14.5px] text-ink">{t}</p>
                  <p className="mt-2.5 text-[12.5px] leading-relaxed text-dim">{d}</p>
                </div>
              ))}
            </div>
          </section>

          <section id="kn-boot" className="scroll-mt-10">
            <SectionHead no="K-02" title="内核启动：start_kernel → init" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">阶段 02 的启动链从内核中段开始；这里补上「上半段」——bootloader 交棒后内核自己的六步：</p>
            <KBootPlayer />
          </section>

          <section id="kn-initcall" className="scroll-mt-10">
            <SectionHead no="K-03" title="initcall 等级制度" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">所有驱动初始化函数按 0~7 级排队执行。你熟悉的 module_init 其实是第 6 级的别名——点等级查看：</p>
            <InitcallBrowser />
          </section>

          <section id="kn-syscall" className="scroll-mt-10">
            <SectionHead no="K-04" title="一次系统调用的全程" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">以 Binder 的 ioctl 为例，看一次陷入内核的五站旅程：</p>
            <SyscallLab />
          </section>

          <section id="kn-sched" className="scroll-mt-10">
            <SectionHead no="K-05" title="调度：CFS 与 EAS" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">手机调度要同时回答「公平」与「省电」——Android 在上层用 sched group 表达优先级：</p>
            <SpecTable head={["机制", "职责", "备注"]} rows={SCHED_ROWS} />
            <div className="mt-5">
              <CodeBlock title="terminal · 看调度分组" code={`adb shell cat /dev/cpuctl/top-app/cpu.shares\ncat /proc/<pid>/sched            # 某个进程的调度统计`} />
            </div>
          </section>

          <section id="kn-drivers" className="scroll-mt-10">
            <SectionHead no="K-06" title="Android 特有驱动巡礼" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">这些「私货」大多已并入主线——读内核时认准它们：</p>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {ANDROID_DRIVERS.map(([t, d, p]) => (
                <div key={t} className="rounded-lg border border-edge bg-pane p-5 transition-all duration-300 hover:border-droid/40 hover:-translate-y-[2px]">
                  <p className="font-display font-bold text-[14px] text-ink font-mono">{t}</p>
                  <p className="mt-2 text-[12px] leading-relaxed text-dim">{d}</p>
                  <code className="mt-2.5 block font-mono text-[10.5px] text-faint break-all">{p}</code>
                </div>
              ))}
            </div>
          </section>

          <section id="kn-gki" className="scroll-mt-10">
            <SectionHead no="K-07" title="GKI 与 vendor 模块" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">GKI 把内核从「厂商分支地狱」里救出来，四个支柱：</p>
            <div className="grid sm:grid-cols-2 gap-3.5">
              {GKI_POINTS.map(([t, d]) => (
                <div key={t} className="rounded-lg border border-edge bg-pane p-5 transition-all duration-300 hover:border-amber/40 hover:-translate-y-[2px]">
                  <p className="font-display font-bold text-[14.5px] text-ink">{t}</p>
                  <p className="mt-2.5 text-[12.5px] leading-relaxed text-dim">{d}</p>
                </div>
              ))}
            </div>
            <div className="mt-5">
              <Callout tone="warn" title="KMI 是硬约束">vendor 模块只能依赖 KMI 白名单符号。你的驱动需要的函数不在名单里？要么等上游、要么重构——没有「先改了再说」的选项。</Callout>
            </div>
          </section>

          <section id="kn-src" className="scroll-mt-10">
            <SectionHead no="K-08" title="源码索引（点按复制）" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">kernel/ 树三组入口：</p>
            <SrcIndex />
          </section>

          <section id="kn-debug" className="scroll-mt-10">
            <SectionHead no="K-09" title="调试武器库" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">三件武器：</p>
            <div className="space-y-5">
              <CodeBlock title="武器 1 · dmesg 与 pstore" code={`adb shell su -c dmesg | tail -100\nadb shell cat /sys/fs/pstore/console-ramoops   # 上次崩溃的遗言`} />
              <CodeBlock title="武器 2 · ftrace 函数追踪" code={`echo function_graph > /sys/kernel/debug/tracing/current_tracer\necho binder_ioctl > /sys/kernel/debug/tracing/set_ftrace_filter\ncat /sys/kernel/debug/tracing/trace`} />
              <CodeBlock title="武器 3 · 配置自查" code={`adb shell zcat /proc/config.gz | grep -E "BINDER|PSI"\nadb shell uname -a`} />
            </div>
          </section>

          <section id="kn-checks" className="scroll-mt-10">
            <SectionHead no="K-10" title="实践清单" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">六项全部点亮即视为吃透本子系统：</p>
            <Checklist items={CHECKS} state={checks} toggle={toggle} milestone="KN" completeMsg="Linux 内核深度篇通关。从应用一路钻到了调度器与驱动。" />
          </section>

          <section id="kn-faq" className="scroll-mt-10">
            <SectionHead no="K-11" title="常见坑与排障" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">内核层的问题难在「现场易失」，五个高频场景：</p>
            <FaqList faqs={FAQS} />
          </section>
        </>
      )}
    </LessonShell>
  );
}
