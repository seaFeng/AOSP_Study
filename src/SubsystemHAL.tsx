import { useEffect, useState } from "react";
import type { Stage } from "./data";
import type { Check, Faq, LessonSection } from "./lessonKit";
import { Callout, Checklist, FaqList, LessonShell, SectionHead, SpecTable } from "./lessonKit";
import { Chip, CodeBlock, useReducedMotion } from "./lib";

const SUB_STAGE: Stage = {
  id: "sub-hal", no: "06", title: "HAL 与 Treble", en: "Hardware Abstraction · Deep Dive", hours: "", tone: "amber",
  goal: "Project Treble 在框架与硬件之间划了一条冻结的边界线：HAL 独立成进程，经 HIDL/AIDL 对话。本篇用架构对比器、接口解码器与 HAL 调用旅程，把这条线讲透。",
  modules: [],
};

const SECTIONS: LessonSection[] = [
  { id: "hl-position", no: "T-01", title: "全景定位" },
  { id: "hl-treble", no: "T-02", title: "Treble 前后：边界线的诞生" },
  { id: "hl-hidl", no: "T-03", title: "HIDL 接口语法解码" },
  { id: "hl-trip", no: "T-04", title: "一次 HAL 调用的旅程" },
  { id: "hl-modes", no: "T-05", title: "Passthrough 与 Binderized" },
  { id: "hl-vndk", no: "T-06", title: "VNDK 与 vintf" },
  { id: "hl-aidl", no: "T-07", title: "AIDL HAL：新标准" },
  { id: "hl-src", no: "T-08", title: "源码索引（点按复制）" },
  { id: "hl-debug", no: "T-09", title: "调试武器库" },
  { id: "hl-checks", no: "T-10", title: "实践清单" },
  { id: "hl-faq", no: "T-11", title: "常见坑与排障" },
];

const HAL_ROLES = [
  ["hardware/interfaces/", "契约书：所有 HAL 接口的 .hal / .aidl 定义，双方共同签署"],
  ["vendor/<oem>/", "干活的人：厂商的接口实现与驱动胶水"],
  ["hwservicemanager", "黄页：HAL 服务的注册表，框架按名取号"],
] as const;

type Era = "before" | "after";
const ERAS: Record<Era, { title: string; layers: { name: string; zone: string }[]; pains: string[] }> = {
  before: {
    title: "Android 7.x 及以前",
    layers: [
      { name: "Apps", zone: "系统分区" },
      { name: "Java Framework", zone: "系统分区" },
      { name: "Native 库 + JNI", zone: "系统分区" },
      { name: "HAL（编进框架的 .so）", zone: "缠在一起" },
      { name: "Kernel 驱动", zone: "厂商" },
    ],
    pains: [
      "HAL 以库的形式被 framework 直接 dlopen，接口没有冻结",
      "每次 Android 大版本升级，厂商必须重写全部 HAL 适配层",
      "碎片化的根源：升级周期以「年」计",
    ],
  },
  after: {
    title: "Android 8.0+（Treble）",
    layers: [
      { name: "Apps", zone: "系统分区" },
      { name: "Java Framework", zone: "系统分区" },
      { name: "System Interface（冻结）", zone: "Treble 边界" },
      { name: "HAL 独立进程（HIDL/AIDL）", zone: "vendor 分区" },
      { name: "Kernel 驱动", zone: "厂商" },
    ],
    pains: [
      "HAL 跑在独立进程，经 hwbinder 通信",
      "Vendor Interface 冻结：系统升级不动 vendor 分区",
      "厂商只需跟进自己的 HAL，升级周期缩短到「月」级",
    ],
  },
};

const HIDL_TOKENS = [
  { id: "pkg", seg: "package android.hardware.light@2.0;", cls: "text-cyan", title: "包名与版本", desc: "android.hardware.light 是接口族，@2.0 是版本号——版本只能加方法，不能改签名，这是 Treble 的兼容契约。" },
  { id: "iface", seg: "interface ILight {", cls: "text-amber", title: "接口声明", desc: "生成后对应 ILight（接口）、BpHwLight（客户端代理）、BnHwLight（服务端骨架）三件套，与 AIDL 思路同构。" },
  { id: "method", seg: "setLight(LightState state) => (Status status);", cls: "text-droid", title: "方法与返回", desc: "=> 右边是同步返回值。vec<T> 是向量、hidl_string 是字符串——HIDL 自有类型系统，跨进程零歧义。" },
  { id: "cb", seg: "registerCallback(ILightCallback cb);", cls: "text-rose", title: "回调：反向通道", desc: "参数里传接口 = 客户端也开一个服务端。硬件事件（电量变化、指纹触摸）就沿回调逆流而上。" },
  { id: "oneway", seg: "oneway notify(LightState state);", cls: "text-amber", title: "oneway 异步", desc: "只发不等：驱动把请求塞进 HAL 队列即返回。高频上报类接口大量使用，代价是无返回值。" },
] as const;
const HIDL_LINES: string[] = [
  "package android.hardware.light@2.0;",
  "",
  "interface ILight {",
  "    setLight(LightState state) => (Status status);",
  "    registerCallback(ILightCallback cb);",
  "    oneway notify(LightState state);",
  "};",
];
const LINE_TOKEN: Record<number, string> = { 0: "pkg", 2: "iface", 3: "method", 4: "cb", 5: "oneway" };

type TripStep = { name: string; badge: string; badgeCls: string; desc: string; code: string };
const TRIP: TripStep[] = [
  { name: "init 拉起 HAL 进程", badge: "init", badgeCls: "text-droid border-droid/40 bg-droid/[0.08]", desc: "vendor 的 .rc 声明服务，init fork 出 HAL 守护进程——它和应用、framework 完全隔离。", code: "vendor/<oem>/.../android.hardware.light-service.rc" },
  { name: "HAL 注册实现", badge: "HAL 进程", badgeCls: "text-amber border-amber/40 bg-amber/[0.08]", desc: "进程加载厂商 .so，实例化 Light 类继承 BnHwLight 骨架，准备接客。", code: "hardware/interfaces/light/2.0/default/Light.cpp" },
  { name: "注册进黄页", badge: "hwservicemanager", badgeCls: "text-cyan border-cyan/40 bg-cyan/[0.08]", desc: "registerAsService 把「接口名+实例名 → 句柄」登记进 hwservicemanager，selinux 审查谁有权登记。", code: "hidl/Light.cpp · registerAsService()" },
  { name: "框架按名查找", badge: "system_server", badgeCls: "text-rose border-rose/40 bg-rose/[0.08]", desc: "LightsManager 启动时 getService(\"default\")，拿到一个跨进程句柄。", code: "frameworks/base/services/.../LightsManager" },
  { name: "代理包装", badge: "system_server", badgeCls: "text-rose border-rose/40 bg-rose/[0.08]", desc: "asInterface 判断本地/远程，跨进程则包装成 BpHwLight 代理——调用语法与本地无异。", code: "BpHwLight（HIDL 生成）" },
  { name: "hwbinder 过内核", badge: "hwbinder", badgeCls: "text-droid border-droid/40 bg-droid/[0.08]", desc: "一次 ioctl 进驱动：路由、线程唤醒、一次拷贝——与 binder 同源，走独立设备节点。", code: "/dev/hwbinder · drivers/android/binder.c" },
  { name: "写硬件寄存器", badge: "HAL 进程", badgeCls: "text-amber border-amber/40 bg-amber/[0.08]", desc: "onTransact 路由到 Light::setLight，经内核接口点亮 LED——光，终于亮了。", code: "Light.cpp · setLight()" },
];

const MODE_ROWS = [
  ["部署形态", "HAL 库被框架 dlopen 进自己进程", "HAL 独立守护进程，经 hwbinder 对话"],
  ["隔离性", "崩溃会拖垮宿主进程", "进程级隔离，崩溃只影响自己（可被 init 重启）"],
  ["性能", "本地函数调用，零 IPC", "一次 IPC 开销，高频路径需权衡"],
  ["权限", "继承宿主进程权限", "独立 sepolicy 域，最小权限"],
  ["适用", "camera mapper 等零拷贝场景", "绝大多数 HAL 的默认选择"],
] as const;

const VNDK_CARDS = [
  ["VNDK 库快照", "每个 Android 版本冻结一份 system 库副本供 vendor 使用——vendor 永远调用「自己出厂那版」的库"],
  ["vendor manifest", "vendor 分区自报家门：我实现了哪些 HAL、哪些接口版本"],
  ["compatibility matrix", "框架的采购清单：我要求哪些 HAL、什么版本起步"],
  ["开机对账", "启动时 vintf 拿清单对账：不匹配直接拒绝启动——宁可不开机，不跑残缺系统"],
] as const;

const AIDL_VS = [
  ["语言统一", "HAL 也写 .aidl，与应用侧 AIDL 同一工具链"],
  ["结构化错误", "EX_* 异常码 + Status，错误语义跨语言一致"],
  ["NDK 后端", "纯 C 后端让嵌入式 HAL 摆脱 libhidlbase 的 C++ 依赖"],
  ["迁移现状", "Android 11 起新 HAL 强制 AIDL；HIDL 进入维护模式，只修不增"],
] as const;

type SrcItem = { path: string; note: string };
const SRC_INDEX: { group: string; items: SrcItem[] }[] = [
  { group: "接口契约", items: [
    { path: "hardware/interfaces/", note: "全部 HAL 接口定义（.hal 与 .aidl）" },
    { path: "hardware/interfaces/light/2.0/", note: "经典 HIDL 示例：ILight" },
    { path: "hardware/interfaces/light/aidl/", note: "AIDL 版 light 接口" },
  ]},
  { group: "HAL 运行时", items: [
    { path: "system/libhidl/", note: "libhidlbase：HIDL 的 C++ 运行时" },
    { path: "system/hwservicemanager/", note: "HAL 服务注册表" },
    { path: "hardware/libhardware/", note: "旧式 HAL 头文件（legacy）" },
  ]},
  { group: "注册与验证", items: [
    { path: "system/libvintf/", note: "vintf：manifest 与兼容性矩阵对账" },
    { path: "system/libhidl/transport/", note: "hwbinder 传输层" },
  ]},
  { group: "参考实现", items: [
    { path: "hardware/interfaces/*/default/", note: "各接口的默认实现（模拟器可用）" },
    { path: "device/generic/goldfish/", note: "模拟器 HAL 全家桶" },
  ]},
];

const FAQS: Faq[] = [
  { q: "HIDL 和 AIDL 什么关系？会共存多久？", a: "AIDL 是继任者：Android 11 起新增 HAL 必须用 AIDL，HIDL 只维护不新增。老接口的 HIDL 版本长期存在（vendor 兼容性承诺），但读新代码时直接看 .aidl 即可。" },
  { q: "接口升级时厂商旧实现还能用吗？", a: "能，这正是版本化的意义：@2.1 只允许在 @2.0 基础上加方法。框架调用 2.1 新方法前会先探测实现支持的版本，不支持就降级走老路径。" },
  { q: "lshal 里看不到我的 HAL 服务？", a: "三步自查：进程起没起（init.svc.<name>）；registerAsService 调没调、返回是不是 ok；sepolicy 是否允许该域 hwservicemanager_add。三者缺一，服务就「存在但不可见」。" },
  { q: "自定义 HAL 的 sepolicy 要写哪些？", a: "四件套：给可执行文件打域标签（file_contexts）；域自身规则（<hal>.te：binder_use、hwservice 注册）；hwservice_contexts 登记服务名；客户端域的 hwbinder_call 授权。少一条就是一屏 denied。" },
  { q: "HAL 进程崩溃了，调用方会怎样？", a: "Binderized 模式下调用方收到 DEAD_OBJECT——框架层（如 LightsManager）通常有重试或降级逻辑，init 则按 .rc 策略重启 HAL 进程。这就是 Treble 进程隔离的价值：一个指纹 HAL 崩了，系统界面纹丝不动。" },
];

const CHECKS: Check[] = [
  { id: "c1", text: "画出 Treble 前后的分层对比，指出冻结的边界在哪" },
  { id: "c2", text: "读一段 ILight.hal，说清版本号与 oneway 的含义" },
  { id: "c3", text: "追踪一次 setLight 调用，标出三次进程边界" },
  { id: "c4", text: "解释 VNDK 库快照如何解决「vendor 依赖漂移」" },
  { id: "c5", text: "用 lshal + vintf 对账命令勘查真实设备" },
  { id: "c6", text: "让一个自定义 vendor HAL 出现在 lshal 列表里" },
];

function EraSwitch() {
  const [era, setEra] = useState<Era>("before");
  const e = ERAS[era];
  return (
    <div className="rounded-lg border border-edge bg-pane overflow-hidden">
      <div className="px-5 py-4 border-b border-edge bg-pane2/50 flex flex-wrap items-center gap-2">
        <span className="font-mono text-[10.5px] tracking-[0.2em] text-faint uppercase mr-1">时代</span>
        {(["before", "after"] as Era[]).map((x) => (
          <button key={x} onClick={() => setEra(x)} className={`font-mono text-[12px] px-3 py-1.5 rounded border transition-all duration-200 ${era === x ? "border-droid/50 bg-droid/[0.1] text-droid" : "border-edge text-faint hover:text-dim hover:border-edge2"}`}>{ERAS[x].title}</button>
        ))}
      </div>
      <div key={era} className="panel-in p-5 grid sm:grid-cols-[1fr_280px] gap-6">
        <div className="space-y-2">
          {e.layers.map((l) => {
            const isBorder = l.zone === "Treble 边界";
            const tangle = l.zone === "缠在一起";
            return (
              <div key={l.name}>
                {isBorder && (
                  <div className="flex items-center gap-3 my-1">
                    <span className="h-px flex-1 bg-droid/60" />
                    <span className="font-mono text-[10px] tracking-[0.2em] text-droid uppercase">冻结的 Vendor Interface</span>
                    <span className="h-px flex-1 bg-droid/60" />
                  </div>
                )}
                <div className={`flex items-center justify-between rounded-lg border px-4 py-3 transition-colors duration-300 ${tangle ? "border-rose/50 bg-rose/[0.06]" : isBorder ? "border-droid/50 bg-droid/[0.06]" : "border-edge bg-abyss/60"}`}>
                  <span className={`font-mono text-[12.5px] ${tangle ? "text-rose" : "text-ink"}`}>{l.name}</span>
                  <span className={`font-mono text-[10px] ${tangle ? "text-rose/80" : "text-faint"}`}>{l.zone}</span>
                </div>
              </div>
            );
          })}
        </div>
        <div>
          <p className="font-mono text-[10.5px] tracking-[0.22em] text-faint uppercase mb-3">{era === "before" ? "时代痛点" : "Treble 三变"}</p>
          <ul className="space-y-2.5">
            {e.pains.map((p) => (
              <li key={p} className="flex gap-3 text-[12.5px] leading-relaxed text-dim">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" className={`mt-[2px] shrink-0 ${era === "before" ? "text-rose" : "text-droid"}`}>
                  <path d="M5 12h14m-6-6 6 6-6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                {p}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

function HidlDecoder() {
  const [sel, setSel] = useState<string>("pkg");
  const t = HIDL_TOKENS.find((x) => x.id === sel) ?? HIDL_TOKENS[0];
  return (
    <div className="rounded-lg border border-edge bg-pane overflow-hidden">
      <div className="px-5 pt-5">
        <p className="font-mono text-[10.5px] tracking-[0.22em] text-faint uppercase mb-3">ILight.hal 节选 · 点击代码行解码</p>
        <pre className="font-mono text-[12px] sm:text-[12.5px] leading-[2.1]">
          {HIDL_LINES.map((line, i) => {
            const tokId = LINE_TOKEN[i];
            if (!tokId) return <div key={i} className="text-faint select-none">{line || " "}</div>;
            const tok = HIDL_TOKENS.find((x) => x.id === tokId)!;
            const on = sel === tokId;
            return (
              <div key={i}>
                <button onClick={() => setSel(tokId)} className={`rounded px-1.5 py-0.5 border transition-all duration-200 text-left ${on ? `${tok.cls} border-current bg-abyss` : "text-[color:var(--c-tokentext)] border-transparent hover:text-ink hover:border-edge"}`}>
                  {line}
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

function TripPlayer() {
  const reduced = useReducedMotion();
  const [cur, setCur] = useState(0);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (!playing) return;
    if (cur >= TRIP.length - 1) { setPlaying(false); return; }
    const t = window.setTimeout(() => setCur((c) => c + 1), 1600);
    return () => window.clearTimeout(t);
  }, [playing, cur]);
  const play = () => {
    if (reduced) { setCur(TRIP.length - 1); return; }
    setCur(0);
    setPlaying(true);
  };
  const s = TRIP[cur];
  return (
    <div className="rounded-lg border border-edge bg-pane overflow-hidden">
      <div className="flex items-center justify-between px-5 h-12 border-b border-edge bg-pane2/60">
        <span className="font-mono text-[11.5px] text-dim"><span className="text-droid">$</span> hal-call --follow setLight</span>
        <div className="flex items-center gap-2">
          {playing && <span className="hidden sm:flex items-center gap-1.5 font-mono text-[10.5px] text-amber"><span className="live-dot inline-block w-1.5 h-1.5 rounded-full bg-amber" />跟踪中</span>}
          <button onClick={play} className="font-mono text-[11.5px] px-3 py-1.5 rounded border border-droid/40 bg-droid/[0.08] text-droid hover:bg-droid/[0.15] transition-colors duration-200 flex items-center gap-1.5">
            <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15l13-7.5L7 4.5Z" /></svg>
            {reduced ? "直接到终点" : cur === TRIP.length - 1 && !playing ? "重新跟踪" : "跟踪一次点灯"}
          </button>
        </div>
      </div>
      <div className="grid lg:grid-cols-[310px_1fr]">
        <div className="border-b lg:border-b-0 lg:border-r border-edge p-4">
          <ol className="relative">
            <span className="absolute left-[9px] top-2 bottom-2 w-px bg-edge" aria-hidden />
            {TRIP.map((j, i) => {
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
            <span className="font-mono text-[11px] text-faint">站点 {cur + 1} / {TRIP.length}</span>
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

export function SubsystemHAL({ onClose }: { onClose: () => void }) {
  return (
    <LessonShell stage={SUB_STAGE} kicker="Subsystem Deep Dive · 06 / 08 HAL 与 Treble" bigLabel="S6" sections={SECTIONS} checkKey="aosp-subsystem-hal-checks" checks={CHECKS} onClose={onClose}
      chips={<><Chip tone="amber">角色 · 框架与硬件的边界</Chip><Chip tone="plain">HIDL / AIDL</Chip><Chip tone="cyan">主源 · hardware/interfaces</Chip><Chip tone="green">联动 · 阶段 06 定制与贡献</Chip></>}
    >
      {({ checks, toggle }) => (
        <>
          <section id="hl-position" className="scroll-mt-10">
            <SectionHead no="T-01" title="全景定位" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">框架想点一盏灯、读一次指纹、拍一张照片，都不能直接碰驱动——必须经 HAL 这道闸门。闸门由三个角色组成：</p>
            <div className="grid sm:grid-cols-3 gap-3.5">
              {HAL_ROLES.map(([t, d]) => (
                <div key={t} className="group rounded-lg border border-edge bg-pane p-5 transition-all duration-300 hover:border-amber/40 hover:-translate-y-[2px]">
                  <p className="font-display font-bold text-[13.5px] text-ink font-mono">{t}</p>
                  <p className="mt-2.5 text-[12.5px] leading-relaxed text-dim">{d}</p>
                </div>
              ))}
            </div>
            <div className="mt-5">
              <Callout tone="note" title="为什么不直接用 Linux 驱动接口？">Linux 驱动接口（ioctl 号、sysfs 格式）没有稳定性承诺，内核一升级就可能变。HAL 在中间立了一份<span className="text-ink font-medium">双方签字的契约</span>：框架只认契约，厂商随便换实现。</Callout>
            </div>
          </section>

          <section id="hl-treble" className="scroll-mt-10">
            <SectionHead no="T-02" title="Treble 前后：边界线的诞生" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">Android 8.0 的 Project Treble 只做了一件事：在系统分区与 vendor 分区之间划一条<span className="text-ink font-medium">冻结的线</span>。切换两个时代对比：</p>
            <EraSwitch />
          </section>

          <section id="hl-hidl" className="scroll-mt-10">
            <SectionHead no="T-03" title="HIDL 接口语法解码" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">以经典的 ILight 为例，点击代码行逐段解码：</p>
            <HidlDecoder />
            <div className="mt-5">
              <Callout tone="tip" title="接口哈希防篡改">每个 HIDL 接口有一个由签名生成的哈希（hidl-gen -Lhash）。框架加载实现时比对哈希——厂商偷改接口签名会被当场识破。</Callout>
            </div>
          </section>

          <section id="hl-trip" className="scroll-mt-10">
            <SectionHead no="T-04" title="一次 HAL 调用的旅程" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">「打开通知灯」这个动作要穿过三个进程边界、七个站点：</p>
            <TripPlayer />
          </section>

          <section id="hl-modes" className="scroll-mt-10">
            <SectionHead no="T-05" title="Passthrough 与 Binderized" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">同一个 HAL 接口有两种加载姿势：</p>
            <SpecTable head={["维度", "Passthrough（直通）", "Binderized（进程化）"]} rows={MODE_ROWS} />
            <div className="mt-5">
              <Callout tone="note" title="camera mapper 的特例">相机 Buffer 要在 framework 与 HAL 间零拷贝共享，走 Binderized 的序列化会白白多一次拷贝——这类路径故意选择 Passthrough，是规则之外的精明例外。</Callout>
            </div>
          </section>

          <section id="hl-vndk" className="scroll-mt-10">
            <SectionHead no="T-06" title="VNDK 与 vintf" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">光有接口冻结还不够：vendor 代码引用的 system 库也会变。VNDK 与 vintf 补上了这两块拼图：</p>
            <div className="grid sm:grid-cols-2 gap-3.5">
              {VNDK_CARDS.map(([t, d]) => (
                <div key={t} className="rounded-lg border border-edge bg-pane p-5 transition-all duration-300 hover:border-droid/40 hover:-translate-y-[2px]">
                  <p className="font-display font-bold text-[14.5px] text-ink">{t}</p>
                  <p className="mt-2.5 text-[12.5px] leading-relaxed text-dim">{d}</p>
                </div>
              ))}
            </div>
            <div className="mt-5">
              <CodeBlock title="terminal · 查看对账现场" code={`adb shell vintf check                    # 手动触发兼容性检查\nadb shell lshal --types=r                # 已注册 HAL 服务一览\ncat /vendor/etc/vintf/manifest.xml       # vendor 的自报家门`} />
            </div>
          </section>

          <section id="hl-aidl" className="scroll-mt-10">
            <SectionHead no="T-07" title="AIDL HAL：新标准" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">Android 11 起，HAL 接口全面转向 AIDL：</p>
            <div className="grid sm:grid-cols-2 gap-3.5">
              {AIDL_VS.map(([t, d]) => (
                <div key={t} className="rounded-lg border border-edge bg-pane p-5 transition-all duration-300 hover:border-cyan/40 hover:-translate-y-[2px]">
                  <p className="font-display font-bold text-[14.5px] text-ink">{t}</p>
                  <p className="mt-2.5 text-[12.5px] leading-relaxed text-dim">{d}</p>
                </div>
              ))}
            </div>
            <div className="mt-5">
              <CodeBlock
                title="aidl · hardware/interfaces/light/aidl/ILight.aidl"
                code={`package android.hardware.light;\n\n@VintfStability                      // ← 标记为 vendor 接口\ninterface ILight {\n    void setLights(in HwLightState[] lights);\n    HwLightState[] getLights();\n}`}
                note="看到 @VintfStability 就是 HAL 接口；目录里的 .aidl 后缀路径也是识别标志"
              />
            </div>
          </section>

          <section id="hl-src" className="scroll-mt-10">
            <SectionHead no="T-08" title="源码索引（点按复制）" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">四组入口：</p>
            <SrcIndex />
          </section>

          <section id="hl-debug" className="scroll-mt-10">
            <SectionHead no="T-09" title="调试武器库" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">三件武器：</p>
            <div className="space-y-5">
              <CodeBlock title="武器 1 · lshal 普查" code={`adb shell lshal                          # 全部已注册 HAL 服务\nadb shell lshal --types=p                # 只看 passthrough\nadb shell lshal debug android.hardware.light@2.0::ILight/default`} />
              <CodeBlock title="武器 2 · 进程与状态" code={`adb shell ps -A | grep -E "light|vendor"\nadb shell getprop init.svc.vendor.light-default`} />
              <CodeBlock title="武器 3 · 接口指纹" code={`hidl-gen -Lhash -r android.hardware:hardware/interfaces \\\n  android.hardware.light@2.0\n# 输出接口哈希：与 lshal 里的 hash 对照可验实现真伪`} />
            </div>
          </section>

          <section id="hl-checks" className="scroll-mt-10">
            <SectionHead no="T-10" title="实践清单" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">六项全部点亮即视为吃透本子系统：</p>
            <Checklist items={CHECKS} state={checks} toggle={toggle} milestone="HL" completeMsg="HAL 与 Treble 深度篇通关。边界线已看清——去阶段 06 亲手写一个 vendor 定制。" />
          </section>

          <section id="hl-faq" className="scroll-mt-10">
            <SectionHead no="T-11" title="常见坑与排障" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">HAL 的问题集中在「看不见」与「过不了校验」：</p>
            <FaqList faqs={FAQS} />
          </section>
        </>
      )}
    </LessonShell>
  );
}
