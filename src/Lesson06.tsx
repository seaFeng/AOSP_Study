import { useEffect, useState } from "react";
import { STAGES } from "./data";
import type { Check, Faq, LessonSection } from "./lessonKit";
import { Callout, Checklist, FaqList, LessonShell, SectionHead, SpecTable } from "./lessonKit";
import { Chip, CodeBlock, useReducedMotion } from "./lib";

/* ================= data ================= */

const SECTIONS: LessonSection[] = [
  { id: "l6-goals", no: "6.1", title: "学习目标" },
  { id: "l6-ladder", no: "6.2", title: "定制路线：由轻到重" },
  { id: "l6-rro", no: "6.3", title: "RRO 与资源覆盖" },
  { id: "l6-product", no: "6.4", title: "产品与设备树" },
  { id: "l6-selinux", no: "6.5", title: "SELinux 策略实战" },
  { id: "l6-ota", no: "6.6", title: "OTA 与 A/B 升级" },
  { id: "l6-gerrit", no: "6.7", title: "上游贡献工作流" },
  { id: "l6-cts", no: "6.8", title: "CTS 与 VTS 验证" },
  { id: "l6-src", no: "6.9", title: "源码索引（点按复制）" },
  { id: "l6-checks", no: "6.10", title: "阶段验收清单" },
  { id: "l6-faq", no: "6.11", title: "常见坑与排障" },
];

const OBJECTIVES = [
  ["改得轻", "用 RRO 覆盖资源与主题，做到「不动一行原生代码」的换肤"],
  ["控得住", "读懂 avc denied，写出最小权限的 sepolicy 规则并保持 enforce"],
  ["装得出", "能生成自己的整机镜像与 OTA 包，并说清 A/B 升级流程"],
  ["提得上", "走完一次上游提交流：Change-Id → repo upload → CI → reviewer"],
] as const;

const LADDER = [
  {
    name: "RRO 资源覆盖",
    weight: 1,
    risk: "零风险",
    riskCls: "text-droid",
    desc: "独立的 overlay 包覆盖目标应用的资源：颜色、字符串、图标、主题。不改源码、单独编译、可运行时开关。",
    when: "换肤、多语言文案调整、厂商品牌定制",
  },
  {
    name: "产品配置定制",
    weight: 2,
    risk: "低风险",
    riskCls: "text-droid",
    desc: "在 device/ 与 vendor/ 的 makefile 里增删系统应用、调整默认属性与预装内容，构建系统替你完成一切。",
    when: "出厂预装、默认壁纸 / 铃声、系统属性调优",
  },
  {
    name: "Framework 源码修改",
    weight: 3,
    risk: "中高风险",
    riskCls: "text-amber",
    desc: "直接改 frameworks/base：加系统服务、改窗口行为、调整启动逻辑。能力最强，也最难跟随上游演进。",
    when: "系统级功能开发、厂商深度定制",
  },
  {
    name: "Fork 自有分支",
    weight: 4,
    risk: "重资产",
    riskCls: "text-rose",
    desc: "维护一棵长期分支：LineageOS、各厂商 ROM 都是这条路。需要完整的 CI、签名体系与安全公告跟进。",
    when: "商业 ROM、长期维护的定制系统",
  },
] as const;

const TARGETS = [
  {
    name: "SettingsDarkOverlay",
    pkg: "com.android.settings",
    theme: "SettingsDarkTheme",
    res: "res/values-night/colors.xml",
    note: "改 Settings 的主色调与深色配色",
  },
  {
    name: "SysUIAccentOverlay",
    pkg: "com.android.systemui",
    theme: "SysUIAccent",
    res: "res/values/colors.xml",
    note: "改状态栏 / 快捷设置的强调色",
  },
  {
    name: "FrameworkResOverlay",
    pkg: "android",
    theme: "FrameworkRes",
    res: "res/values/colors.xml",
    note: "全局资源覆盖——威力最大，也最容易伤筋动骨",
  },
] as const;

const AVC_PARTS = [
  {
    seg: "denied { read }",
    cls: "text-rose",
    title: "被拒绝的动作",
    desc: "内核拒绝的具体权限：read / write / open / ioctl / getattr…花括号里就是答案的一半。",
  },
  {
    seg: 'comm="hello_demo"',
    cls: "text-cyan",
    title: "肇事进程",
    desc: "触发这次访问的进程名。pid 会变，comm 才是稳定线索——顺着它找到对应的 .rc 服务声明。",
  },
  {
    seg: "scontext=u:r:hello_demo:s0",
    cls: "text-amber",
    title: "主体上下文（源）",
    desc: "进程所在的 SELinux 域（domain）。中间那段 r:<domain> 决定了该给它写规则的位置。",
  },
  {
    seg: "tcontext=u:object_r:system_data_file:s0",
    cls: "text-droid",
    title: "目标上下文（目的）",
    desc: "被访问对象的标签：这里是 system_data_file 类型的文件。object_r 之后就是 tcontext 的类型名。",
  },
  {
    seg: "tclass=file",
    cls: "text-cyan",
    title: "对象类别",
    desc: "file / dir / fifo_file / unix_stream_socket / binder…规则里 allow 的第三个要素。",
  },
] as const;

const OTA_ROWS = [
  ["全量包", "包含完整系统镜像，任意旧版本可升", "体积大（GB 级），升级稳"],
  ["增量包", "只含两个版本间的差异补丁", "体积小，但必须从指定旧版本出发"],
  ["A/B 无缝", "payload 写入非活跃槽位，重启即切换", "升级失败自动回滚，用户无感知"],
] as const;

const GERRIT_STEPS = [
  ["01", "本地提交", "repo start 开分支；commit message 必须带 Change-Id"],
  ["02", "pre-upload 检查", "repo upload 触发本地钩子：格式、版权、API 检查"],
  ["03", "Gerrit CI", "presubmit 跑编译与基础测试，红灯不能进评审"],
  ["04", "评审打分", "reviewer 给 Code-Review +2 与 Verified +1"],
  ["05", "submit 合并", "进入主线，下一轮 repo sync 就能拉到你的提交"],
] as const;

type SrcItem = { path: string; note: string };
const SRC_INDEX: { group: string; items: SrcItem[] }[] = [
  {
    group: "产品与设备",
    items: [
      { path: "device/generic/", note: "最干净的设备样板：goldfish / car / arm64" },
      { path: "device/google/cuttlefish/", note: "云端虚拟设备，厂商 bring-up 的参考实现" },
      { path: "build/make/target/product/", note: "core.mk / aosp_base.mk：产品配置的骨架" },
      { path: "vendor/aosp/ 或 vendor/<oem>/", note: "厂商私有配置与预置应用落地区" },
    ],
  },
  {
    group: "资源与覆盖",
    items: [
      { path: "frameworks/base/core/res/res/values/", note: "framework-res 的原始资源——RRO 的对照物" },
      { path: "packages/apps/Settings/res/", note: "Settings 的可覆盖资源全集" },
      { path: "packages/overlays/", note: "仓库内现成的 overlay 示例集合" },
    ],
  },
  {
    group: "SELinux",
    items: [
      { path: "system/sepolicy/private/", note: "平台私有策略（不进 vendor）" },
      { path: "system/sepolicy/public/", note: "对 vendor 开放的公共类型" },
      { path: "system/sepolicy/tools/", note: "sepolicy-analyze 等分析工具" },
      { path: "device/<oem>/sepolicy/", note: "板级 / vendor 域策略的正确安放处" },
    ],
  },
  {
    group: "OTA 与验证",
    items: [
      { path: "build/make/tools/releasetools/", note: "ota_from_target_files 等打包工具" },
      { path: "bootable/recovery/", note: "sideload 与 A/B 切换逻辑" },
      { path: "cts/tests/", note: "兼容性测试用例库" },
      { path: "test/vts/", note: "厂商接口测试（Treble 的守门员）" },
    ],
  },
];

const FAQS: Faq[] = [
  {
    q: "RRO 打包成功，设备上却没生效？",
    a: "三步自查：adb shell cmd overlay list <target> 看是否已 enable；确认 overlay 的 android:targetPackage 与资源名拼写一致；检查分区优先级——product 分区的 overlay 会盖过 vendor 的，同名覆盖谁赢取决于 RRO 优先级而不是安装顺序。",
  },
  {
    q: "写了 allow 规则，编译直接报 neverallow 失败？",
    a: "neverallow 是编译期硬约束，优先级高于你的 allow。正确姿势不是绕过它，而是回到根源：给目标文件打上正确的 type 标签（file_contexts），让进程访问「该有的类型」而不是「不该碰的类型」。",
  },
  {
    q: "repo upload 提示 missing Change-Id？",
    a: "commit-msg 钩子没装进新分支。最快修复：git commit --amend（钩子会自动补上 Change-Id）再 upload；或者从 gerrit 服务器下载 commit-msg 放到 .git/hooks/ 并加执行权限。",
  },
  {
    q: "刷机后一直报 dm-verity / AVB 校验失败？",
    a: "改了 system 分区内容但签名链对不上了。userdebug 构建可以 adb disable-verity && adb reboot 关闭校验（AVB 2.0 设备还需 fastboot --disable-verity --disable-verification flash vbmeta）。user 版则必须走正规签名与 OTA 流程。",
  },
  {
    q: "OTA 增量包做出来，升级时报错「patch failed」？",
    a: "增量包要求设备当前版本与生成时的 source target_files 完全一致——一个 build fingerprint 对不上就失败。本地验证用两台同版本设备：一台升全量当「新版本」，另一台保持旧版本再打增量。",
  },
];

const CHECKS: Check[] = [
  { id: "c1", text: "用 RRO 改掉 Settings 的主色调，全程不动原生代码" },
  { id: "c2", text: "在产品 makefile 里增删一个系统应用，重编后验证生效" },
  { id: "c3", text: "从一条 avc denied 走到 allow，全程保持 enforce 模式" },
  { id: "c4", text: "自定义 sepolicy 通过构建期 neverallow 检查" },
  { id: "c5", text: "生成一次完整 OTA 包，并在模拟器上走完升级流程" },
  { id: "c6", text: "讲清 Gerrit 五步提交流，Change-Id 的作用说得出来" },
];

/* ================= overlay recipe (interactive) ================= */

function OverlayRecipe() {
  const [ti, setTi] = useState(0);
  const [mode, setMode] = useState<"rro" | "static">("rro");
  const t = TARGETS[ti];

  const tree = `${t.name}/
├── AndroidManifest.xml${mode === "rro" ? "   ← 声明 overlay 与 targetPackage" : ""}
├── Android.bp
└── res/
    └── ${t.res.split("/").slice(1).join("/")}   ← 只放要覆盖的资源`;

  const bp =
    mode === "rro"
      ? `// Android.bp · 运行时资源覆盖（无需签名）
runtime_resource_overlay {
    name: "${t.name}",
    sdk_version: "current",
    theme: "${t.theme}",
    vendor: false,
    product_specific: true,
}`
      : `// Android.bp · 静态覆盖（编译期织入镜像）
resource_overlay {
    name: "${t.name}",
    resource_dirs: ["res"],
}`;

  const cmds =
    mode === "rro"
      ? `m ${t.name}\nadb root && adb remount\nadb push out/.../${t.name}.apk /product/overlay/\nadb shell cmd overlay enable ${t.name}   # 即时生效，可 disable 回退`
      : `m ${t.name}\nm systemimage            # 静态 overlay 随镜像一起打包\nadb reboot bootloader && fastboot flash system system.img`;

  return (
    <div className="rounded-lg border border-edge bg-pane overflow-hidden">
      {/* controls */}
      <div className="px-5 py-4 border-b border-edge bg-pane2/50 flex flex-wrap items-center gap-x-6 gap-y-3">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="font-mono text-[10.5px] tracking-[0.2em] text-faint uppercase mr-1">目标</span>
          {TARGETS.map((tt, i) => (
            <button
              key={tt.name}
              onClick={() => setTi(i)}
              className={`font-mono text-[11px] px-2.5 py-1.5 rounded border transition-all duration-200 ${
                ti === i ? "border-droid/50 bg-droid/[0.1] text-droid" : "border-edge text-faint hover:text-dim hover:border-edge2"
              }`}
            >
              {tt.pkg}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1.5 ml-auto">
          <span className="font-mono text-[10.5px] tracking-[0.2em] text-faint uppercase mr-1">模式</span>
          {(["rro", "static"] as const).map((m) => (
            <button
              key={m}
              onClick={() => setMode(m)}
              className={`font-mono text-[11px] px-2.5 py-1.5 rounded border transition-all duration-200 ${
                mode === m ? "border-amber/50 bg-amber/[0.1] text-amber" : "border-edge text-faint hover:text-dim hover:border-edge2"
              }`}
            >
              {m === "rro" ? "RRO 运行时" : "静态"}
            </button>
          ))}
        </div>
      </div>

      {/* outputs */}
      <div key={`${ti}-${mode}`} className="panel-in grid lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-edge">
        <div className="p-5">
          <p className="font-mono text-[10.5px] tracking-[0.22em] text-faint uppercase mb-3">目录结构</p>
          <pre className="font-mono text-[11.5px] leading-[1.8] text-[#b8c9d9] whitespace-pre overflow-x-auto">{tree}</pre>
          <p className="mt-4 text-[12px] leading-relaxed text-faint">
            <span className="text-amber">▸</span> {t.note}
          </p>
        </div>
        <div className="p-5">
          <p className="font-mono text-[10.5px] tracking-[0.22em] text-faint uppercase mb-3">Android.bp</p>
          <pre className="font-mono text-[11.5px] leading-[1.8] text-cyan/90 whitespace-pre overflow-x-auto">{bp}</pre>
          <p className="mt-4 font-mono text-[10.5px] tracking-[0.22em] text-faint uppercase mb-2">构建与启用</p>
          <pre className="font-mono text-[11.5px] leading-[1.8] text-droid/90 whitespace-pre overflow-x-auto">{cmds}</pre>
        </div>
      </div>
    </div>
  );
}

/* ================= avc decoder (interactive) ================= */

function AvcDecoder() {
  const [sel, setSel] = useState(0);
  const p = AVC_PARTS[sel];
  return (
    <div className="rounded-lg border border-edge bg-pane overflow-hidden">
      <div className="px-5 pt-5">
        <p className="font-mono text-[10.5px] tracking-[0.22em] text-faint uppercase mb-3">点击高亮片段，逐段拆解</p>
        <p className="font-mono text-[11.5px] sm:text-[12.5px] leading-[2.1] break-all">
          <span className="text-faint">avc: </span>
          {AVC_PARTS.map((part, i) => (
            <button
              key={part.seg}
              onClick={() => setSel(i)}
              className={`rounded px-1 py-0.5 mx-0.5 border transition-all duration-200 ${
                sel === i
                  ? `${part.cls} border-current bg-abyss`
                  : "text-[#8ba0b5] border-transparent hover:text-ink hover:border-edge"
              }`}
            >
              {part.seg}
            </button>
          ))}
          <span className="text-faint"> permissive=0</span>
        </p>
      </div>
      <div key={sel} className="panel-in px-5 py-5 mt-3 mx-5 mb-5 rounded-lg border border-edge bg-abyss/60">
        <div className="flex items-baseline gap-3">
          <span className={`font-mono text-[11px] ${p.cls}`}>{p.title}</span>
          <span className="h-px flex-1 bg-edge" aria-hidden />
        </div>
        <p className="mt-2 text-[13px] leading-[1.85] text-dim">{p.desc}</p>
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
                  className="w-full flex flex-col sm:flex-row sm:items-center gap-x-4 gap-y-1 px-5 py-3 text-left transition-colors duration-200 hover:bg-pane2/50 group"
                  aria-label={`复制路径 ${it.path}`}
                >
                  <code className={`font-mono text-[11.5px] shrink-0 transition-colors duration-200 break-all sm:w-[52%] ${on ? "text-droid" : "text-cyan/90"}`}>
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

/* ================= lesson 06 ================= */

export function Lesson06({
  onClose,
  onNavigate,
  prev,
}: {
  onClose: () => void;
  onNavigate?: (id: string) => void;
  prev?: import("./data").Stage;
}) {
  const stage = STAGES[5];
  return (
    <LessonShell
      stage={stage}
      sections={SECTIONS}
      checkKey="aosp-lesson06-checks"
      checks={CHECKS}
      prev={prev}
      onClose={onClose}
      onNavigate={onNavigate}
      chips={
        <>
          <Chip tone="green">⏱ 持续进行</Chip>
          <Chip tone="plain">难度 · 进阶 → 实战</Chip>
          <Chip tone="cyan">前置 · 阶段 05 通关</Chip>
          <Chip tone="amber">产出 · 定制镜像 × 上游 Patch</Chip>
        </>
      }
    >
      {({ checks, toggle }) => (
        <>
          {/* 6.1 goals */}
          <section id="l6-goals" className="scroll-mt-10">
            <SectionHead no="6.1" title="学习目标" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              前五章把系统读懂了，这一章要让它<span className="text-ink font-medium">变成你的作品</span>
              ：从一层资源覆盖开始，逐步加码到整机镜像与上游提交——这也是判断「会用 AOSP」和「掌握 AOSP」的分水岭。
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

          {/* 6.2 ladder */}
          <section id="l6-ladder" className="scroll-mt-10">
            <SectionHead no="6.2" title="定制路线：由轻到重" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              定制不是只有一条路。先看清四个档位的<span className="text-ink font-medium">代价与能力</span>
              ，再选当前需求最轻的那一档——重量级手段只留给真正需要它的场景。
            </p>
            <div className="space-y-3.5">
              {LADDER.map((l) => (
                <div key={l.name} className="group rounded-lg border border-edge bg-pane p-5 transition-all duration-300 hover:border-amber/40 hover:-translate-y-[2px]">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                    <span className="font-display font-bold text-[15.5px] text-ink">{l.name}</span>
                    <span className={`font-mono text-[10.5px] px-2 py-0.5 rounded border border-edge ${l.riskCls}`}>{l.risk}</span>
                    {/* weight meter */}
                    <span className="ml-auto flex items-center gap-1" aria-label={`定制重量 ${l.weight} / 4`}>
                      {[0, 1, 2, 3].map((i) => (
                        <span
                          key={i}
                          className={`w-2.5 h-3.5 rounded-[2px] transition-colors duration-300 ${
                            i < l.weight ? (l.weight >= 4 ? "bg-rose" : l.weight === 3 ? "bg-amber" : "bg-droid") : "bg-edge"
                          }`}
                        />
                      ))}
                    </span>
                  </div>
                  <p className="mt-3 text-[13px] leading-relaxed text-dim">{l.desc}</p>
                  <p className="mt-2.5 font-mono text-[11px] text-faint">
                    <span className="text-cyan">适用</span> · {l.when}
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* 6.3 rro */}
          <section id="l6-rro" className="scroll-mt-10">
            <SectionHead no="6.3" title="RRO 与资源覆盖" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              Runtime Resource Overlay 是最优雅的定制手段：一个独立 APK 声明「我覆盖谁的哪个资源」，系统资源管理器在查找时
              <span className="text-ink font-medium">自动重定向</span>。下面的配方工坊会随你的选择实时生成目录、Android.bp 与启用命令。
            </p>
            <OverlayRecipe />
            <div className="mt-5">
              <Callout tone="tip" title="覆盖优先级链">
                资源查找按 <span className="font-mono text-[12.5px] text-droid">product → vendor → system</span>{" "}
                的分区顺序叠加，同分区内再比 RRO 优先级。想验证当前生效值：adb shell cmd overlay list{" "}
                <span className="font-mono text-[12.5px] text-cyan">&lt;targetPackage&gt;</span>。
              </Callout>
            </div>
          </section>

          {/* 6.4 product */}
          <section id="l6-product" className="scroll-mt-10">
            <SectionHead no="6.4" title="产品与设备树" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              一台设备的「配置身份」由 device/ 下三件套定义。lunch 选中的产品名，最终就是沿着这条 makefile
              链路把属性、包列表、分区布局拼成镜像的：
            </p>
            <SpecTable
              head={["文件", "回答的问题", "典型内容"]}
              rows={[
                ["BoardConfig.mk", "硬件长什么样", "分区表、内核路径、SEPolicy 目录"],
                ["device.mk", "系统里装什么", "PRODUCT_PACKAGES、预置 APK、驱动模块"],
                ["<product>.mk", "产品叫什么", "继承 aosp_base、品牌属性、覆盖配置"],
              ]}
            />
            <div className="mt-5 space-y-5">
              <CodeBlock
                title="makefile · 预装一个应用 + 加一条默认属性"
                code={`# vendor/myrom/products/myrom_phone.mk\n$(call inherit-product, device/google/cuttlefish/aosp_cf.mk)\n\nPRODUCT_NAME := myrom_phone\nPRODUCT_BRAND := MyROM\n\nPRODUCT_PACKAGES += \\
    MyWallpaperPicker\n
PRODUCT_SYSTEM_PROPERTIES += ro.myrom.version=1.0`}
                note="改完 m myrom_phone 即可出整包；增删应用永远走 makefile，别手塞 system.img"
              />
              <Callout tone="note" title="cuttlefish 是最好的实验田">
                device/google/cuttlefish 是官方维护的虚拟设备：配置完整、随主线更新、不用解锁真机。
                所有产品配置的练习都建议先在这里跑通，再搬到真机设备树。
              </Callout>
            </div>
          </section>

          {/* 6.5 selinux */}
          <section id="l6-selinux" className="scroll-mt-10">
            <SectionHead no="6.5" title="SELinux 策略实战" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              第二章那个 hello_demo 服务大概率会被 SELinux 拦下来——这不是 bug，而是 Android 的安全骨架在正常工作。
              学会读下面这条日志，就拿到了排障的钥匙：
            </p>
            <AvcDecoder />
            <div className="mt-5 space-y-5">
              <CodeBlock
                title="terminal · 从 denied 到放行的标准动线"
                code={`adb shell dmesg | grep avc | tail            # 1) 抓最近的拒绝记录\nadb shell logcat | grep -i "avc: denied"     #    或走 logcat 通道\n\n# 2) 生成策略雏形（别直接照抄，逐条审）\ndmesg | audit2allow -p policy\n\n# 3) 最小化后写进 vendor 策略\ndevice/<oem>/sepolicy/hello_demo.te:\n  allow hello_demo system_data_file:file { read open getattr };`}
                note="写规则前先问自己：进程真的需要这个权限吗？多数时候答案是改标签而不是加 allow"
              />
              <Callout tone="warn" title="neverallow 是红线">
                构建系统会在编译期用 neverallow 反向校验你的策略——触碰红线直接构建失败，
                <span className="font-mono text-[12.5px] text-amber"> 不存在「先编过去再说」</span>。
                这正是 Treble 保证 vendor 策略不越界的机制。
              </Callout>
            </div>
          </section>

          {/* 6.6 ota */}
          <section id="l6-ota" className="scroll-mt-10">
            <SectionHead no="6.6" title="OTA 与 A/B 升级" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              A/B 设备上永远有「当前槽」与「备用槽」：升级时 update_engine 把 payload 写进备用槽，校验通过才标记启动——
              <span className="text-ink font-medium">失败自动回滚</span>，这是无缝升级的底气。
            </p>
            <SpecTable head={["包类型", "机制", "特点"]} rows={OTA_ROWS} />
            <div className="mt-5 space-y-5">
              <CodeBlock
                title="terminal · 生成 OTA 包并升级"
                code={`# 1) 先拿 target_files（一切 OTA 的原料）\nm target-files-package\n\n# 2) 全量包：testkey 签名即可在模拟器 / 解锁设备验证\nota_from_target_files -k build/make/target/product/security/testkey \\\n  out/.../aosp_arm64-target_files-*.zip full-ota.zip\n\n# 3) 增量包：需要「旧版 → 新版」两份 target_files\nota_from_target_files -k ... --incremental_from old-target_files.zip \\\n  new-target_files.zip incr-ota.zip\n\n# 4) 升级：recovery sideload\nadb reboot recovery && adb sideload full-ota.zip`}
                note="模拟器上 fastboot update full-ota.zip 也可以走完 A/B 流程"
              />
              <Callout tone="note" title="签名不是形式">
                recovery 只认与设备信任链匹配的签名：模拟器与解锁设备用 testkey，量产必须切换到厂商私钥
                （build/make/target/product/security/ 里只有测试密钥）。
              </Callout>
            </div>
          </section>

          {/* 6.7 gerrit */}
          <section id="l6-gerrit" className="scroll-mt-10">
            <SectionHead no="6.7" title="上游贡献工作流" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              AOSP 不用 GitHub PR，走 Gerrit。一条提交从本地到主线要过五道关——
              <span className="text-ink font-medium">Change-Id</span> 是贯穿全程的身份证，让同一份改动可以反复修订而不新建评审。
            </p>
            <div className="rounded-lg border border-edge bg-pane p-5">
              <ol className="flex flex-col gap-0">
                {GERRIT_STEPS.map(([no, t, d], i) => (
                  <li key={no} className="relative flex gap-4 pb-5 last:pb-0">
                    {i < GERRIT_STEPS.length - 1 && (
                      <span className="absolute left-[13px] top-7 bottom-0 w-px bg-edge" aria-hidden />
                    )}
                    <span className="relative z-10 w-7 h-7 rounded-full border border-droid/40 bg-droid/[0.08] text-droid font-mono text-[11px] flex items-center justify-center shrink-0">
                      {no}
                    </span>
                    <span className="min-w-0 pt-0.5">
                      <span className="block font-display font-bold text-[14px] text-ink">{t}</span>
                      <span className="block mt-1 text-[12.5px] leading-relaxed text-dim">{d}</span>
                    </span>
                  </li>
                ))}
              </ol>
            </div>
            <div className="mt-5 space-y-5">
              <CodeBlock
                title="terminal · 一次标准提交"
                code={`repo start fix-typo-ams --frameworks/base\ncd frameworks/base && vim services/...\n\ngit add -A\ngit commit -s -m "am: fix typo in ActivityStarter"\n# 钩子自动追加: Change-Id: I0a1b2c3d...\n\nrepo upload .                # 推到 Gerrit，CI 随即开跑`}
                note="-s 加 Signed-off-by（DCO 要求）；Change-Id 缺失时 git commit --amend 可补"
              />
              <Callout tone="tip" title="先读规则再动手">
                提交前去对应仓库看 <span className="font-mono text-[12.5px] text-droid">OWNERS</span>{" "}
                与提交规范；小改动（typo、文档、简单 bugfix）是最容易被接受的敲门砖。
              </Callout>
            </div>
          </section>

          {/* 6.8 cts */}
          <section id="l6-cts" className="scroll-mt-10">
            <SectionHead no="6.8" title="CTS 与 VTS 验证" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              改完系统必须回答一个问题：「我还算不算 Android？」CTS 考应用兼容性，VTS 考 vendor 接口——
              Treble 世界里两者都是<span className="text-ink font-medium">硬性门槛</span>。
            </p>
            <div className="space-y-5">
              <CodeBlock
                title="terminal · 跑一个 CTS 模块"
                code={`lunch aosp_arm64-userdebug\nm -j$(nproc) cts                     # 编译测试套件（耗时可观）\n\ncts-tradefed run cts -m CtsAppTestCases\n# 结果：out/host/linux-x86/cts/android-cts/results/`}
              />
              <CodeBlock
                title="terminal · VTS：vendor 接口的守门员"
                code={`m -j$(nproc) vts\nvts-tradefed run vts -m VtsHalGraphicsComposerV2_1TargetTest`}
                note="动了 HAL 或 vendor 策略后，先过 VTS 再谈别的"
              />
            </div>
          </section>

          {/* 6.9 src */}
          <section id="l6-src" className="scroll-mt-10">
            <SectionHead no="6.9" title="源码索引（点按复制）" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              定制与贡献的全部入口，按主题分四组。这一组路径你会在整个职业生涯里反复回来：
            </p>
            <SrcIndex />
          </section>

          {/* 6.10 checks */}
          <section id="l6-checks" className="scroll-mt-10">
            <SectionHead no="6.10" title="阶段验收清单" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              六项全部点亮，六个阶段就此通关。这份清单没有「下一章」——前面是你的作品：
            </p>
            <Checklist
              items={CHECKS}
              state={checks}
              toggle={toggle}
              milestone="M-06"
              completeMsg="全部六阶段通关。AOSP 的地图已经画完——剩下的路，去源码里走。"
            />
          </section>

          {/* 6.11 faq */}
          <section id="l6-faq" className="scroll-mt-10">
            <SectionHead no="6.11" title="常见坑与排障" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              定制阶段的坑集中在「没生效」和「过不了校验」两类，五个高频场景：
            </p>
            <FaqList faqs={FAQS} />
          </section>
        </>
      )}
    </LessonShell>
  );
}
