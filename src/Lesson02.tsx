import { useEffect, useState } from "react";
import { STAGES } from "./data";
import type { Check, Faq, LessonSection } from "./lessonKit";
import { Callout, Checklist, FaqList, LessonShell, SectionHead, SpecTable } from "./lessonKit";
import { Chip, CodeBlock, useReducedMotion } from "./lib";

/* ================= data ================= */

const SECTIONS: LessonSection[] = [
  { id: "l2-goals", no: "2.1", title: "学习目标" },
  { id: "l2-timeline", no: "2.2", title: "启动全景：七段接力" },
  { id: "l2-bootloader", no: "2.3", title: "引导加载与 boot.img" },
  { id: "l2-init", no: "2.4", title: "init：用户态第一棒" },
  { id: "l2-zygote", no: "2.5", title: "Zygote 与 system_server" },
  { id: "l2-done", no: "2.6", title: "开机完成的三个信号" },
  { id: "l2-src", no: "2.7", title: "源码索引（点按复制）" },
  { id: "l2-trace", no: "2.8", title: "跟踪启动实战" },
  { id: "l2-checks", no: "2.9", title: "阶段验收清单" },
  { id: "l2-faq", no: "2.10", title: "常见坑与排障" },
];

const OBJECTIVES = [
  ["串得起", "把 Boot ROM → Launcher 的七段接力讲成一条完整的时间线"],
  ["找得到", "看到任何启动日志，都能说出它出自哪个源码文件"],
  ["看得见", "会用 logcat / getprop / dmesg 三种视角观察一次真实开机"],
  ["改得动", "能写一个自定义 init 服务，验证属性触发器真的生效"],
] as const;

type BootStep = { name: string; en: string; who: string; time: string; path: string; points: string[] };

const BOOT_STEPS: BootStep[] = [
  {
    name: "Boot ROM",
    en: "SoC Boot ROM",
    who: "芯片出厂时固化在 ROM 里的代码，无法修改",
    time: "≈ 毫秒级",
    path: "不可见（厂商闭源）",
    points: ["上电后执行的第一行代码", "校验 Bootloader 签名（Secure Boot 起点）", "把 CPU 控制权交给 bootloader"],
  },
  {
    name: "Bootloader",
    en: "ABL / U-Boot",
    who: "引导加载程序，负责硬件初始化与镜像校验",
    time: "≈ 数百毫秒",
    path: "bootable/libbootloader · 厂商实现",
    points: ["解锁状态校验（fastboot oem unlock）", "从 boot 分区加载 kernel + ramdisk", "通过 cmdline 传递 androidboot.* 参数"],
  },
  {
    name: "Linux Kernel",
    en: "kernel/common",
    who: "通用 Linux 内核 + Android 补丁（GKI）",
    time: "≈ 1 秒",
    path: "kernel/common/",
    points: ["解压自身、初始化驱动与子系统", "挂载 ramdisk 为根文件系统", "exec /system/bin/init —— 用户态开始"],
  },
  {
    name: "init",
    en: "PID 1",
    who: "system/core/init，用户态第一个进程",
    time: "≈ 数百毫秒",
    path: "system/core/init/init.cpp",
    points: ["解析 init.rc 及 import 的子配置", "启动属性服务（init.svc.* 全家福）", "按触发器拉起 adbd、servicemanager、zygote"],
  },
  {
    name: "Zygote",
    en: "受精卵",
    who: "由 init 拉起的 app_process --zygote",
    time: "≈ 1 秒",
    path: "frameworks/base/cmds/app_process/",
    points: ["预加载 7000+ 类与系统资源", "fork 出 system_server", "此后所有 App 进程都由它 fork"],
  },
  {
    name: "system_server",
    en: "系统服务宿主",
    who: "Zygote 的直系子进程，承载 100+ 服务",
    time: "≈ 数秒",
    path: "frameworks/base/services/java/com/android/server/SystemServer.java",
    points: ["按引导/核心/其他三批启动服务", "AMS、WMS、PMS 相继注册进 ServiceManager", "发出 boot_progress 系列事件日志"],
  },
  {
    name: "Launcher",
    en: "桌面",
    who: "HOME 应用，开机的终点线",
    time: "终点",
    path: "packages/apps/Launcher3/",
    points: ["AMS 发出 BOOT_COMPLETED 广播", "桌面完成首帧绘制", "开机动画退出，用户可操作"],
  },
];

const RC_ROWS = [
  ["import", "引入其他 .rc 文件，拼装完整启动剧本", "import /init.usb.rc"],
  ["on <触发器>", "条件满足时执行一组命令", "on boot → setprop sys.boot_completed 1"],
  ["service", "声明一个由 init 托管的进程", "service zygote /system/bin/app_process"],
] as const;

const SIGNALS = [
  ["boot_progress_start", "Zygote 进程启动", "logcat -b events"],
  ["boot_progress_ams_ready", "AMS 就绪，服务启动完毕", "logcat -b events"],
  ["dev.bootcomplete=1", "init 视角的开机完成", "getprop dev.bootcomplete"],
  ["ACTION_BOOT_COMPLETED", "应用层可接收的广播", "AMS 发出"],
] as const;

type SrcItem = { path: string; note: string };
const SRC_INDEX: { group: string; items: SrcItem[] }[] = [
  {
    group: "引导层",
    items: [
      { path: "bootable/libbootloader/", note: "ABL 公共逻辑：分区选择与槽位切换" },
      { path: "bootable/recovery/", note: "recovery 与 OTA 包安装" },
      { path: "kernel/common/", note: "GKI 内核源码" },
    ],
  },
  {
    group: "用户态起点",
    items: [
      { path: "system/core/init/init.cpp", note: "init 主入口：解析 → 触发 → 循环" },
      { path: "system/core/rootdir/init.rc", note: "第一份启动剧本，import 从这里展开" },
      { path: "system/core/init/property_service.cpp", note: "属性系统的服务端实现" },
    ],
  },
  {
    group: "Zygote 与框架",
    items: [
      { path: "frameworks/base/cmds/app_process/app_main.cpp", note: "zygote 的 native 入口" },
      { path: "frameworks/base/core/jni/AndroidRuntime.cpp", note: "启动 ART 虚拟机" },
      { path: "frameworks/base/core/java/com/android/internal/os/ZygoteInit.java", note: "预加载与 fork 循环" },
      { path: "frameworks/base/services/java/com/android/server/SystemServer.java", note: "服务启动总指挥" },
    ],
  },
];

const FAQS: Faq[] = [
  {
    q: "系统一直卡在开机动画，怎么下手排查？",
    a: "开机动画只是个占位幕布，真正的信号在日志里：adb shell getprop init.svc.bootanim 看动画服务；再用 logcat -b events | grep boot_progress 定位卡在哪一步——停在 ams_ready 之前多半是某个系统服务起不来，看 main 缓冲区的 FATAL。",
  },
  {
    q: "改了 init.rc 却没生效？",
    a: "init.rc 打包在 ramdisk 里，属于 boot.img 而非 system.img。只 m systemimage 然后刷 system 是看不到改动的——需要 m bootimage 并重新刷 boot 分区（模拟器则整包重启）。",
  },
  {
    q: "Zygote 崩溃循环重启是怎么回事？",
    a: "init 会把崩溃的 zygote 重新拉起，但如果 system_server 连续崩溃，Watchdog 或 Zygote 自身会让整个 runtime 退出，触发「软重启」。先在 logcat 搜 AndroidRuntime FATAL 与 tombstone，定位 system_server 里的异常堆栈。",
  },
  {
    q: "如何测量每一步的真实耗时？",
    a: "三件套：logcat -b events 的 boot_progress_* 自带时间戳；getprop | grep boot 看属性落点；dmesg 看内核段。要时序图就上 bootchart：adb shell touch /data/bootchart/enabled，重启后用 sdk 里的 bootchart 工具渲染成 SVG。",
  },
  {
    q: "selinux denied 刷屏，服务起不来怎么办？",
    a: "新加的服务默认没有安全上下文。dmesg | grep avc 找到被拒的访问，用 audit2allow 生成策略雏形，再手工收紧成最小权限写进对应模块的 .te 文件。永远不要用 permissive 糊弄过去。",
  },
];

const CHECKS: Check[] = [
  { id: "c1", text: "合上屏幕能画出七段接力图，并标出每段的源码目录" },
  { id: "c2", text: "打开 init.rc，解释 on boot 与 on property 触发器的差别" },
  { id: "c3", text: "定位 ZygoteInit.main，说清预加载与 fork 循环" },
  { id: "c4", text: "用 getprop 抓出 dev.bootcomplete 等三个开机信号" },
  { id: "c5", text: "写一个自定义 oneshot 服务，用 logcat 验证它被执行" },
  { id: "c6", text: "能向别人解释：system_server 崩溃为什么会「软重启」" },
];

/* ================= boot timeline ================= */

function BootTimeline() {
  const reduced = useReducedMotion();
  const [cur, setCur] = useState(0);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!playing) return;
    if (cur >= BOOT_STEPS.length - 1) {
      setPlaying(false);
      return;
    }
    const t = window.setTimeout(() => setCur((c) => c + 1), 1500);
    return () => window.clearTimeout(t);
  }, [playing, cur]);

  const play = () => {
    if (reduced) {
      setCur(BOOT_STEPS.length - 1);
      return;
    }
    setCur(0);
    setPlaying(true);
  };

  const s = BOOT_STEPS[cur];

  return (
    <div className="rounded-lg border border-edge bg-pane overflow-hidden">
      <div className="flex items-center justify-between px-5 h-12 border-b border-edge bg-pane2/60">
        <span className="font-mono text-[11.5px] text-dim">
          <span className="text-droid">$</span> boot-trace --simulate
        </span>
        <div className="flex items-center gap-2">
          {playing && (
            <span className="hidden sm:flex items-center gap-1.5 font-mono text-[10.5px] text-amber">
              <span className="live-dot inline-block w-1.5 h-1.5 rounded-full bg-amber" />
              模拟运行中
            </span>
          )}
          <button
            onClick={play}
            className="font-mono text-[11.5px] px-3 py-1.5 rounded border border-droid/40 bg-droid/[0.08] text-droid hover:bg-droid/[0.15] transition-colors duration-200 flex items-center gap-1.5"
          >
            <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor">
              <path d="M7 4.5v15l13-7.5L7 4.5Z" />
            </svg>
            {reduced ? "直接到终点" : cur === BOOT_STEPS.length - 1 && !playing ? "重新模拟" : "模拟开机"}
          </button>
        </div>
      </div>

      <div className="grid lg:grid-cols-[300px_1fr]">
        {/* timeline list */}
        <div className="border-b lg:border-b-0 lg:border-r border-edge p-4">
          <ol className="relative">
            <span className="absolute left-[9px] top-2 bottom-2 w-px bg-edge" aria-hidden />
            {BOOT_STEPS.map((b, i) => {
              const state = i < cur ? "past" : i === cur ? "now" : "future";
              return (
                <li key={b.name}>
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
                      {state === "past" && (
                        <svg width="9" height="9" viewBox="0 0 24 24" fill="none">
                          <path d="M4 12.5 9.5 18 20 6.5" stroke="#0a0e13" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      )}
                      {state === "now" && <span className="w-[7px] h-[7px] rounded-full bg-droid" />}
                    </span>
                    <span className="min-w-0">
                      <span
                        className={`block text-[13px] font-medium leading-tight transition-colors duration-300 ${
                          state === "now" ? "text-droid2" : state === "past" ? "text-ink" : "text-faint"
                        }`}
                      >
                        {b.name}
                      </span>
                      <span className="block font-mono text-[10px] text-faint mt-0.5">{b.time}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </div>

        {/* detail panel */}
        <div key={cur} className="panel-in p-5 sm:p-6 flex flex-col">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="font-mono text-[11px] text-faint">阶段 {cur + 1} / {BOOT_STEPS.length}</span>
            <span className="font-display font-bold text-xl text-ink">{s.name}</span>
            <span className="font-mono text-[11px] tracking-[0.18em] text-faint uppercase">{s.en}</span>
            <span className="ml-auto font-mono text-[10.5px] px-2 py-0.5 rounded border border-amber/30 text-amber">{s.time}</span>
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
            <p className="font-mono text-[10.5px] tracking-[0.22em] text-faint uppercase mb-2">源码位置</p>
            <code className="inline-block font-mono text-[12px] px-3 py-1.5 rounded bg-abyss border border-edge text-cyan/90">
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
                  className="w-full flex flex-wrap sm:flex-nowrap items-center gap-x-4 gap-y-1 px-5 py-3 text-left transition-colors duration-200 hover:bg-pane2/50 group"
                  aria-label={`复制路径 ${it.path}`}
                >
                  <code className={`font-mono text-[12.5px] shrink-0 transition-colors duration-200 sm:w-[46%] ${on ? "text-droid" : "text-cyan/90"}`}>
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

/* ================= lesson 02 ================= */

export function Lesson02({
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
  const stage = STAGES[1];
  return (
    <LessonShell
      stage={stage}
      sections={SECTIONS}
      checkKey="aosp-lesson02-checks"
      checks={CHECKS}
      prev={prev}
      next={next}
      onClose={onClose}
      onNavigate={onNavigate}
      chips={
        <>
          <Chip tone="green">⏱ 约 14 学时</Chip>
          <Chip tone="plain">难度 · 入门 → 进阶</Chip>
          <Chip tone="cyan">前置 · 阶段 01 通关</Chip>
          <Chip tone="amber">产出 · 启动接力图 × 跟踪日志</Chip>
        </>
      }
    >
      {({ checks, toggle }) => (
        <>
          {/* 2.1 goals */}
          <section id="l2-goals" className="scroll-mt-10">
            <SectionHead no="2.1" title="学习目标" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              开机不是一个瞬间，而是一场<span className="text-ink font-medium">七棒接力</span>
              ：每一棒只负责把系统往前推一步，然后把控制权交出去。本章的目标，是把这条交接链刻进肌肉记忆。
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

          {/* 2.2 timeline */}
          <section id="l2-timeline" className="scroll-mt-10">
            <SectionHead no="2.2" title="启动全景：七段接力" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              点「模拟开机」看接力棒一棒棒传递，或直接点击任意阶段细看它的执行者、关键点与源码位置。
            </p>
            <BootTimeline />
          </section>

          {/* 2.3 bootloader */}
          <section id="l2-bootloader" className="scroll-mt-10">
            <SectionHead no="2.3" title="引导加载与 boot.img" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              Bootloader 的核心任务只有一个：把 <span className="font-mono text-[13px] text-cyan">boot.img</span>{" "}
              里的 kernel 与 ramdisk 装进内存并跳过去。理解 boot.img 的构成，就理解了刷机时「刷 boot」到底在刷什么。
            </p>
            <div className="space-y-5">
              <CodeBlock
                title="terminal · 真机 / 模拟器通用操作"
                code={`adb reboot bootloader          # 进入 fastboot 模式\nfastboot devices               # 确认设备连接\nfastboot flashing unlock       # 解锁（真机，会清空数据）\nfastboot boot boot.img         # 临时启动一个 boot 镜像，不落盘\nadb shell uname -a             # 回到系统，确认内核版本`}
                note="fastboot boot 不落盘，重启即恢复——调试内核与 ramdisk 的标准姿势"
              />
              <Callout tone="note" title="A/B 无缝升级">
                现代设备有 A、B 两套分区：系统在 A 跑的时候 OTA 写入 B，成功后下次从 B 启动。
                <span className="font-mono text-[12.5px] text-cyan"> getprop ro.boot.slot_suffix</span> 能看当前槽位，
                bootable/recovery 里有完整的槽位切换逻辑。
              </Callout>
            </div>
          </section>

          {/* 2.4 init */}
          <section id="l2-init" className="scroll-mt-10">
            <SectionHead no="2.4" title="init：用户态第一棒" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              init 做三件事：<span className="text-ink font-medium">解析配置、管理属性、托管进程</span>。它不执行
              Android 逻辑，只按 init.rc 的剧本把一个个进程拉起来——Zygote 只是其中最重要的一个服务。
            </p>
            <SpecTable head={["语句", "作用", "示例"]} rows={RC_ROWS} />
            <div className="mt-5 space-y-5">
              <CodeBlock
                title="自定义 .rc · 一个 oneshot 服务的最小例子"
                code={`# device/<oem>/<board>/hello.rc\nservice hello_demo /system/bin/hello_demo\n    class main\n    user system\n    oneshot\n    disabled\n\non property:sys.demo.trigger=1\n    start hello_demo`}
                note="编译进镜像后：adb shell setprop sys.demo.trigger 1，再到 logcat 里看进程输出"
              />
              <Callout tone="tip" title="属性系统是最轻量的事件总线">
                setprop 一条命令就能跨进程传信号，init 的 on property 触发器让它变成「键值对驱动的状态机」。
                读启动代码时，跟着属性名顺藤摸瓜，比硬读调用链快得多。
              </Callout>
            </div>
          </section>

          {/* 2.5 zygote */}
          <section id="l2-zygote" className="scroll-mt-10">
            <SectionHead no="2.5" title="Zygote 与 system_server" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              fork 是 Android 进程模型的基石：Zygote 先把 ART 虚拟机、7000+ 个类和系统资源全部加载好，再
              <span className="text-ink font-medium">复制自己</span>——子进程出生即带全套装备，冷启动因此以毫秒计。
            </p>
            <div className="grid sm:grid-cols-3 gap-3.5">
              {[
                ["01", "init 拉起 zygote", "app_process 带 --zygote 参数启动，进入 ZygoteInit.main"],
                ["02", "预加载与 fork", "preloadClasses / preloadResources 后，fork 出 system_server"],
                ["03", "服务启动总指挥", "SystemServer 按 引导/核心/其他 三批 addService，注册进 ServiceManager"],
              ].map(([no, t, d]) => (
                <div key={no} className="rounded-lg border border-edge bg-pane p-5 transition-all duration-300 hover:border-amber/40 hover:-translate-y-[2px]">
                  <span className="font-display font-bold text-2xl text-amber/80">{no}</span>
                  <p className="mt-2 font-display font-bold text-[14px] text-ink">{t}</p>
                  <p className="mt-2 text-[12.5px] leading-relaxed text-dim">{d}</p>
                </div>
              ))}
            </div>
            <div className="mt-5">
              <Callout tone="warn" title="为什么 system_server 崩溃会「软重启」？">
                Zygote 会监控 system_server：它一死，Zygote 随之退出；init 发现 zygote 没了，就重启整个
                runtime——屏幕一黑再亮起动画，就是这条链。这也是 Watchdog 超时后你会看到「系统界面反复重启」的原因。
              </Callout>
            </div>
          </section>

          {/* 2.6 done */}
          <section id="l2-done" className="scroll-mt-10">
            <SectionHead no="2.6" title="开机完成的三个信号" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              「开机完成」不是一瞬间，而是三个不同层面的信号先后落下。做启动优化时，它们就是你的三个计时桩：
            </p>
            <div className="rounded-lg border border-edge bg-pane divide-y divide-edge/60 overflow-hidden">
              {SIGNALS.map(([sig, mean, how]) => (
                <div key={sig} className="flex flex-wrap sm:flex-nowrap items-baseline gap-x-4 gap-y-1 px-5 py-3 transition-colors duration-200 hover:bg-pane2/50">
                  <code className="font-mono text-[12.5px] text-amber sm:w-[240px] shrink-0">{sig}</code>
                  <span className="text-[13px] text-ink flex-1">{mean}</span>
                  <span className="font-mono text-[11.5px] text-faint">← {how}</span>
                </div>
              ))}
            </div>
            <div className="mt-5">
              <Callout tone="note" title="开机动画的真相">
                bootanim 在 init 阶段就被拉起，一直循环播放直到 AMS 判断系统可用才被杀。它不是「正在加载」，
                而是一块遮羞布——真正该优化的永远是幕布后面的服务启动耗时。
              </Callout>
            </div>
          </section>

          {/* 2.7 src */}
          <section id="l2-src" className="scroll-mt-10">
            <SectionHead no="2.7" title="源码索引（点按复制）" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              本章涉及的全部源码入口，按启动顺序分三层。点一下即可复制路径，去 Code Search 或本地树里精确制导：
            </p>
            <SrcIndex />
          </section>

          {/* 2.8 trace */}
          <section id="l2-trace" className="scroll-mt-10">
            <SectionHead no="2.8" title="跟踪启动实战" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              纸上得来终觉浅。四种姿势，从四个视角观察同一次开机——建议模拟器与真机各跑一遍：
            </p>
            <div className="space-y-5">
              <CodeBlock
                title="视角 1 · events 日志：启动里程碑"
                code={`adb logcat -b events | grep boot_progress\n# 输出示例：\n# boot_progress_start: 3812\n# boot_progress_preload_start: 4102\n# boot_progress_ams_ready: 7865\n# boot_progress_enable_screen: 9130`}
                note="时间戳单位是毫秒（距 zygote 启动），做启动优化的第一手数据"
              />
              <CodeBlock
                title="视角 2 · 属性快照：init 眼中的世界"
                code={`adb shell getprop | grep -E "boot|zygote"\n# ro.boot.slot_suffix=_a\n# init.svc.zygote=running\n# dev.bootcomplete=1\n# sys.boot_completed=1`}
              />
              <CodeBlock
                title="视角 3 · dmesg：内核段发生了什么"
                code={`adb shell su -c dmesg | less   # userdebug 需要 root\n# 关注：Freeing unused kernel memory → init 接管的那一刻\n# 以及 selinux / binder 的初始化日志`}
              />
              <CodeBlock
                title="视角 4 · bootchart：把开机画成时序图"
                code={`adb shell touch /data/bootchart/enabled\nadb reboot\n# 等待开机完成后：\nadb pull /data/bootchart bootchart.tgz\n# 用 SDK platform-tools 的 bootchart 工具渲染成 SVG`}
                note="每个进程的 CPU / IO 占用一览无余，谁拖慢开机一目了然"
              />
            </div>
          </section>

          {/* 2.9 checks */}
          <section id="l2-checks" className="scroll-mt-10">
            <SectionHead no="2.9" title="阶段验收清单" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              六项全部点亮才算通关本章。进度自动保存在浏览器里，右上角圆环同步计数：
            </p>
            <Checklist
              items={CHECKS}
              state={checks}
              toggle={toggle}
              milestone="M-02"
              completeMsg="阶段 02 通关。启动链路已在掌握——下一章潜入 Framework 核心。"
            />
          </section>

          {/* 2.10 faq */}
          <section id="l2-faq" className="scroll-mt-10">
            <SectionHead no="2.10" title="常见坑与排障" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              启动问题最难排查，因为现象和根因往往隔着好几棒。先读这五个高频场景：
            </p>
            <FaqList faqs={FAQS} />
          </section>
        </>
      )}
    </LessonShell>
  );
}
