import { useEffect, useState } from "react";
import { Callout, FaqList, SectionHead } from "../lessonKit";
import { Chip, CodeBlock, Reveal, useReducedMotion, useScramble } from "../lib";
import { ThemeToggle } from "./Chrome";

/* ============ 页内导航 ============ */

const PAGE_ANCHORS = [
  ["flagging-intro", "总览"],
  ["flagging-aconfig", "文件解剖"],
  ["flagging-types", "只读 vs 读写"],
  ["flagging-build", "构建集成"],
  ["flagging-runtime", "运行时"],
  ["flagging-release", "发布配置"],
  ["flagging-lifecycle", "生命周期"],
  ["flagging-commands", "命令速查"],
  ["flagging-faq", "FAQ"],
] as const;

/* ============ 开场：标志控制台 ============ */

type ConsoleFlag = {
  name: string;
  label: string;
  namespace: string;
  readOnly: boolean;
  defaultOn: boolean;
  desc: string;
};

const CONSOLE_FLAGS: ConsoleFlag[] = [
  { name: "enable_predictive_back", label: "预测性返回手势", namespace: "system_ui", readOnly: false, defaultOn: true, desc: "READ_WRITE · 运行时可翻转" },
  { name: "enable_desktop_windowing", label: "桌面窗口化", namespace: "window_manager", readOnly: false, defaultOn: false, desc: "READ_WRITE · 运行时可翻转" },
  { name: "enable_app_cloning", label: "应用分身", namespace: "app_cloning", readOnly: true, defaultOn: false, desc: "READ_ONLY · 构建期冻结" },
  { name: "enable_wallpaper_effects", label: "壁纸动态效果", namespace: "system_ui", readOnly: true, defaultOn: true, desc: "READ_ONLY · 构建期冻结" },
];

function Switch({ on, locked, onToggle, accent }: { on: boolean; locked?: boolean; onToggle: () => void; accent: string }) {
  return (
    <button
      onClick={onToggle}
      aria-pressed={on}
      aria-label={locked ? "只读标志，运行时不可切换" : "切换标志"}
      className={`relative inline-flex items-center h-[26px] w-[48px] rounded-full border transition-all duration-300 shrink-0 ${
        locked
          ? "border-edge2 bg-edge/50 cursor-not-allowed"
          : on
            ? `${accent} border-transparent`
            : "border-edge2 bg-pane2 hover:border-faint"
      }`}
    >
      <span
        className={`absolute top-[3px] h-[18px] w-[18px] rounded-full transition-all duration-300 flex items-center justify-center ${
          on && !locked ? "left-[25px] bg-abyss" : "left-[3px] bg-faint"
        } ${locked ? "bg-faint/60" : ""}`}
      >
        {locked && (
          <svg width="9" height="9" viewBox="0 0 24 24" fill="none" className="text-abyss">
            <rect x="5" y="10" width="14" height="10" rx="2" fill="currentColor" />
            <path d="M8 10V7a4 4 0 0 1 8 0v3" stroke="currentColor" strokeWidth="2.4" fill="none" />
          </svg>
        )}
      </span>
    </button>
  );
}

function FlagConsole() {
  const reduced = useReducedMotion();
  const [values, setValues] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(CONSOLE_FLAGS.map((f) => [f.name, f.defaultOn]))
  );
  const [flash, setFlash] = useState<string | null>(null);
  const [lastToggled, setLastToggled] = useState<string | null>("enable_predictive_back");

  const toggle = (f: ConsoleFlag) => {
    if (f.readOnly) {
      setFlash(f.name);
      window.setTimeout(() => setFlash((x) => (x === f.name ? null : x)), 900);
      return;
    }
    setValues((v) => ({ ...v, [f.name]: !v[f.name] }));
    setLastToggled(f.name);
  };

  const enabled = CONSOLE_FLAGS.filter((f) => values[f.name]);
  const lastReadWrite = CONSOLE_FLAGS.find((f) => f.name === lastToggled);

  return (
    <div className="relative rounded-xl border border-edge bg-[#0c1218] shadow-[0_40px_90px_-30px_rgba(0,0,0,0.9)] overflow-hidden scanlines">
      <div className="flex items-center gap-2 px-4 h-11 border-b border-edge bg-pane2/80">
        <span className="w-3 h-3 rounded-full bg-rose/80" />
        <span className="w-3 h-3 rounded-full bg-amber/80" />
        <span className="w-3 h-3 rounded-full bg-droid/80" />
        <span className="ml-3 font-mono text-[11px] text-faint truncate">flag_console · aconfig preview</span>
        <span className="ml-auto flex items-center gap-1.5 font-mono text-[10px] text-amber">
          <span className="live-dot inline-block w-1.5 h-1.5 rounded-full bg-amber" />
          INTERACTIVE
        </span>
      </div>

      <div className="p-5">
        <p className="font-mono text-[10.5px] tracking-[0.22em] text-faint uppercase mb-3">翻动开关，观察设备行为</p>
        <div className="space-y-2.5">
          {CONSOLE_FLAGS.map((f) => {
            const on = values[f.name];
            const isFlash = flash === f.name;
            return (
              <div
                key={f.name}
                className={`flex items-center gap-3.5 rounded-lg border px-4 py-3 transition-all duration-300 ${
                  isFlash ? "border-amber/60 bg-amber/[0.07]" : on ? "border-droid/35 bg-droid/[0.05]" : "border-edge bg-abyss/60"
                }`}
              >
                <Switch
                  on={on}
                  locked={f.readOnly}
                  onToggle={() => toggle(f)}
                  accent="bg-droid"
                />
                <div className="min-w-0 flex-1">
                  <p className={`font-mono text-[12px] leading-tight transition-colors duration-300 ${on ? "text-ink" : "text-faint"}`}>{f.name}</p>
                  <p className="mt-0.5 text-[10.5px] text-faint">{f.label} · {f.desc}</p>
                </div>
                <span
                  className={`font-mono text-[10px] px-2 py-0.5 rounded border shrink-0 transition-all duration-300 ${
                    on ? "border-droid/50 bg-droid/[0.1] text-droid" : "border-edge text-faint"
                  }`}
                >
                  {on ? "ON" : "OFF"}
                </span>
              </div>
            );
          })}
        </div>

        {/* 设备行为预览 */}
        <div className="mt-4 rounded-lg border border-edge bg-pane2/60 px-4 py-3.5">
          <p className="font-mono text-[10.5px] tracking-[0.22em] text-faint uppercase mb-2.5">设备行为预览 · {enabled.length} 项功能生效</p>
          <div className="flex flex-wrap gap-2 min-h-[30px]">
            {enabled.length === 0 ? (
              <span className="text-[12px] text-faint">（全部关闭 —— 纯净的基线行为）</span>
            ) : (
              enabled.map((f) => (
                <span key={f.name} className="panel-in inline-flex items-center gap-1.5 font-mono text-[11px] px-2.5 py-1 rounded bg-droid/[0.1] border border-droid/40 text-droid">
                  <span className="w-1.5 h-1.5 rounded-full bg-droid" />
                  {f.label}
                </span>
              ))
            )}
          </div>
          {lastReadWrite && !reduced && (
            <p className="mt-3 font-mono text-[10.5px] text-faint leading-relaxed">
              <span className="text-cyan">$</span> adb shell device_config put {lastReadWrite.namespace} {lastReadWrite.name}{" "}
              <span className="text-droid">{values[lastReadWrite.name]}</span>
            </p>
          )}
        </div>

        <p className="mt-3.5 font-mono text-[10.5px] text-faint leading-relaxed">
          <span className="text-amber">▸</span> 带锁的开关是 READ_ONLY 标志：值在<strong className="text-amber">构建期</strong>就冻结进镜像，运行时无法更改——这正是发布配置的威力所在。
        </p>
      </div>
    </div>
  );
}

/* ============ 页内顶栏 ============ */

function TopBar() {
  const [active, setActive] = useState("");
  const reduced = useReducedMotion();
  useEffect(() => {
    const ids = PAGE_ANCHORS.map(([id]) => id);
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive(e.target.id);
      },
      { rootMargin: "-20% 0px -70% 0px" }
    );
    ids.forEach((id) => {
      const el = document.getElementById(id);
      if (el) io.observe(el);
    });
    return () => io.disconnect();
  }, []);
  const jump = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
  };
  return (
    <header className="sticky top-0 z-[100] border-b border-edge bg-abyss/88 backdrop-blur-md">
      <div className="mx-auto max-w-6xl px-5 lg:px-8 h-16 flex items-center gap-4">
        <a href="#/" className="group flex items-center gap-2 font-mono text-[12px] text-dim hover:text-droid transition-colors duration-200 shrink-0">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" className="transition-transform duration-300 group-hover:-translate-x-1">
            <path d="M19 12H5m6-6-6 6 6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          返回首页
        </a>
        <nav className="hidden lg:flex items-center gap-5 ml-4 overflow-x-auto" aria-label="专题页内导航">
          {PAGE_ANCHORS.map(([id, label]) => (
            <button key={id} onClick={() => jump(id)} className={`font-mono text-[11.5px] whitespace-nowrap transition-colors duration-200 link-underline ${active === id ? "text-droid" : "text-dim hover:text-ink"}`}>
              {label}
            </button>
          ))}
        </nav>
        <div className="ml-auto">
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}

/* ============ FAQ ============ */

const FLAGGING_FAQS = [
  { q: "aconfig 标志和 SystemProperties（getprop）有什么区别？", a: "SystemProperties 是自由读写的字符串键值，任何进程随手就能改，容易失控。aconfig 是强类型、有 schema、受构建系统管理的布尔标志：只读标志构建期冻结，读写标志也限定命名空间与权限，还能在发布时整体打包成 release config——可控性是本质差异。" },
  { q: "只读标志改不了，开发时怎么调试两种行为？", a: "用 release config 在构建期切换：同一份代码可以为 trunk_staging（开发版）和正式发布生成不同的标志值；也可以本地改 aconfig_value_sets 后重新编译。只读的意义是「发布后不可变」，不是「开发时不可测」。" },
  { q: "为什么 Google 要搞 trunk-stable（主干稳定）开发？", a: "传统模式每个发布版本拉一条分支，功能靠 cherry-pick 搬运，合并冲突与回归层出不穷。trunk-stable 让所有人始终在 main 上开发，未完成的功能用标志关着；发布时不是挑代码，而是挑「哪些标志打开」。代码只有一份，演进连续。" },
  { q: "标志会不会一直堆积，把代码里塞满 if？", a: "会有意清理。标志有明确生命周期：功能稳定后进入「移除」阶段——把判断和被关闭的分支代码删掉，把打开的行为「烤」进主干。AOSP 工具链支持批量检测可下线的标志。" },
  { q: "@FlaggedApi 是什么？", a: "Android 15 起，公共 API 可以标注 @FlaggedApi(\"flag_name\")：该 API 是否对应用可见，由对应 aconfig 标志在构建期的值决定。这让「新 API 随功能标志一起灰度 / 发布」成为系统级能力。" },
];

/* ============ 生命周期 ============ */

const LIFECYCLE = [
  { no: "01", t: "创建（关闭）", d: "在 .aconfig 里声明，默认 DISABLED。代码合入 main，但对所有发布不可见。", tone: "text-faint" },
  { no: "02", t: "开发（读写）", d: "设为 READ_WRITE，开发者用 device_config 在真机上随时开关，跑通两种路径。", tone: "text-cyan" },
  { no: "03", t: "发布（只读）", d: "转为 READ_ONLY 并写入 release config：某个发布打开，其余关闭。值随镜像冻结。", tone: "text-amber" },
  { no: "04", t: "移除（烤入）", d: "功能全量稳定后，删除标志与关闭分支，把行为永久烤进主干，代码回归干净。", tone: "text-droid" },
] as const;

/* ============ 命令速查 ============ */

const COMMAND_GROUPS: { title: string; tone: string; cmds: { cmd: string; note: string }[] }[] = [
  {
    title: "查看",
    tone: "text-cyan",
    cmds: [
      { cmd: "adb shell device_config list <namespace>", note: "列出命名空间下所有标志及当前值" },
      { cmd: "adb shell device_config get <namespace> <flag>", note: "读单个标志的运行时值" },
      { cmd: "adb shell dumpsys device_config", note: "全量快照（调试构建）" },
    ],
  },
  {
    title: "翻转（仅 READ_WRITE）",
    tone: "text-amber",
    cmds: [
      { cmd: "adb shell device_config put <ns> <flag> true", note: "运行时打开一个读写标志" },
      { cmd: "adb shell device_config put <ns> <flag> false", note: "运行时关闭" },
      { cmd: "adb shell device_config sync", note: "把云端 / 默认配置同步到设备" },
    ],
  },
  {
    title: "构建",
    tone: "text-droid",
    cmds: [
      { cmd: "m <module>    # 触发 aconfig 代码生成", note: "改了 .aconfig 后重新编译即可拿到新 API" },
      { cmd: "croot && m    # 全量刷新标志值", note: "切换 release config 后建议全量" },
      { cmd: "trunk_staging / ap3a   # release config 名", note: "在 lunch 或 aconfig_value_sets 中指定" },
    ],
  },
];

function CmdCard({ cmd, note }: { cmd: string; note: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(cmd);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
    } catch {
      setCopied(false);
    }
  };
  return (
    <div className="group rounded-lg border border-edge bg-abyss/60 p-3.5 transition-all duration-200 hover:border-edge2">
      <div className="flex items-start gap-3">
        <code className="flex-1 font-mono text-[11.5px] leading-relaxed text-cyan/90 break-all">{cmd}</code>
        <button
          onClick={copy}
          className={`shrink-0 font-mono text-[10px] px-2 py-1 rounded border transition-all duration-200 ${copied ? "text-droid border-droid/50 bg-droid/[0.08]" : "text-faint border-edge hover:text-droid hover:border-droid/40 opacity-0 group-hover:opacity-100"}`}
          aria-label={`复制 ${cmd}`}
        >
          {copied ? "✓ 已复制" : "复制"}
        </button>
      </div>
      <p className="mt-2 text-[11.5px] leading-relaxed text-faint">{note}</p>
    </div>
  );
}

/* ============ 主页面 ============ */

export function FlaggingPage() {
  const kicker = useScramble("SPECIAL DEEP DIVE · FEATURE FLAGS", 20);
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "auto" });
  }, []);

  return (
    <div className="relative min-h-screen bg-abyss text-ink font-body">
      <div className="fixed inset-0 z-0 pointer-events-none" aria-hidden>
        <div className="absolute inset-0 bg-grid" />
        <div className="absolute -top-40 left-1/4 w-[560px] h-[560px] rounded-full bg-amber/[0.05] blur-[130px]" />
        <div className="absolute bottom-0 -right-40 w-[520px] h-[520px] rounded-full bg-droid/[0.05] blur-[130px]" />
      </div>

      <div className="relative z-10">
        <TopBar />

        <main className="mx-auto max-w-5xl px-5 lg:px-8">
          {/* ===== 开场 ===== */}
          <section className="pt-16 lg:pt-24 pb-14 grid lg:grid-cols-[1.02fr_0.98fr] gap-12 items-center">
            <div>
              <p className="font-mono text-[11px] sm:text-[12px] tracking-[0.34em] text-amber uppercase min-h-[18px]">
                <span className="text-faint mr-2">//</span>
                {kicker}
              </p>
              <h1 className="mt-5 font-display font-bold text-4xl sm:text-5xl lg:text-[3.4rem] leading-[1.08] tracking-tight text-ink">
                功能发布标志<span className="text-amber">：</span>
                <br />
                给每个功能装一个<span className="text-amber">电闸</span>
              </h1>
              <p className="mt-6 max-w-xl text-[15px] leading-[1.9] text-dim">
                Android 15 起，AOSP 用 <span className="font-mono text-[13.5px] text-cyan">aconfig</span>{" "}
                把「这个功能要不要上」从代码里抽出来，变成一个可声明、可发布、可回收的开关。
                一份代码、一条主干，功能按发布精准投放——这就是
                <span className="text-ink font-medium"> trunk-stable 开发</span>的基石。
              </p>
              <div className="mt-7 flex flex-wrap gap-2">
                <Chip tone="amber">工具 · aconfig</Chip>
                <Chip tone="cyan">载体 · .aconfig 文本协议</Chip>
                <Chip tone="green">落地 · Android 15+</Chip>
              </div>
              <dl className="mt-8 grid grid-cols-3 gap-px bg-edge rounded-lg overflow-hidden border border-edge">
                {[
                  ["1 份", "代码主干"],
                  ["2 类", "只读 / 读写标志"],
                  ["N 个", "发布配置组合"],
                ].map(([v, k]) => (
                  <div key={k} className="bg-pane/80 px-3 py-3.5 hover:bg-pane2 transition-colors duration-300">
                    <dt className="font-display font-bold text-[1.25rem] text-ink leading-none">{v}</dt>
                    <dd className="mt-1.5 font-mono text-[10px] tracking-wider text-faint">{k}</dd>
                  </div>
                ))}
              </dl>
            </div>
            <Reveal delay={150}>
              <FlagConsole />
            </Reveal>
          </section>

          <div className="space-y-20 pb-24">
            {/* ===== F-01 总览 ===== */}
            <section id="flagging-intro" className="scroll-mt-24">
              <SectionHead no="F-01" title="为什么需要功能标志" />
              <div className="grid lg:grid-cols-2 gap-6">
                <div className="rounded-lg border border-rose/30 bg-rose/[0.04] p-6">
                  <p className="font-mono text-[10.5px] tracking-[0.24em] text-rose uppercase mb-3">旧世界 · 分支 + cherry-pick</p>
                  <p className="text-[13.5px] leading-[1.9] text-dim">
                    每个 Android 版本拉一条发布分支。新功能在 main 开发完，要人工
                    <span className="text-rose font-medium"> cherry-pick 回各分支</span>；改一处、合多遍，冲突与回归防不胜防，发布节奏被合并拖慢。
                  </p>
                </div>
                <div className="rounded-lg border border-droid/30 bg-droid/[0.04] p-6">
                  <p className="font-mono text-[10.5px] tracking-[0.24em] text-droid uppercase mb-3">新世界 · 主干 + 标志</p>
                  <p className="text-[13.5px] leading-[1.9] text-dim">
                    所有人始终在 main 上开发，未完成的功能
                    <span className="text-droid font-medium"> 用标志关着合入</span>。发布时不挑代码，只挑「哪些标志打开」——代码只有一份，演进永远连续。
                  </p>
                </div>
              </div>
              <div className="mt-5">
                <Callout tone="note" title="一句话理解">
                  功能标志 = 把「<span className="font-mono text-[12.5px] text-cyan">{`if (新功能) {...} else {...}`}</span>」里的那个判断条件，从写死的代码变成<strong className="text-ink">可配置、可发布、可审计</strong>的数据。代码永远包含两种行为，开关决定当下走哪条。
                </Callout>
              </div>
            </section>

            {/* ===== F-02 文件解剖 ===== */}
            <section id="flagging-aconfig" className="scroll-mt-24">
              <SectionHead no="F-02" title="一个 .aconfig 文件长什么样" />
              <p className="text-[14px] leading-[1.9] text-dim mb-6">
                标志声明在 <span className="font-mono text-[13px] text-cyan">.aconfig</span> 文本协议文件里，一个文件对应一个包（package）。下面是一个真实风格的声明：
              </p>
              <Reveal delay={100}>
                <div className="rounded-lg border border-edge bg-pane overflow-hidden">
                  <div className="px-5 pt-5">
                    <pre className="font-mono text-[12px] sm:text-[12.5px] leading-[2.1] text-[color:var(--c-codetext)] overflow-x-auto">
{`package: "com.android.system_ui"
container: "system_ext"

flag {
    name: "enable_predictive_back"
    namespace: "system_ui"
    description: "启用预测性返回手势动画"
    bug: "12345678"
    state: READ_WRITE        # 开发期可运行时翻转
}

flag {
    name: "enable_app_cloning"
    namespace: "app_cloning"
    description: "启用应用分身"
    bug: "23456789"
    state: DISABLED          # 尚未准备好，任何发布都关闭
    is_fixed_read_only: true # 发布时锁定为只读
}`}
                    </pre>
                  </div>
                  <div className="grid sm:grid-cols-2 gap-3 p-5">
                    {[
                      ["package", "标志归属的包名，决定生成代码的命名空间"],
                      ["container", "编译进哪个分区容器（如 system_ext）"],
                      ["name / namespace", "标志的唯一标识与运行时分组"],
                      ["state", "DISABLED / ENABLED / READ_WRITE / READ_ONLY 四种状态"],
                      ["bug", "关联的缺陷单号，保证每个标志可追溯"],
                      ["is_fixed_read_only", "标记该标志在发布时冻结为只读"],
                    ].map(([t, d]) => (
                      <div key={t} className="rounded-lg border border-edge bg-abyss/60 px-4 py-3">
                        <code className="font-mono text-[12px] text-droid">{t}</code>
                        <p className="mt-1.5 text-[12px] leading-relaxed text-dim">{d}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </Reveal>
            </section>

            {/* ===== F-03 只读 vs 读写 ===== */}
            <section id="flagging-types" className="scroll-mt-24">
              <SectionHead no="F-03" title="只读标志 vs 读写标志" />
              <p className="text-[14px] leading-[1.9] text-dim mb-6">
                这是 aconfig 最重要的分野。切换下面的视角，看同一个标志在两种形态下的差异：
              </p>
              <ReadOnlyCompare />
              <div className="mt-5">
                <Callout tone="tip" title="怎么选？">
                  开发调试期用 <span className="font-mono text-[12.5px] text-cyan">READ_WRITE</span>（真机随手开关）；随正式发布的功能转{" "}
                  <span className="font-mono text-[12.5px] text-amber">READ_ONLY</span>——构建期冻结能让编译器把关闭分支直接优化掉，既省体积又杜绝「线上被人偷偷打开」。
                </Callout>
              </div>
            </section>

            {/* ===== F-04 构建集成 ===== */}
            <section id="flagging-build" className="scroll-mt-24">
              <SectionHead no="F-04" title="构建集成：声明 → 生成 → 调用" />
              <p className="text-[14px] leading-[1.9] text-dim mb-6">
                Soong 里的 <span className="font-mono text-[13px] text-cyan">aconfig_declarations</span> 模块把 .aconfig 喂给 aconfig 工具，自动生成各语言的类型安全访问代码：
              </p>
              <div className="space-y-5">
                <CodeBlock
                  title="Android.bp · 声明模块"
                  code={`aconfig_declarations {\n    name: "system_ui_flags",\n    package: "com.android.system_ui",\n    container: "system_ext",\n    srcs: ["system_ui.aconfig"],\n}`}
                />
                <div className="grid md:grid-cols-3 gap-4">
                  <CodeBlock
                    title="Java · 调用"
                    code={`if (Flags.enablePredictiveBack()) {\n    startPredictiveBackAnim();\n}`}
                  />
                  <CodeBlock
                    title="C++ · 调用"
                    code={`if (system_ui::flags::\n      enable_predictive_back()) {\n  StartBackAnim();\n}`}
                  />
                  <CodeBlock
                    title="Rust · 调用"
                    code={`if flags::enable_predictive_back() {\n    start_back_anim();\n}`}
                  />
                </div>
              </div>
              <div className="mt-5">
                <Callout tone="note" title="类型安全的意义">
                  你调用的是生成的函数而非字符串键——拼错标志名会<strong className="text-ink">编译失败</strong>而不是运行时静默失效。这是 aconfig 相对 getprop 的核心工程价值。
                </Callout>
              </div>
            </section>

            {/* ===== F-05 运行时 ===== */}
            <section id="flagging-runtime" className="scroll-mt-24">
              <SectionHead no="F-05" title="运行时翻转：device_config" />
              <p className="text-[14px] leading-[1.9] text-dim mb-6">
                READ_WRITE 标志通过 <span className="font-mono text-[13px] text-cyan">device_config</span> 在运行时翻转，无需重刷镜像：
              </p>
              <CodeBlock
                title="terminal · 打开一个功能并验证"
                code={`# 打开预测性返回手势\nadb shell device_config put system_ui enable_predictive_back true\n\n# 触发进程重读（部分服务需要）\nadb shell cmd activity broadcast -a android.intent.action.UPDATE_FLAGS\n\n# 确认生效\nadb shell device_config get system_ui enable_predictive_back\n# -> true`}
                note="对 READ_ONLY 标志执行 put 会被拒绝——它的值早已随镜像冻结"
              />
            </section>

            {/* ===== F-06 发布配置 ===== */}
            <section id="flagging-release" className="scroll-mt-24">
              <SectionHead no="F-06" title="发布配置：同一份代码，不同的发布" />
              <p className="text-[14px] leading-[1.9] text-dim mb-6">
                release config（如 <span className="font-mono text-[13px] text-amber">trunk_staging</span>、<span className="font-mono text-[13px] text-amber">ap3a</span>）为每个发布定义一组标志值，打包成 <span className="font-mono text-[13px] text-cyan">aconfig_value_sets</span>：
              </p>
              <div className="rounded-lg border border-edge bg-pane overflow-hidden">
                <table className="w-full min-w-[560px] text-left text-[13px]">
                  <thead>
                    <tr className="border-b border-edge bg-pane2/70">
                      {["标志", "trunk_staging（开发）", "ap3a（Android 15）", "含义"].map((h) => (
                        <th key={h} className="px-5 py-3 font-mono text-[11px] tracking-[0.18em] text-faint font-medium uppercase">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {[
                      ["enable_predictive_back", "true", "true", "已随 15 发布"],
                      ["enable_app_cloning", "true", "false", "开发版尝鲜，正式版未上"],
                      ["enable_desktop_windowing", "true", "false", "孵化中的下一站"],
                    ].map((r) => (
                      <tr key={r[0]} className="border-b border-edge/60 last:border-0 transition-colors duration-200 hover:bg-pane2/50">
                        <td className="px-5 py-3.5 font-mono text-[12px] text-ink whitespace-nowrap">{r[0]}</td>
                        <td className="px-5 py-3.5 font-mono text-[12px] text-droid">{r[1]}</td>
                        <td className="px-5 py-3.5 font-mono text-[12px] text-amber">{r[2]}</td>
                        <td className="px-5 py-3.5 text-dim">{r[3]}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="mt-5">
                <Callout tone="warn" title="只读 + 发布配置 = 确定性">
                  因为只读标志的值在<strong className="text-ink">构建期</strong>就由 release config 定死，同一发布的所有设备行为完全一致——灰度、回滚、A/B 测试都在「发布」这个层面统一调度，而不是散落在设备端。
                </Callout>
              </div>
            </section>

            {/* ===== F-07 生命周期 ===== */}
            <section id="flagging-lifecycle" className="scroll-mt-24">
              <SectionHead no="F-07" title="一个标志的一生" />
              <p className="text-[14px] leading-[1.9] text-dim mb-6">功能标志不是永久居民，它有清晰的生老病死：</p>
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                {LIFECYCLE.map((s, i) => (
                  <Reveal key={s.no} delay={i * 80}>
                    <div className="group h-full rounded-lg border border-edge bg-pane p-5 transition-all duration-300 hover:border-amber/40 hover:-translate-y-[2px]">
                      <div className="flex items-baseline gap-3">
                        <span className={`font-display font-bold text-2xl ${s.tone}`}>{s.no}</span>
                      </div>
                      <p className="mt-2 font-display font-bold text-[14.5px] text-ink">{s.t}</p>
                      <p className="mt-2 text-[12px] leading-relaxed text-dim">{s.d}</p>
                    </div>
                  </Reveal>
                ))}
              </div>
              <div className="mt-5">
                <Callout tone="tip" title="及时清理是纪律">
                  「烤入」（bake-in）是最容易被忽略的一步。每个标志都应在功能稳定后删除——否则代码里的 if 会越堆越多。把「下线标志」写进团队的发布检查清单。
                </Callout>
              </div>
            </section>

            {/* ===== F-08 命令速查 ===== */}
            <section id="flagging-commands" className="scroll-mt-24">
              <SectionHead no="F-08" title="命令速查" />
              <p className="text-[14px] leading-[1.9] text-dim mb-6">按场景分三组，悬停可复制：</p>
              <div className="grid md:grid-cols-3 gap-5">
                {COMMAND_GROUPS.map((g) => (
                  <div key={g.title} className="rounded-xl border border-edge bg-pane/70 p-5">
                    <p className={`font-mono text-[11px] tracking-[0.24em] uppercase mb-4 ${g.tone}`}>
                      <span className="text-faint mr-2">//</span>{g.title}
                    </p>
                    <div className="space-y-2.5">
                      {g.cmds.map((c) => (
                        <CmdCard key={c.cmd} cmd={c.cmd} note={c.note} />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* ===== F-09 FAQ ===== */}
            <section id="flagging-faq" className="scroll-mt-24">
              <SectionHead no="F-09" title="常见疑问" />
              <FaqList faqs={FLAGGING_FAQS} />
            </section>

            {/* ===== 返回 ===== */}
            <section className="pt-4">
              <div className="rounded-xl border border-amber/30 bg-amber/[0.05] p-7 flex flex-wrap items-center gap-5">
                <div className="flex-1 min-w-[240px]">
                  <p className="font-mono text-[10.5px] tracking-[0.26em] text-amber uppercase">专题完毕</p>
                  <p className="mt-2 font-display font-bold text-xl text-ink">想把它放进真实项目？</p>
                  <p className="mt-1.5 text-[13px] text-dim">回到主线，从阶段 01 搭好环境，亲手声明你的第一个 aconfig 标志。</p>
                </div>
                <a href="#/" className="group inline-flex items-center gap-2.5 font-display font-bold text-[14px] px-6 py-3.5 rounded-lg bg-droid text-abyss hover:bg-droid2 transition-all duration-300 hover:-translate-y-[2px] hover:shadow-[0_16px_40px_-16px_rgba(61,220,132,0.5)]">
                  返回学习主线
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" className="transition-transform duration-300 group-hover:translate-x-1">
                    <path d="M5 12h14m-6-6 6 6-6 6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </a>
              </div>
            </section>
          </div>
        </main>
      </div>
    </div>
  );
}

/* ============ 只读 vs 读写 对比组件 ============ */

function ReadOnlyCompare() {
  const [mode, setMode] = useState<"readonly" | "readwrite">("readonly");
  const isRO = mode === "readonly";
  return (
    <div className="rounded-lg border border-edge bg-pane overflow-hidden">
      <div className="px-5 py-4 border-b border-edge bg-pane2/50 flex flex-wrap items-center gap-2">
        <span className="font-mono text-[10.5px] tracking-[0.2em] text-faint uppercase mr-1">标志形态</span>
        {[
          { id: "readonly" as const, name: "READ_ONLY 只读" },
          { id: "readwrite" as const, name: "READ_WRITE 读写" },
        ].map((x) => (
          <button
            key={x.id}
            onClick={() => setMode(x.id)}
            className={`font-mono text-[11.5px] px-3 py-1.5 rounded border transition-all duration-200 ${
              mode === x.id ? "border-droid/50 bg-droid/[0.1] text-droid" : "border-edge text-faint hover:text-dim hover:border-edge2"
            }`}
          >
            {x.name}
          </button>
        ))}
      </div>
      <div key={mode} className="panel-in p-5 grid sm:grid-cols-2 gap-5">
        <div className={`rounded-lg border p-5 ${isRO ? "border-amber/40 bg-amber/[0.05]" : "border-cyan/40 bg-cyan/[0.05]"}`}>
          <p className={`font-mono text-[10.5px] tracking-[0.2em] uppercase mb-3 ${isRO ? "text-amber" : "text-cyan"}`}>值何时确定</p>
          <p className="text-[13.5px] leading-[1.9] text-dim">
            {isRO
              ? "构建期。由 release config 写死进镜像，运行时就是一個常量，任何手段都改不了。"
              : "运行时。通过 device_config 随时读写，进程重读后立即生效，无需重刷。"}
          </p>
        </div>
        <div className={`rounded-lg border p-5 ${isRO ? "border-amber/40 bg-amber/[0.05]" : "border-cyan/40 bg-cyan/[0.05]"}`}>
          <p className={`font-mono text-[10.5px] tracking-[0.2em] uppercase mb-3 ${isRO ? "text-amber" : "text-cyan"}`}>编译器的特殊待遇</p>
          <p className="text-[13.5px] leading-[1.9] text-dim">
            {isRO
              ? "关闭的分支被 R8 / 编译器当死代码删除——省体积、零运行时开销、杜绝误开。"
              : "两条分支都保留，运行时判断，灵活但有少量运行时开销。"}
          </p>
        </div>
        <div className="sm:col-span-2 rounded-lg border border-edge bg-abyss/60 px-5 py-4">
          <p className="font-mono text-[10.5px] tracking-[0.2em] text-faint uppercase mb-2">典型用法</p>
          <p className="text-[13px] leading-[1.9] text-dim">
            {isRO
              ? "随正式发布的功能、@FlaggedApi 公共 API 的门控——需要「这台设备就是这个行为」的确定性。"
              : "开发调试、内部灰度、需要按用户 / 设备动态调整的运营型功能。"}
          </p>
        </div>
      </div>
    </div>
  );
}
