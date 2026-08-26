import { useEffect, useState } from "react";
import type { Stage } from "./data";
import type { Check, Faq, LessonSection } from "./lessonKit";
import { Callout, Checklist, FaqList, LessonShell, SectionHead, SpecTable } from "./lessonKit";
import { Chip, CodeBlock, useReducedMotion } from "./lib";

const SUB_STAGE: Stage = {
  id: "sub-soong", no: "08", title: "构建系统", en: "Soong Build · Deep Dive", hours: "", tone: "amber",
  goal: "一句 m 命令背后：Blueprint 解析、Soong 降级、Kati 翻译、ninja 并行。本篇用管线跟踪器、bp 解码器与 lunch 组装器，把 AOSP 的「造物引擎」拆开。",
  modules: [],
};

const SECTIONS: LessonSection[] = [
  { id: "sg-position", no: "C-01", title: "全景定位" },
  { id: "sg-pipeline", no: "C-02", title: "构建管线六站" },
  { id: "sg-bp", no: "C-03", title: "Android.bp 语法解码" },
  { id: "sg-lunch", no: "C-04", title: "lunch 目标组装器" },
  { id: "sg-modules", no: "C-05", title: "模块类型全家福" },
  { id: "sg-ninja", no: "C-06", title: "ninja 与增量魔法" },
  { id: "sg-make", no: "C-07", title: "Blueprint 与 Make 之争" },
  { id: "sg-src", no: "C-08", title: "源码索引（点按复制）" },
  { id: "sg-debug", no: "C-09", title: "调试武器库" },
  { id: "sg-checks", no: "C-10", title: "实践清单" },
  { id: "sg-faq", no: "C-11", title: "常见坑与排障" },
];

const BUILD_ROLES = [
  ["Blueprint", "Android.bp 的解析器：把声明式模块描述变成内部图", "build/blueprint/"],
  ["Soong", "Android 的构建大脑：模块规则、变体切分、全局属性", "build/soong/"],
  ["Kati", "遗留 Make 的翻译官：把 .mk 翻译成 ninja 片段", "build/make（kati）"],
  ["ninja", "最终的执行者：只关心依赖图与并行，快如闪电", "外部工具"],
] as const;

type BStep = { name: string; badge: string; badgeCls: string; desc: string; code: string };
const BPIPE: BStep[] = [
  { name: "soong_ui 引导", badge: "入口", badgeCls: "text-droid border-droid/40 bg-droid/[0.08]", desc: "m 命令的真正入口：检查环境、决定走 Soong 还是 Make、拉起主构建进程。", code: "build/soong/ui/" },
  { name: "Blueprint 解析", badge: "解析", badgeCls: "text-cyan border-cyan/40 bg-cyan/[0.08]", desc: "遍历整棵树收集 Android.bp，解析成语法树——此时还没决定怎么编，只知道「有什么」。", code: "build/blueprint/" },
  { name: "Soong 降级", badge: "翻译", badgeCls: "text-amber border-amber/40 bg-amber/[0.08]", desc: "把模块描述变成 ninja 规则：变体切分（架构/分区/链接方式）、默认值展开、依赖推导。", code: "build/soong/android/ · cc/ · java/" },
  { name: "Kati 翻译", badge: "兼容", badgeCls: "text-rose border-rose/40 bg-rose/[0.08]", desc: "遗留 Android.mk 由 Kati 翻译成 ninja 片段，与 Soong 产物合并成一张总图。", code: "build/make/core/ · Kati" },
  { name: "ninja 并行", badge: "执行", badgeCls: "text-droid border-droid/40 bg-droid/[0.08]", desc: "按 -j 并行度执行：内容哈希判定脏文件，只重编必要部分——增量构建的速度之源。", code: "out/combined-<target>.ninja" },
  { name: "打包镜像", badge: "产物", badgeCls: "text-cyan border-cyan/40 bg-cyan/[0.08]", desc: "system/vendor/boot 等分区镜像由 make 侧的打包脚本生成，签名后落盘 out/target/product/。", code: "build/make/tools/releasetools/" },
];

type BpToken = { id: string; cls: string; title: string; desc: string };
const BP_TOKENS: BpToken[] = [
  { id: "type", cls: "text-amber", title: "模块类型", desc: "cc_library_shared 是 Soong 内建类型：编出 .so 共享库。类型决定可用属性集——写错属性编译期即报错。" },
  { id: "name", cls: "text-droid", title: "全局唯一名", desc: "整棵树内不允许重名：其他模块用这个名字声明依赖，m <name> 也靠它定位。" },
  { id: "srcs", cls: "text-cyan", title: "源文件", desc: "支持 glob（如 \"src/**/*.cpp\"）。头文件走 local_include_dirs / export_include_dirs 另外声明。" },
  { id: "libs", cls: "text-cyan", title: "shared_libs 依赖", desc: "按名字链接其他 cc 模块——跨目录依赖不用写路径，Soong 自己解析，这是它胜过 Make 的地方。" },
  { id: "vendor", cls: "text-rose", title: "vendor: true", desc: "分区开关：true 则产物进 vendor 分区、链接 VNDK 库。Treble 边界在构建层的具体落地。" },
  { id: "defaults", cls: "text-amber", title: "defaults 模板", desc: "把公共属性抽成 cc_defaults 模块复用：大型项目用它统一编译选项，避免上百份重复。" },
];
const BP_LINES: { code: string; tok: string }[] = [
  { code: "cc_library_shared {", tok: "type" },
  { code: '    name: "libdemo",', tok: "name" },
  { code: '    srcs: ["demo.cpp"],', tok: "srcs" },
  { code: '    shared_libs: ["liblog", "libcutils"],', tok: "libs" },
  { code: "    vendor: true,", tok: "vendor" },
  { code: '    defaults: ["vendor_defaults"],', tok: "defaults" },
  { code: "}", tok: "type" },
];

const MODULE_ROWS = [
  ["cc_binary / cc_library", "C/C++ 可执行文件与库", "native 世界的主力"],
  ["java_library / android_app", "Java 库与 APK", "framework 与系统应用"],
  ["android_test", "测试 APK（CTS/单元）", "atest 的后端"],
  ["prebuilt_etc", "配置文件进 /etc", "rc 脚本、xml 常用它"],
  ["filegroup", "文件集合的命名引用", "srcs 复用的胶水"],
  ["genrule", "自定义生成步骤", "代码生成的逃生舱"],
] as const;

const LUNCH_PRODUCTS = [
  { id: "aosp_arm64", name: "aosp_arm64", desc: "arm64 通用目标：模拟器与开发板的学习首选" },
  { id: "aosp_cf_arm64_phone", name: "cuttlefish", desc: "云端虚拟设备：CI 与厂商 bring-up 的标准靶机" },
  { id: "aosp_car_arm64", name: "aosp_car_arm64", desc: "车机目标：CarService 与多屏显示" },
] as const;
const LUNCH_VARIANTS = [
  { id: "user", name: "user", flags: ["debuggable=0", "ro.secure=1"], out: "锁定形态：出厂状态，adb 受限", note: "性能测试用它——无调试开销" },
  { id: "userdebug", name: "userdebug", flags: ["debuggable=1", "ro.secure=1（adb root 可开）"], out: "≈ user + 可调试：学习首选", note: "日常开发默认它" },
  { id: "eng", name: "eng", flags: ["debuggable=1", "附加调试工具与日志"], out: "开发版：镜像更大，含 profman 等", note: "板级 bring-up 用" },
] as const;

type SrcItem = { path: string; note: string };
const SRC_INDEX: { group: string; items: SrcItem[] }[] = [
  { group: "构建本体", items: [
    { path: "build/soong/", note: "Soong：模块类型与规则生成" },
    { path: "build/blueprint/", note: "Blueprint：Android.bp 解析器" },
    { path: "build/soong/ui/", note: "soong_ui：m 命令的入口" },
    { path: "build/envsetup.sh", note: "lunch / m / croot 等 shell 函数" },
  ]},
  { group: "产品与目标", items: [
    { path: "build/make/target/product/", note: "产品定义：aosp_base.mk 等" },
    { path: "build/make/core/", note: "Make 侧核心逻辑（Kati 翻译对象）" },
    { path: "device/generic/goldfish/", note: "模拟器设备定义" },
  ]},
  { group: "打包工具", items: [
    { path: "build/make/tools/releasetools/", note: "镜像打包与 OTA 生成" },
    { path: "build/make/tools/", note: "signapk、imgdiff 等工具" },
  ]},
];

const FAQS: Faq[] = [
  { q: "Android.bp 和 Android.mk 能共存吗？谁优先？", a: "能共存：Kati 把 mk 翻译成 ninja 与 Soong 产物合并。同名模块会冲突报错。新代码一律写 bp；mk 的最后阵地是 device/ 产品配置（PRODUCT_PACKAGES 那套语法 bp 还不支持）。" },
  { q: "为什么第二次构建快那么多？", a: "ninja 按「内容哈希 + 时间戳」判定脏文件：没变的模块直接跳过。首次全量 1~3 小时，改一行代码的增量通常几分钟。ccache 再叠一层编译器缓存，切分支时救命。" },
  { q: "lunch 的目标列表从哪来？", a: "build/make/target/product/ 与各 device/ 目录的产品定义；lunch 执行 envsetup.sh 里的函数，把「产品 × 变体」注入 TARGET_PRODUCT / TARGET_BUILD_VARIANT 等环境变量。" },
  { q: "build.ninja 几千万行，怎么看？", a: "不要通读。ninja -t targets 列全部目标；ninja -t query <target> 查单个目标的依赖链；定位「为什么重编」时用 ninja -t commands <target> 看完整命令行。" },
  { q: "加了模块但 m 找不到它？", a: "三步自查：模块所在目录是否被上层 Android.bp 的 subdirs / filegroup 纳入；名字拼写；是否被 Soong 的可见性规则（visibility）挡住。报错信息里通常直接给出原因。" },
];

const CHECKS: Check[] = [
  { id: "c1", text: "画出 m 命令的六站管线，标出每站的产物" },
  { id: "c2", text: "手写一个 cc_binary 模块并 m 成功" },
  { id: "c3", text: "解释 lunch 注入的三个关键环境变量" },
  { id: "c4", text: "用 ninja -t query 追一个模块的依赖链" },
  { id: "c5", text: "说清 vendor: true 在构建层的三重含义" },
  { id: "c6", text: "解释增量构建「快」的底层原理" },
];

function BPipeline() {
  const reduced = useReducedMotion();
  const [cur, setCur] = useState(0);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (!playing) return;
    if (cur >= BPIPE.length - 1) { setPlaying(false); return; }
    const t = window.setTimeout(() => setCur((c) => c + 1), 1700);
    return () => window.clearTimeout(t);
  }, [playing, cur]);
  const play = () => {
    if (reduced) { setCur(BPIPE.length - 1); return; }
    setCur(0);
    setPlaying(true);
  };
  const s = BPIPE[cur];
  return (
    <div className="rounded-lg border border-edge bg-pane overflow-hidden">
      <div className="flex items-center justify-between px-5 h-12 border-b border-edge bg-pane2/60">
        <span className="font-mono text-[11.5px] text-dim"><span className="text-droid">$</span> m --explain</span>
        <div className="flex items-center gap-2">
          {playing && <span className="hidden sm:flex items-center gap-1.5 font-mono text-[10.5px] text-amber"><span className="live-dot inline-block w-1.5 h-1.5 rounded-full bg-amber" />构建中</span>}
          <button onClick={play} className="font-mono text-[11.5px] px-3 py-1.5 rounded border border-droid/40 bg-droid/[0.08] text-droid hover:bg-droid/[0.15] transition-colors duration-200 flex items-center gap-1.5">
            <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15l13-7.5L7 4.5Z" /></svg>
            {reduced ? "直接到终点" : cur === BPIPE.length - 1 && !playing ? "重新演示" : "演示构建管线"}
          </button>
        </div>
      </div>
      <div className="grid lg:grid-cols-[310px_1fr]">
        <div className="border-b lg:border-b-0 lg:border-r border-edge p-4">
          <ol className="relative">
            <span className="absolute left-[9px] top-2 bottom-2 w-px bg-edge" aria-hidden />
            {BPIPE.map((j, i) => {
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
                      <span className={`block text-[13px] font-medium leading-tight transition-colors duration-300 ${state === "now" ? "text-droid2" : state === "past" ? "text-ink" : "text-faint"}`}>{j.name}</span>
                      <span className="block font-mono text-[9.5px] text-faint mt-0.5">{j.badge}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </div>
        <div key={cur} className="panel-in p-5 sm:p-6 flex flex-col">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <span className="font-mono text-[11px] text-faint">站点 {cur + 1} / {BPIPE.length}</span>
            <span className="font-display font-bold text-xl text-ink">{s.name}</span>
            <span className={`font-mono text-[10.5px] px-2 py-0.5 rounded border ${s.badgeCls}`}>{s.badge}</span>
          </div>
          <p className="mt-3.5 text-[13.5px] leading-[1.9] text-dim">{s.desc}</p>
          <div className="mt-auto pt-5">
            <p className="font-mono text-[10.5px] tracking-[0.22em] text-faint uppercase mb-2">代码入口</p>
            <code className="inline-block font-mono text-[11.5px] px-3 py-1.5 rounded bg-abyss border border-edge text-cyan/90 break-all">{s.code}</code>
          </div>
        </div>
      </div>
    </div>
  );
}

function BpDecoder() {
  const [sel, setSel] = useState("type");
  const t = BP_TOKENS.find((x) => x.id === sel) ?? BP_TOKENS[0];
  return (
    <div className="rounded-lg border border-edge bg-pane overflow-hidden">
      <div className="px-5 pt-5">
        <p className="font-mono text-[10.5px] tracking-[0.22em] text-faint uppercase mb-3">Android.bp 示例 · 点击代码行解码</p>
        <pre className="font-mono text-[12px] sm:text-[12.5px] leading-[2.1]">
          {BP_LINES.map((line, i) => {
            const tok = BP_TOKENS.find((x) => x.id === line.tok)!;
            const on = sel === line.tok;
            return (
              <div key={i}>
                <button onClick={() => setSel(line.tok)} className={`block max-w-full whitespace-pre rounded px-1.5 py-0.5 border transition-all duration-200 text-left ${on ? `${tok.cls} border-current bg-abyss` : "text-[color:var(--c-tokentext)] border-transparent hover:text-ink hover:border-edge"}`}>
                  {line.code}
                </button>
              </div>
            );
          })}
        </pre>
      </div>
      <div key={sel} className="panel-in px-5 py-5 mt-3 mx-5 mb-5 rounded-lg border border-edge bg-abyss/60">
        <div className="flex items-baseline gap-3">
          <span className={`font-mono text-[11px] ${t.cls}`}>{t.title}</span>
          <span className="h-px flex-1 bg-edge" aria-hidden />
        </div>
        <p className="mt-2 text-[13px] leading-[1.85] text-dim">{t.desc}</p>
      </div>
    </div>
  );
}

function LunchAssembler() {
  const [pi, setPi] = useState(0);
  const [vi, setVi] = useState(1);
  const p = LUNCH_PRODUCTS[pi];
  const v = LUNCH_VARIANTS[vi];
  return (
    <div className="rounded-lg border border-edge bg-pane overflow-hidden">
      <div className="px-5 py-4 border-b border-edge bg-pane2/50 flex flex-wrap items-center gap-x-6 gap-y-3">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="font-mono text-[10.5px] tracking-[0.2em] text-faint uppercase mr-1">产品</span>
          {LUNCH_PRODUCTS.map((x, i) => (
            <button key={x.id} onClick={() => setPi(i)} className={`font-mono text-[11px] px-2.5 py-1.5 rounded border transition-all duration-200 ${pi === i ? "border-droid/50 bg-droid/[0.1] text-droid" : "border-edge text-faint hover:text-dim hover:border-edge2"}`}>{x.name}</button>
          ))}
        </div>
        <div className="flex items-center gap-1.5 ml-auto">
          <span className="font-mono text-[10.5px] tracking-[0.2em] text-faint uppercase mr-1">变体</span>
          {LUNCH_VARIANTS.map((x, i) => (
            <button key={x.id} onClick={() => setVi(i)} className={`font-mono text-[11px] px-2.5 py-1.5 rounded border transition-all duration-200 ${vi === i ? "border-amber/50 bg-amber/[0.1] text-amber" : "border-edge text-faint hover:text-dim hover:border-edge2"}`}>{x.name}</button>
          ))}
        </div>
      </div>
      <div key={`${pi}-${vi}`} className="panel-in p-5 grid sm:grid-cols-2 gap-5">
        <div>
          <p className="font-mono text-[10.5px] tracking-[0.22em] text-faint uppercase mb-3">注入的环境变量</p>
          <pre className="font-mono text-[11.5px] leading-[1.9] text-[color:var(--c-codetext)] whitespace-pre overflow-x-auto">{`TARGET_PRODUCT=${p.id}\nTARGET_BUILD_VARIANT=${v.id}\nTARGET_BUILD_TYPE=release`}</pre>
          <p className="mt-3 text-[12px] leading-relaxed text-dim">{p.desc}</p>
        </div>
        <div>
          <p className="font-mono text-[10.5px] tracking-[0.22em] text-faint uppercase mb-3">变体特征</p>
          <ul className="space-y-2">
            {v.flags.map((f) => (
              <li key={f} className="font-mono text-[11.5px] text-amber flex items-center gap-2">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" className="text-droid shrink-0"><path d="M4 12.5 9.5 18 20 6.5" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
                {f}
              </li>
            ))}
          </ul>
          <p className="mt-3 text-[12.5px] leading-relaxed text-dim">{v.out}</p>
          <p className="mt-1.5 font-mono text-[11px] text-faint">▸ {v.note}</p>
        </div>
        <div className="sm:col-span-2 rounded-lg border border-edge bg-abyss/60 px-4 py-3 font-mono text-[12px] text-dim">
          <span className="text-faint">$</span> <span className="text-[color:var(--c-codetext)]">lunch {p.id}-{v.id}</span>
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

export function SubsystemSoong({ onClose }: { onClose: () => void }) {
  return (
    <LessonShell stage={SUB_STAGE} kicker="Subsystem Deep Dive · 08 / 08 构建系统" bigLabel="S8" sections={SECTIONS} checkKey="aosp-subsystem-soong-checks" checks={CHECKS} onClose={onClose}
      chips={<><Chip tone="amber">角色 · 从源码到镜像</Chip><Chip tone="plain">Blueprint + ninja</Chip><Chip tone="green">主源 · build/soong</Chip><Chip tone="cyan">联动 · 阶段 01 与阶段 06</Chip></>}
    >
      {({ checks, toggle }) => (
        <>
          <section id="sg-position" className="scroll-mt-10">
            <SectionHead no="C-01" title="全景定位" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">AOSP 的构建是四个角色接力：声明式描述 → 规则生成 → 兼容翻译 → 并行执行。认清分工，构建报错才有处可查：</p>
            <div className="grid sm:grid-cols-2 gap-3.5">
              {BUILD_ROLES.map(([t, d, p]) => (
                <div key={t} className="group rounded-lg border border-edge bg-pane p-5 transition-all duration-300 hover:border-amber/40 hover:-translate-y-[2px]">
                  <p className="font-display font-bold text-[14.5px] text-ink font-mono">{t}</p>
                  <p className="mt-2 text-[12.5px] leading-relaxed text-dim">{d}</p>
                  <code className="mt-2.5 block font-mono text-[10.5px] text-faint">{p}</code>
                </div>
              ))}
            </div>
          </section>

          <section id="sg-pipeline" className="scroll-mt-10">
            <SectionHead no="C-02" title="构建管线六站" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">一句 m 命令的完整旅程——点「演示构建管线」：</p>
            <BPipeline />
          </section>

          <section id="sg-bp" className="scroll-mt-10">
            <SectionHead no="C-03" title="Android.bp 语法解码" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">bp 是声明式的：只说「是什么」，不说「怎么编」。以一个共享库为例逐行解码：</p>
            <BpDecoder />
            <div className="mt-5">
              <CodeBlock
                title="bp · filegroup 的复用闭环"
                code={`filegroup {\n    name: "demo_srcs",\n    srcs: ["a.cpp", "b.cpp"],\n}\n\ncc_binary {\n    name: "demo_tool",\n    srcs: ["main.cpp"],\n    whole_static_libs: ["libdemo_core"],\n}`}
                note="依赖只写名字不写路径——跨目录引用由 Soong 解析，这是它相对 Make 的核心优势"
              />
            </div>
          </section>

          <section id="sg-lunch" className="scroll-mt-10">
            <SectionHead no="C-04" title="lunch 目标组装器" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">lunch 选的是「产品 × 变体」。切换组合，看注入的变量与产物差异：</p>
            <LunchAssembler />
          </section>

          <section id="sg-modules" className="scroll-mt-10">
            <SectionHead no="C-05" title="模块类型全家福" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">Soong 内建几十种模块类型，日常打交道的是这六类：</p>
            <SpecTable head={["类型", "产物", "备注"]} rows={MODULE_ROWS} />
            <div className="mt-5 space-y-5">
              <CodeBlock
                title="terminal · m 的目标粒度"
                code={`m                              # 整包（首次 1~3 小时）\nm libdemo demo_tool            # 只编指定模块\nm framework                    # 只重编 framework 产物\nm systemimage                  # 只打 system 分区`}
              />
              <Callout tone="warn" title="m clean 是核选项">它清空全部产物，下次又是全量构建。清分区用 m installclean，清单模块直接删 out 下对应目录——别让核按钮成为习惯。</Callout>
            </div>
          </section>

          <section id="sg-ninja" className="scroll-mt-10">
            <SectionHead no="C-06" title="ninja 与增量魔法" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">「第二次构建为什么快」的全部答案在 ninja 的判定逻辑里：</p>
            <div className="rounded-lg border border-edge bg-pane p-5">
              <div className="flex flex-wrap items-center gap-y-2.5">
                {["读取依赖图", "比对内容哈希", "标记脏目标", "只跑必要命令", "更新缓存"].map((f, i, arr) => (
                  <span key={f} className="flex items-center">
                    <code className="font-mono text-[12px] px-3 py-1.5 rounded bg-abyss border border-edge text-droid/90">{f}</code>
                    {i < arr.length - 1 && <svg width="22" height="12" viewBox="0 0 22 12" fill="none" className="mx-1.5 text-droid/70"><path d="M1 6h18m-5-5 5 5-5 5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>}
                  </span>
                ))}
              </div>
              <p className="mt-4 text-[12.5px] leading-relaxed text-faint"><span className="text-droid">▸</span> touch 不改内容所以不重编；切分支大量文件内容变化所以大面积重编——一切都是内容哈希说了算。</p>
            </div>
          </section>

          <section id="sg-make" className="scroll-mt-10">
            <SectionHead no="C-07" title="Blueprint 与 Make 之争" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">两套系统并行多年，分工逐渐清晰：</p>
            <SpecTable
              head={["维度", "Soong（bp）", "Make（mk）"]}
              rows={[
                ["语法", "声明式、类型化、可校验", "图灵完备、易失控"],
                ["速度", "解析快、缓存好", "大型项目解析慢"],
                ["阵地", "所有模块定义", "产品配置、镜像打包"],
                ["未来", "持续扩张", "维护模式，只减不增"],
              ]}
            />
          </section>

          <section id="sg-src" className="scroll-mt-10">
            <SectionHead no="C-08" title="源码索引（点按复制）" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">构建系统三组入口：</p>
            <SrcIndex />
          </section>

          <section id="sg-debug" className="scroll-mt-10">
            <SectionHead no="C-09" title="调试武器库" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">三件武器：</p>
            <div className="space-y-5">
              <CodeBlock title="武器 1 · lunch 环境查询" code={`lunch aosp_arm64-userdebug\nprintconfig                      # 打印全部构建配置\nenv | grep TARGET_`} />
              <CodeBlock title="武器 2 · ninja 图查询" code={`ninja -f out/combined-aosp_arm64.ninja -t targets | grep demo\nninja -f ... -t query libdemo    # 依赖链\nninja -f ... -t commands libdemo # 完整命令行`} />
              <CodeBlock title="武器 3 · 中间产物考古" code={`ls out/soong/.intermediates/frameworks/base/libs/...\n# 每个模块的每个变体都有独立目录：编译命令与中间文件全在这`} />
            </div>
          </section>

          <section id="sg-checks" className="scroll-mt-10">
            <SectionHead no="C-10" title="实践清单" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">六项全部点亮即视为吃透本子系统——也意味着八大子系统的深度篇全部通关：</p>
            <Checklist items={CHECKS} state={checks} toggle={toggle} milestone="SG" completeMsg="构建系统深度篇通关。八大子系统全部深挖完毕——AOSP 的解剖图已完整。" />
          </section>

          <section id="sg-faq" className="scroll-mt-10">
            <SectionHead no="C-11" title="常见坑与排障" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">构建问题集中在「找不到」与「为什么重编」两类：</p>
            <FaqList faqs={FAQS} />
          </section>
        </>
      )}
    </LessonShell>
  );
}
