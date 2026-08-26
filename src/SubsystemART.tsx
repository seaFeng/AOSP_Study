import { useEffect, useState } from "react";
import type { Stage } from "./data";
import type { Check, Faq, LessonSection } from "./lessonKit";
import { Callout, Checklist, FaqList, LessonShell, SectionHead, SpecTable } from "./lessonKit";
import { Chip, CodeBlock } from "./lib";

const SUB_STAGE: Stage = {
  id: "sub-art", no: "05", title: "ART 运行时", en: "ART Runtime · Deep Dive", hours: "", tone: "cyan",
  goal: "ART 让 Android 应用「越用越快」：解释执行起步、JIT 现场提速、Profile 引导 AOT 预编译。本篇用晋升阶梯、过滤器选择器与 GC 实验室，把执行引擎拆开。",
  modules: [],
};

const SECTIONS: LessonSection[] = [
  { id: "at-position", no: "A-01", title: "全景定位" },
  { id: "at-files", no: "A-02", title: "四种文件格式" },
  { id: "at-ladder", no: "A-03", title: "方法晋升之路" },
  { id: "at-filter", no: "A-04", title: "dex2oat 编译过滤器" },
  { id: "at-boot", no: "A-05", title: "类加载与 boot image" },
  { id: "at-gc", no: "A-06", title: "Concurrent Copying GC" },
  { id: "at-jni", no: "A-07", title: "JNI 桥" },
  { id: "at-src", no: "A-08", title: "源码索引（点按复制）" },
  { id: "at-debug", no: "A-09", title: "调试武器库" },
  { id: "at-checks", no: "A-10", title: "实践清单" },
  { id: "at-faq", no: "A-11", title: "常见坑与排障" },
];

const ART_JOBS = [
  ["执行引擎", "解释器 + JIT + AOT 三级火力，按需切换"],
  ["内存管理", "并发 GC、分代堆、Region 分配器"],
  ["类加载链接", "ClassLinker 把 dex 变成可执行的方法"],
  ["JNI 互操作", "Java 与 native 世界的海关"],
] as const;

const FILE_ROWS = [
  ["classes.dex", "Dalvik 字节码", "应用与库的原始形态，ART 的输入"],
  [".vdex", "校验过的 dex 副本", "跳过重复校验，加速加载"],
  [".oat", "AOT 机器码 + 元数据", "dex2oat 的产物，启动速度的来源"],
  [".art", "预初始化的镜像", "boot image：开机即用的类与对象"],
] as const;

type LadderStep = { level: string; name: string; heat: number; desc: string; hotness: string };
const LADDER: LadderStep[] = [
  { level: "Lv 0", name: "解释执行", heat: 8, desc: "冷代码的默认形态：逐条翻译字节码，启动零等待，执行最慢。解释器同时默默记账。", hotness: "hotness ≈ 0" },
  { level: "Lv 1", name: "JIT 一级编译", heat: 35, desc: "方法被调用约 40 次（阈值可配）触发 JIT：后台线程把它编成本地码，存进进程内代码缓存。", hotness: "hotness > kJitThreshold" },
  { level: "Lv 2", name: "JIT 二级 / OSR", heat: 60, desc: "更热的代码做全量优化编译；正在执行的长循环用 OSR（On-Stack Replacement）原地换引擎。", hotness: "hotness 持续累积" },
  { level: "Lv 3", name: "Profile 采集", heat: 78, desc: "JIT 的每次编译都写入 Profile 文件（cur/ 与 ref/ 合并）——「这个方法真的热」有了磁盘证据。", hotness: "profile.sav 落盘" },
  { level: "Lv 4", name: "AOT 预编译", heat: 100, desc: "空闲时 dex2oat 按 Profile 重编：下一次启动，热方法生来就是机器码。「越用越快」在此闭环。", hotness: "speed-profile" },
];

type Filter = { id: string; name: string; verify: boolean; aot: string; first: string; note: string };
const FILTERS: Filter[] = [
  { id: "verify", name: "verify", verify: true, aot: "不编译", first: "慢（边解释边记）", note: "只做字节码校验。OEM 出厂极低端机型或调试场景的选择。" },
  { id: "extract", name: "extract", verify: false, aot: "不编译", first: "最慢", note: "历史遗留：仅解压 dex。现代设备基本不再使用。" },
  { id: "quicken", name: "quicken", verify: true, aot: "只加速指令", first: "较慢", note: "对部分字节码做轻量改写（quicken），不做真正 AOT。Android 7~8 时代产物。" },
  { id: "speed-profile", name: "speed-profile", verify: true, aot: "按 Profile 编译", first: "首次一般，越用越快", note: "Android 9+ 默认：安装时轻装上阵，空闲时按 Profile 补 AOT。空间与速度的最佳平衡。" },
  { id: "speed", name: "speed", verify: true, aot: "全量编译", first: "最快", note: "安装时编译所有方法。首启体验最好，代价是安装时间与存储占用暴涨。" },
  { id: "everything", name: "everything", verify: true, aot: "全量 + 系统代码", first: "最快", note: "连框架与系统应用一并编译。OTA 大版本后的首次开机就在干这件事。" },
];

const BOOT_IMAGE_POINTS = [
  ["boot.art / boot.oat", "系统核心类（java.lang.* 等）预编译成的镜像，开机即映射进每个进程"],
  ["boot-image-profile.txt", "决定哪些系统方法进镜像的「名单」——ART 团队手工维护"],
  ["ClassLinker", "运行时加载其余类：解析 dex、链接方法、生成 ArtMethod"],
] as const;

const GC_PHASES = [
  ["暂停翻转", "STW 1~3 ms：交换 GC 角色，建立读屏障", "text-rose"],
  ["并发标记", "与应用线程并发：找出所有存活对象", "text-droid"],
  ["并发复制", "存活对象搬进新 Region，旧区待回收", "text-cyan"],
  ["清扫回收", "释放死区，归还分配器", "text-amber"],
] as const;

type Region = { id: number; kind: "empty" | "alloc" | "live" | "copy" };
const INITIAL_REGIONS: Region[] = Array.from({ length: 24 }, (_, i) => ({ id: i, kind: "empty" as const }));

function GCLab() {
  const [regions, setRegions] = useState<Region[]>(INITIAL_REGIONS);
  const [phase, setPhase] = useState<"idle" | "flip" | "mark" | "sweep" | "done">("idle");
  const [garbage, setGarbage] = useState(0);

  const alloc = () => {
    if (phase !== "idle" && phase !== "done") return;
    setPhase("idle");
    setRegions((rs) => {
      const empties = rs.filter((r) => r.kind === "empty");
      const take = new Set(empties.slice(0, 4).map((r) => r.id));
      if (take.size === 0) return rs;
      return rs.map((r) => (take.has(r.id) ? { ...r, kind: "alloc" as const } : r));
    });
  };

  const runGc = () => {
    if (phase !== "idle" && phase !== "done") return;
    setPhase("flip");
    const allocs = regions.filter((r) => r.kind === "alloc");
    const liveIds = new Set(allocs.filter((_, i) => i % 3 !== 2).map((r) => r.id));
    const dead = allocs.length - liveIds.size;
    window.setTimeout(() => setPhase("mark"), 500);
    window.setTimeout(() => {
      setPhase("sweep");
      setRegions((rs) =>
        rs.map((r) => {
          if (r.kind !== "alloc") return r;
          if (liveIds.has(r.id)) return { ...r, kind: "live" as const };
          return { ...r, kind: "copy" as const };
        })
      );
    }, 1300);
    window.setTimeout(() => {
      setPhase("done");
      setGarbage((g) => g + dead);
      setRegions((rs) => rs.map((r) => (r.kind === "live" ? { ...r, kind: "alloc" as const } : { ...r, kind: "empty" as const })));
    }, 2200);
  };

  const KIND_CLS: Record<Region["kind"], string> = {
    empty: "bg-edge/60",
    alloc: "bg-cyan/70",
    live: "bg-droid",
    copy: "bg-rose/60",
  };
  const PHASE_TEXT: Record<typeof phase, string> = {
    idle: "堆区空闲：点「分配对象」填充 Region",
    flip: "暂停翻转（STW 1~3 ms）：建立读屏障…",
    mark: "并发标记：与应用线程并发扫描存活对象…",
    sweep: "清扫：存活对象保留，死区回收…",
    done: "GC 完成：死区已归还分配器",
  };

  return (
    <div className="rounded-lg border border-edge bg-pane overflow-hidden">
      <div className="px-5 py-4 border-b border-edge bg-pane2/50 flex flex-wrap items-center gap-2">
        <button onClick={alloc} className="font-mono text-[11.5px] px-3 py-1.5 rounded border border-cyan/40 bg-cyan/[0.08] text-cyan hover:bg-cyan/[0.15] transition-colors duration-200">new Object() ×10</button>
        <button onClick={runGc} className="font-mono text-[11.5px] px-3 py-1.5 rounded border border-droid/40 bg-droid/[0.08] text-droid hover:bg-droid/[0.15] transition-colors duration-200">System.gc()</button>
        <span className="ml-auto font-mono text-[11px] text-dim">已回收 <span className="text-rose">{garbage}</span> 块</span>
      </div>
      <div className="p-5">
        <div className="grid grid-cols-12 gap-1.5">
          {regions.map((r) => (
            <div key={r.id} className={`aspect-square rounded-[3px] transition-all duration-500 ${KIND_CLS[r.kind]}`} />
          ))}
        </div>
        <p key={phase} className="panel-in mt-4 font-mono text-[11.5px] text-dim">{PHASE_TEXT[phase]}</p>
        <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 font-mono text-[10.5px] text-faint">
          <span><span className="inline-block w-2 h-2 rounded-[2px] bg-cyan/70 mr-1" />新分配</span>
          <span><span className="inline-block w-2 h-2 rounded-[2px] bg-droid mr-1" />存活</span>
          <span><span className="inline-block w-2 h-2 rounded-[2px] bg-rose/60 mr-1" />待回收</span>
          <span><span className="inline-block w-2 h-2 rounded-[2px] bg-edge/60 mr-1" />空闲</span>
        </div>
      </div>
    </div>
  );
}

type SrcItem = { path: string; note: string };
const SRC_INDEX: { group: string; items: SrcItem[] }[] = [
  { group: "运行时核心", items: [
    { path: "art/runtime/", note: "虚拟机主体：线程、解释器、GC" },
    { path: "art/runtime/interpreter/", note: "解释器：冷代码的第一站" },
    { path: "art/runtime/jit/", note: "JIT 编译器与 Profile" },
  ]},
  { group: "JIT 与 Profile", items: [
    { path: "art/runtime/jit/profile_compilation_info.cc", note: "Profile 的序列化格式" },
    { path: "art/compiler/", note: "optimizing compiler：AOT 优化管道" },
    { path: "art/dex2oat/", note: "离线编译器入口" },
  ]},
  { group: "GC", items: [
    { path: "art/runtime/gc/collector/concurrent_copying.cc", note: "CC GC 主体" },
    { path: "art/runtime/gc/space/region_space.cc", note: "Region 分配器" },
  ]},
  { group: "编译器", items: [
    { path: "art/libdexfile/", note: "dex 解析库" },
    { path: "art/tools/", note: "oatdump、d8 等工具" },
  ]},
];

const FAQS: Faq[] = [
  { q: "为什么有些方法永远不被 JIT？", a: "太小（如 getter）会被内联，不值得编译；太大（超过代码大小上限）会被跳过；含不支持指令的也会留在解释层。Profile 里查方法的编译状态最准。" },
  { q: "speed 和 speed-profile 实际差多少？", a: "首启：speed 快 10%~30%（全量预编译的功劳）；长期：二者趋同，因为 Profile 最终覆盖了真实热点。代价：speed 的安装时间 ×3、存储 +30%。OEM 在旗舰机上才敢用 speed。" },
  { q: "Profile 什么时候合并、什么时候用？", a: "应用运行时持续写 cur/ 目录；bg-dexopt 任务（充电 + 空闲）把 cur/ 与 ref/ 合并成新 profile 并触发重编译。想手动干预：cmd package compile -m speed-profile -f <pkg>。" },
  { q: "GC 停顿还是被用户感知到了，怎么办？", a: "CC GC 的 STW 只有翻转一瞬，感知到的卡顿多半是「分配速率太高」导致 GC 频率飙升。查 logcat art 日志里的 GC 原因：alloc 远多于 explicit，就该优化对象分配而不是调 GC 参数。" },
  { q: "ART 能跑 Kotlin / Flutter 吗？", a: "Kotlin 编译成标准 dex，走同一条管线。Flutter 在 release 下用 AOT 直接产机器码绕开解释器，但仍通过 JNI 与 ART 交互（平台通道）。" },
];

const CHECKS: Check[] = [
  { id: "c1", text: "画出方法晋升五级阶梯，标出每级的触发条件" },
  { id: "c2", text: "读出本机 pm.dexopt.install 的值并解释含义" },
  { id: "c3", text: "用 oatdump 区分一个方法是 AOT 还是 JIT 产物" },
  { id: "c4", text: "抓一次 CC GC 日志，读出各阶段耗时" },
  { id: "c5", text: "解释 boot image 为什么能让所有进程共享系统类" },
  { id: "c6", text: "说清 speed-profile 下「越用越快」的完整闭环" },
];

function LadderLab() {
  const [cur, setCur] = useState(0);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (!playing) return;
    if (cur >= LADDER.length - 1) {
      setPlaying(false);
      return;
    }
    const t = window.setTimeout(() => setCur((c) => c + 1), 1700);
    return () => window.clearTimeout(t);
  }, [playing, cur]);
  const play = () => {
    setCur(0);
    setPlaying(true);
  };
  return (
    <div className="rounded-lg border border-edge bg-pane overflow-hidden">
      <div className="flex items-center justify-between px-5 h-12 border-b border-edge bg-pane2/60">
        <span className="font-mono text-[11.5px] text-dim"><span className="text-droid">$</span> art --trace-method-lifecycle</span>
        <button
          onClick={play}
          className="font-mono text-[11.5px] px-3 py-1.5 rounded border border-droid/40 bg-droid/[0.08] text-droid hover:bg-droid/[0.15] transition-colors duration-200 flex items-center gap-1.5"
        >
          <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15l13-7.5L7 4.5Z" /></svg>
          {cur === LADDER.length - 1 && !playing ? "重新播放" : "播放晋升之路"}
        </button>
      </div>
      <div className="p-5">
        <div className="space-y-2">
          {LADDER.map((l, i) => {
            const state = i < cur ? "past" : i === cur ? "now" : "future";
            return (
              <button key={l.level} onClick={() => { setPlaying(false); setCur(i); }} className={`w-full flex items-center gap-4 rounded-lg border px-4 py-3 text-left transition-all duration-300 ${state === "now" ? "border-droid/50 bg-droid/[0.07]" : state === "past" ? "border-edge bg-pane opacity-80" : "border-edge bg-pane opacity-50 hover:opacity-80"}`}>
                <span className={`font-mono text-[11px] w-[44px] shrink-0 ${state === "now" ? "text-droid" : "text-faint"}`}>{l.level}</span>
                <span className="min-w-0 flex-1">
                  <span className={`block text-[13.5px] font-medium ${state === "now" ? "text-ink" : "text-dim"}`}>{l.name}</span>
                  <span className="mt-1.5 block h-[5px] rounded-full bg-edge overflow-hidden">
                    <span className={`block h-full rounded-full transition-all duration-700 ease-out ${i <= cur ? "bg-droid" : "bg-transparent"}`} style={{ width: `${i <= cur ? l.heat : 0}%` }} />
                  </span>
                </span>
                <span className="font-mono text-[10px] text-faint shrink-0 hidden sm:block">{l.hotness}</span>
              </button>
            );
          })}
        </div>
        <div key={cur} className="panel-in mt-4 rounded-lg border border-edge bg-abyss/60 px-5 py-4">
          <p className="font-mono text-[11px] text-droid mb-1.5">{LADDER[cur].level} · {LADDER[cur].name}</p>
          <p className="text-[13px] leading-[1.85] text-dim">{LADDER[cur].desc}</p>
        </div>
      </div>
    </div>
  );
}

function FilterLab() {
  const [sel, setSel] = useState("speed-profile");
  const f = FILTERS.find((x) => x.id === sel)!;
  return (
    <div className="rounded-lg border border-edge bg-pane overflow-hidden">
      <div className="px-5 py-4 border-b border-edge bg-pane2/50 flex flex-wrap items-center gap-2">
        <span className="font-mono text-[10.5px] tracking-[0.2em] text-faint uppercase mr-1">dex2oat -m</span>
        {FILTERS.map((x) => (
          <button key={x.id} onClick={() => setSel(x.id)} className={`font-mono text-[11px] px-2.5 py-1.5 rounded border transition-all duration-200 ${sel === x.id ? "border-amber/50 bg-amber/[0.1] text-amber" : "border-edge text-faint hover:text-dim hover:border-edge2"}`}>{x.name}</button>
        ))}
      </div>
      <div key={sel} className="panel-in p-5 grid sm:grid-cols-3 gap-4">
        <div className="rounded-lg border border-edge bg-abyss/60 p-4">
          <p className="font-mono text-[10.5px] text-faint mb-1">字节码校验</p>
          <p className={`font-display font-bold text-[14px] ${f.verify ? "text-droid" : "text-rose"}`}>{f.verify ? "执行" : "跳过"}</p>
        </div>
        <div className="rounded-lg border border-edge bg-abyss/60 p-4">
          <p className="font-mono text-[10.5px] text-faint mb-1">AOT 编译范围</p>
          <p className="font-display font-bold text-[14px] text-amber">{f.aot}</p>
        </div>
        <div className="rounded-lg border border-edge bg-abyss/60 p-4">
          <p className="font-mono text-[10.5px] text-faint mb-1">首次启动体验</p>
          <p className="font-display font-bold text-[14px] text-cyan">{f.first}</p>
        </div>
        <p className="sm:col-span-3 text-[13px] leading-[1.9] text-dim">{f.note}</p>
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

export function SubsystemART({ onClose }: { onClose: () => void }) {
  return (
    <LessonShell stage={SUB_STAGE} kicker="Subsystem Deep Dive · 05 / 08 ART 运行时" bigLabel="S5" sections={SECTIONS} checkKey="aosp-subsystem-art-checks" checks={CHECKS} onClose={onClose}
      chips={<><Chip tone="cyan">角色 · 代码的执行引擎</Chip><Chip tone="plain">解释 + JIT + AOT</Chip><Chip tone="green">主源 · art/runtime</Chip><Chip tone="amber">联动 · 阶段 05 运行时与内核</Chip></>}
    >
      {({ checks, toggle }) => (
        <>
          <section id="at-position" className="scroll-mt-10">
            <SectionHead no="A-01" title="全景定位" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">Dalvik 时代「边解释边跑」，ART 把编译变成贯穿应用一生的流水线。它承包四件事：</p>
            <div className="grid sm:grid-cols-2 gap-3.5">
              {ART_JOBS.map(([t, d]) => (
                <div key={t} className="group rounded-lg border border-edge bg-pane p-5 transition-all duration-300 hover:border-cyan/40 hover:-translate-y-[2px]">
                  <p className="font-display font-bold text-[14.5px] text-ink">{t}</p>
                  <p className="mt-2.5 text-[12.5px] leading-relaxed text-dim">{d}</p>
                </div>
              ))}
            </div>
          </section>

          <section id="at-files" className="scroll-mt-10">
            <SectionHead no="A-02" title="四种文件格式" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">ART 世界里文件后缀就是生命周期阶段：</p>
            <SpecTable head={["文件", "内容", "角色"]} rows={FILE_ROWS} />
          </section>

          <section id="at-ladder" className="scroll-mt-10">
            <SectionHead no="A-03" title="方法晋升之路" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">一个方法从冷到热要爬五级阶梯。点「播放晋升之路」或逐级点击查看：</p>
            <LadderLab />
          </section>

          <section id="at-filter" className="scroll-mt-10">
            <SectionHead no="A-04" title="dex2oat 编译过滤器" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">-m 参数决定 dex2oat「干多少活」。切换六档过滤器看权衡：</p>
            <FilterLab />
            <div className="mt-5">
              <CodeBlock
                title="terminal · 查看与操纵"
                code={`adb shell getprop | grep dexopt\n# [pm.dexopt.install]: [speed-profile]\n# [pm.dexopt.boot]: [verify]\nadb shell cmd package compile -m speed -f com.example.app`}
              />
            </div>
          </section>

          <section id="at-boot" className="scroll-mt-10">
            <SectionHead no="A-05" title="类加载与 boot image" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">为什么每个进程都「自带」java.lang.String？答案在 boot image：</p>
            <div className="grid sm:grid-cols-3 gap-3.5">
              {BOOT_IMAGE_POINTS.map(([t, d]) => (
                <div key={t} className="rounded-lg border border-edge bg-pane p-5 transition-all duration-300 hover:border-droid/40 hover:-translate-y-[2px]">
                  <p className="font-display font-bold text-[13.5px] text-ink font-mono">{t}</p>
                  <p className="mt-2.5 text-[12px] leading-relaxed text-dim">{d}</p>
                </div>
              ))}
            </div>
          </section>

          <section id="at-gc" className="scroll-mt-10">
            <SectionHead no="A-06" title="Concurrent Copying GC" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">下面是一块可操作的堆：分配对象、触发 GC，看四个相位如何流转：</p>
            <GCLab />
            <div className="mt-5 grid sm:grid-cols-2 gap-3.5">
              {GC_PHASES.map(([t, d, cls]) => (
                <div key={t} className="rounded-lg border border-edge bg-pane p-5 transition-all duration-300 hover:-translate-y-[2px]">
                  <p className={`font-display font-bold text-[14px] ${cls}`}>{t}</p>
                  <p className="mt-2.5 text-[12.5px] leading-relaxed text-dim">{d}</p>
                </div>
              ))}
            </div>
            <div className="mt-5">
              <Callout tone="note" title="为什么停顿只有几毫秒">CC GC 把最重的标记与复制都做成并发，STW 只剩「翻转」一瞬（交换 GC 角色 + 建立读屏障）。代价是读屏障带来的约 3% 吞吐损失——ART 认为这买卖划算。</Callout>
            </div>
          </section>

          <section id="at-jni" className="scroll-mt-10">
            <SectionHead no="A-07" title="JNI 桥" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">Java 与 native 之间的海关：每次跨界都有登记（局部引用）与检查（CheckJNI 可开严格模式）。性能敏感路径尽量批量过桥，避免逐元素往返。</p>
            <CodeBlock
              title="terminal · 打开 JNI 严格检查"
              code={`adb shell setprop debug.checkjni 1\nadb logcat -s AndroidRuntime\n# 局部引用泄漏、错误签名会当场报错`}
            />
          </section>

          <section id="at-src" className="scroll-mt-10">
            <SectionHead no="A-08" title="源码索引（点按复制）" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">art/ 树四组入口：</p>
            <SrcIndex />
          </section>

          <section id="at-debug" className="scroll-mt-10">
            <SectionHead no="A-09" title="调试武器库" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">三件武器：</p>
            <div className="space-y-5">
              <CodeBlock title="武器 1 · oatdump：看 AOT 产物" code={`adb pull /data/app/.../oat/arm64/base.odex\noatdump --oat-file=base.odex --output=base.txt\n# 搜 \"Compiled\"：哪些方法被预编译一目了然`} />
              <CodeBlock title="武器 2 · simpleperf：统一采样" code={`simpleperf record -p <pid> -g --duration 10\nsimpleperf report\n# Java/JIT/AOT/native 一套采样全搞定`} />
              <CodeBlock title="武器 3 · GC 日志" code={`adb logcat -s art\n# ConcurrentCopying 每次 GC 的原因、暂停、回收量`} />
            </div>
          </section>

          <section id="at-checks" className="scroll-mt-10">
            <SectionHead no="A-10" title="实践清单" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">六项全部点亮即视为吃透本子系统：</p>
            <Checklist items={CHECKS} state={checks} toggle={toggle} milestone="AT" completeMsg="ART 运行时深度篇通关。执行引擎的黑箱已打开。" />
          </section>

          <section id="at-faq" className="scroll-mt-10">
            <SectionHead no="A-11" title="常见坑与排障" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">ART 的疑问多来自「看不见的后台编译」，五个高频场景：</p>
            <FaqList faqs={FAQS} />
          </section>
        </>
      )}
    </LessonShell>
  );
}
