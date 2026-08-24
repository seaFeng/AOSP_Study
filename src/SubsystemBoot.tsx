import { useEffect, useState } from "react";
import type { Stage } from "./data";
import type { Check, Faq, LessonSection } from "./lessonKit";
import { Callout, Checklist, FaqList, LessonShell, SectionHead, SpecTable } from "./lessonKit";
import { Chip, CodeBlock, useReducedMotion } from "./lib";

/* ================= data ================= */

const SUB_STAGE: Stage = {
  id: "sub-boot",
  no: "01",
  title: "启动系统",
  en: "Init & Boot · Deep Dive",
  hours: "",
  tone: "green",
  goal: "init 是用户态世界的 PID 1：它解析 rc 剧本、托管属性系统、监管所有原生服务。本篇把它的主循环、语法、状态机与验证启动链逐一拆开，与阶段 02 互为表里。",
  modules: [],
};

const SECTIONS: LessonSection[] = [
  { id: "sb-position", no: "B-01", title: "全景定位" },
  { id: "sb-loop", no: "B-02", title: "init 主循环" },
  { id: "sb-rc", no: "B-03", title: "rc 脚本语法解码" },
  { id: "sb-property", no: "B-04", title: "属性系统" },
  { id: "sb-service", no: "B-05", title: "服务生命周期" },
  { id: "sb-events", no: "B-06", title: "启动事件链" },
  { id: "sb-verify", no: "B-07", title: "验证启动链" },
  { id: "sb-src", no: "B-08", title: "源码索引（点按复制）" },
  { id: "sb-debug", no: "B-09", title: "调试武器库" },
  { id: "sb-checks", no: "B-10", title: "实践清单" },
  { id: "sb-faq", no: "B-11", title: "常见坑与排障" },
];

const THREE_JOBS = [
  ["解析剧本", "把 init.rc 与所有 import 的子脚本，解析成「触发器 → 命令队列」与「服务清单」两张表"],
  ["托管属性", "独占属性写入权：所有 setprop 都要经它的 property_service 审查后落盘，再广播给监听者"],
  ["监管进程", "fork 出每一个原生服务，SIGCHLD 收尸，按 restart_period / critical 策略决定复活还是放弃"],
] as const;

const LOOP_STEPS = [
  {
    fn: "LoadBootScripts()",
    title: "加载剧本",
    desc: "解析 init.rc，沿 import 展开全部子脚本，生成动作表（on 触发器）与服务表（service 声明）。只在启动时执行一次。",
    code: "system/core/init/init.cpp",
  },
  {
    fn: "ExecuteOneCommand()",
    title: "弹出一条命令",
    desc: "所有被触发的命令进入同一条全局队列，逐条串行执行——init 从不并发跑命令，这是读懂启动顺序的钥匙。",
    code: "system/core/init/builtins.cpp",
  },
  {
    fn: "epoll_wait()",
    title: "休眠监听",
    desc: "队列空了就阻塞在 epoll 上，等三路事件：属性写入、子进程退出（signalfd）、按键组合（keychord）。",
    code: "system/core/init/init.cpp",
  },
  {
    fn: "ReapAnyOutstandingChildren()",
    title: "收割子进程",
    desc: "SIGCHLD 到达后回收僵尸进程，把退出码记入服务的 Service 对象，为重启决策提供依据。",
    code: "system/core/init/service.cpp",
  },
  {
    fn: "RestartProcesses()",
    title: "重启定时器",
    desc: "扫描处于 restarting 的服务，超过 restart_period 的立即 fork 重生，然后回到第 2 步——循环永不退出。",
    code: "system/core/init/active_services.cpp",
  },
] as const;

type RcToken = { id: string; seg: string; cls: string; title: string; desc: string };

const RC_TOKENS: RcToken[] = [
  {
    id: "on-boot",
    seg: "on boot",
    cls: "text-amber",
    title: "事件触发器",
    desc: "on <事件> 声明一个动作块。boot 事件由 late-init 链条末端触发——此刻大部分系统服务该上场了。",
  },
  {
    id: "class-start",
    seg: "class_start main",
    cls: "text-droid",
    title: "内置命令 · class_start",
    desc: "一条命令拉起整个服务班组：所有声明了 class main 的服务同时 fork。Android 绝大多数原生服务从这一句开始活着。",
  },
  {
    id: "write",
    seg: "write /sys/block/zram0/comp_algorithm lz4",
    cls: "text-droid",
    title: "内置命令 · write",
    desc: "向内核 sysfs 节点写值。init 是极少数有权碰这些路径的进程——大量硬件调优就写在 rc 脚本里。",
  },
  {
    id: "service",
    seg: "service healthd /system/bin/healthd",
    cls: "text-cyan",
    title: "服务声明",
    desc: "格式：service <名字> <可执行路径> [参数]。init 负责 fork、守护、重启它的一生。",
  },
  {
    id: "class-core",
    seg: "class core",
    cls: "text-amber",
    title: "班组归属",
    desc: "core 班组比 main 更早：class_start core 发生在 boot 事件之前，healthd / ueventd 这类基础设施优先上线。",
  },
  {
    id: "critical",
    seg: "critical",
    cls: "text-rose",
    title: "崩溃护栏",
    desc: "4 分钟内崩溃 4 次，init 就放弃修复并触发 recovery——宁可重启，也不让系统带病硬撑。",
  },
  {
    id: "seclabel",
    seg: "seclabel u:r:healthd:s0",
    cls: "text-droid",
    title: "SELinux 域",
    desc: "fork 之后进程要运行的安全域。不写 seclabel 就走默认域，等待你的将是一屏 avc denied。",
  },
  {
    id: "socket-opt",
    seg: "socket healthd stream 600 system system",
    cls: "text-cyan",
    title: "socket 选项",
    desc: "init 提前建好 unix socket，把 fd 传给服务（经 ANDROID_SOCKET_healthd 环境变量接收）——服务无需 root 就能监听。",
  },
];

const RC_LINES: { indent: boolean; id?: string; plain?: string }[][] = [
  [{ indent: false, id: "on-boot" }],
  [{ indent: true, id: "class-start" }],
  [{ indent: true, id: "write" }],
  [{ indent: false, plain: "" }],
  [{ indent: false, id: "service" }],
  [{ indent: true, id: "class-core" }],
  [{ indent: true, id: "critical" }],
  [{ indent: true, id: "seclabel" }],
  [{ indent: true, id: "socket-opt" }],
];

const PROP_STEPS = [
  ["01", "写入请求", "setprop / __system_property_set 把「键=值」发往 /dev/socket/property_service —— 唯一的写入口"],
  ["02", "权限审查", "init 按 property_contexts 做 SELinux 匹配；ro.* 前缀的属性一旦写入即冻结，谁都不能改"],
  ["03", "prop_area 落盘", "属性存在 trie + seqlock 结构的共享内存里；读者 mmap 同一段内存，无需 IPC 即刻看见新值"],
  ["04", "触发器扫描", "init 遍历所有脚本的 on property:key=value 动作，命中的进入命令队列——属性即事件总线"],
  ["05", "init.svc.*", "init 自己维护一组服务状态属性：init.svc.zygote=running……外部观察服务最快的窗口"],
] as const;

const SVC_STATES = [
  {
    id: "disabled",
    name: "disabled",
    cls: "text-faint border-edge2",
    desc: "已声明、未激活：不进 class_start 的集体发车，等待显式的 start <name> 命令或 ctl.start.<name> 属性唤醒。",
  },
  {
    id: "running",
    name: "running",
    cls: "text-droid border-droid/50",
    desc: "运行中：init 持有它的 PID。子进程一退出，SIGCHLD 立刻被收割，状态随之流转。",
  },
  {
    id: "restarting",
    name: "restarting",
    cls: "text-amber border-amber/50",
    desc: "等待重生：非 oneshot 服务意外退出后进入此态，默认等 restart_period（5 秒）再 fork 一次。",
  },
  {
    id: "stopping",
    name: "stopping",
    cls: "text-cyan border-cyan/50",
    desc: "停止中：stop 命令已送达，进程正在退出。若未声明 oneshot，退出后转入 restarting。",
  },
] as const;

const SVC_OPTIONS = [
  ["oneshot", "退出即终局，不自动重启", "restorecon、mkswap 这类一次性任务"],
  ["restart_period", "崩溃后自动重生的间隔，默认 5s", "给爱崩的服务多一点喘息"],
  ["critical", "4 分钟 4 崩 → 放弃修复，进 recovery", "核心服务的最后一道护栏"],
  ["interface", "注册 HIDL/AIDL 接口，接口就绪才联动", "HAL 服务的依赖声明"],
] as const;

const EVENT_CHAIN = [
  ["early-init", "SELinux 策略已加载", "挂载 tmpfs，启动 ueventd 管设备节点"],
  ["init", "基础设备节点就绪", "mkdir /dev/pts，挂载 cgroup 与安全文件系统"],
  ["late-init", "文件系统阶段开始", "依次 trigger fs → post-fs → post-fs-data"],
  ["post-fs", "根文件系统可写", "加载系统默认属性，准备块设备节点"],
  ["post-fs-data", "/data 挂载完成（最关键节点）", "首次开机加密决策、建数据目录，触发 zygote-start"],
  ["zygote-start", "数据就绪", "启动 zygote（及 zygote_secondary），预加载开始"],
  ["boot", "框架临门一脚", "class_start main，大批系统服务上线"],
  ["收尾", "AMS ready 之后", "sys.boot_completed=1 写入，开机动画退场"],
] as const;

const VERIFY_CHAIN = [
  ["Boot ROM", "用芯片出厂公钥校验 bootloader 签名——信任从这里开始，无法篡改"],
  ["Bootloader", "校验 vbmeta.img 的签名；解锁设备（fastboot oem unlock）会清空这条信任链并抹掉数据"],
  ["vbmeta", "装着 boot / system / vendor 各分区的哈希树根与回滚索引——防降级"],
  ["dm-verity", "运行期按块校验：system 分区任何一个字节被篡改，读取直接报 I/O 错误"],
] as const;

type SrcItem = { path: string; note: string };
const SRC_INDEX: { group: string; items: SrcItem[] }[] = [
  {
    group: "init 核心",
    items: [
      { path: "system/core/init/init.cpp", note: "主入口：两阶段启动与主循环" },
      { path: "system/core/init/init_parser.cpp", note: "rc 解析器：on / service / import" },
      { path: "system/core/init/builtins.cpp", note: "class_start、write、start 等内置命令" },
      { path: "system/core/init/property_service.cpp", note: "属性系统服务端" },
      { path: "system/core/init/service.cpp", note: "服务生命周期与重启策略" },
    ],
  },
  {
    group: "配置剧本",
    items: [
      { path: "system/core/rootdir/init.rc", note: "系统总剧本，一切 import 的起点" },
      { path: "system/core/rootdir/init.zygote*.rc", note: "zygote 变体（32/64 位组合）" },
      { path: "device/<oem>/<board>/init.<board>.rc", note: "板级剧本注入点——定制第一站" },
    ],
  },
  {
    group: "协作模块",
    items: [
      { path: "system/core/fs_mgr/", note: "挂载管理与 super 分区（一阶段 init 的搭档）" },
      { path: "bootable/libbootloader/", note: "bootloader 公共逻辑与 A/B 槽位选择" },
      { path: "system/sepolicy/", note: "init 加载的策略与服务的域迁移规则" },
    ],
  },
];

const FAQS: Faq[] = [
  {
    q: "改了 init.rc 不生效，到底改的是哪一份？",
    a: "init.rc 打包在 ramdisk 里、属于 boot.img——只刷 system 永远看不到改动，要 m bootimage 后重刷 boot。动态分区设备还有两段式 init：一阶段在 ramdisk 里跑 init.first_stage.rc（挂 super、换根），二阶段才是你熟悉的主 init。",
  },
  {
    q: "为什么我的服务起不来 / 起来了又消失？",
    a: "三个常见原因：声明了 disabled 却没有触发 start；写了 oneshot，退出后不会复活；或者 SELinux 域没配对，进程刚 fork 就被拒死。用 getprop init.svc.<name> 看状态，dmesg | grep avc 看拒绝记录。",
  },
  {
    q: "class main / core / late_start 的发车时机？",
    a: "core 最早（early boot 阶段，healthd、ueventd 等基础设施）；main 在 on boot 事件集体发车，是系统服务的主力；late_start 历史上推迟到数据挂载后，现在多数服务已并入前两组。自定义服务默认 class default，需要手动 class_start。",
  },
  {
    q: "init 的日志去哪儿找？",
    a: "logd 起来之前只能看内核日志：dmesg | grep init；logd 起来之后 init 接入 logd，用 adb logcat -s init。启动极早期的问题（挂载、SELinux 加载）几乎都在 dmesg 里。",
  },
  {
    q: "新加的服务需要哪些 SELinux 配置？",
    a: "三件套：file_contexts 给可执行文件打类型标签；<domain>.te 写域规则（从 avc denied 反推最小权限）；rc 里加 seclabel 指定期望的域。vendor 服务放 device/<oem>/sepolicy/，平台服务进 system/sepolicy/。详见阶段 06 的 6.5 节。",
  },
];

const CHECKS: Check[] = [
  { id: "c1", text: "讲清 init 主循环「串行弹命令 + epoll 等待」的模型" },
  { id: "c2", text: "手写一个 on property 触发器 + service 声明，在模拟器验证" },
  { id: "c3", text: "解释属性为什么读取无需 IPC、写入必须经过 init" },
  { id: "c4", text: "说清 restart_period、critical、oneshot 三者的语义差别" },
  { id: "c5", text: "用 ro.boottime.* 排出启动最慢的三个服务" },
  { id: "c6", text: "画出 vbmeta → 分区哈希 → dm-verity 的验证链" },
];

/* ================= init loop player ================= */

function LoopPlayer() {
  const reduced = useReducedMotion();
  const [cur, setCur] = useState(0);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!playing) return;
    const t = window.setTimeout(() => setCur((c) => (c + 1) % LOOP_STEPS.length), 1800);
    return () => window.clearTimeout(t);
  }, [playing, cur]);

  const s = LOOP_STEPS[cur];

  return (
    <div className="rounded-lg border border-edge bg-pane overflow-hidden">
      <div className="flex items-center justify-between px-5 h-12 border-b border-edge bg-pane2/60">
        <span className="font-mono text-[11.5px] text-dim">
          <span className="text-droid">$</span> init --main-loop
        </span>
        <button
          onClick={() => {
            if (reduced) {
              setCur(1);
              return;
            }
            setCur(0);
            setPlaying((p) => !p);
          }}
          className="font-mono text-[11.5px] px-3 py-1.5 rounded border border-droid/40 bg-droid/[0.08] text-droid hover:bg-droid/[0.15] transition-colors duration-200 flex items-center gap-1.5"
        >
          {playing ? (
            <>
              <span className="inline-block w-2 h-2 bg-droid rounded-[2px]" />
              暂停循环
            </>
          ) : (
            <>
              <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor">
                <path d="M7 4.5v15l13-7.5L7 4.5Z" />
              </svg>
              运转主循环
            </>
          )}
        </button>
      </div>

      <div className="grid lg:grid-cols-[300px_1fr]">
        <div className="border-b lg:border-b-0 lg:border-r border-edge p-4">
          <ol className="relative">
            <span className="absolute left-[9px] top-2 bottom-2 w-px bg-edge" aria-hidden />
            {LOOP_STEPS.map((st, i) => {
              const on = i === cur;
              return (
                <li key={st.fn}>
                  <button
                    onClick={() => {
                      setPlaying(false);
                      setCur(i);
                    }}
                    className={`relative w-full flex items-center gap-3.5 px-2 py-[7px] rounded text-left transition-all duration-300 ${
                      on ? "bg-droid/[0.09]" : "hover:bg-pane2/60"
                    }`}
                    aria-current={on}
                  >
                    <span
                      className={`relative z-10 w-[19px] h-[19px] rounded-full border-2 flex items-center justify-center shrink-0 transition-all duration-300 ${
                        on ? "bg-abyss border-droid boot-active-node" : "bg-abyss border-edge2"
                      }`}
                    >
                      <span className={`font-mono text-[9px] ${on ? "text-droid" : "text-faint"}`}>{i + 1}</span>
                    </span>
                    <span className="min-w-0">
                      <span className={`block text-[13px] font-medium leading-tight transition-colors duration-300 ${on ? "text-droid2" : "text-dim"}`}>
                        {st.title}
                      </span>
                      <span className="block font-mono text-[10px] text-faint mt-0.5 truncate">{st.fn}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
          <p className="mt-3 pl-2 font-mono text-[10.5px] text-faint flex items-center gap-2">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" className="text-droid/70">
              <path d="M4 12a8 8 0 1 0 2.3-5.6M4 3v4h4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            PID 1 的循环永不退出
          </p>
        </div>

        <div key={cur} className="panel-in p-5 sm:p-6 flex flex-col">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="font-mono text-[11px] text-faint">步骤 {cur + 1} / {LOOP_STEPS.length}</span>
            <span className="font-display font-bold text-xl text-ink">{s.title}</span>
            <code className="ml-auto font-mono text-[11px] text-cyan/90">{s.fn}</code>
          </div>
          <p className="mt-3.5 text-[13.5px] leading-[1.9] text-dim">{s.desc}</p>
          <div className="mt-auto pt-5">
            <p className="font-mono text-[10.5px] tracking-[0.22em] text-faint uppercase mb-2">代码入口</p>
            <code className="inline-block font-mono text-[12px] px-3 py-1.5 rounded bg-abyss border border-edge text-cyan/90">
              {s.code}
            </code>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ================= rc decoder ================= */

function RcDecoder() {
  const [sel, setSel] = useState("on-boot");
  const t = RC_TOKENS.find((x) => x.id === sel) ?? RC_TOKENS[0];
  return (
    <div className="rounded-lg border border-edge bg-pane overflow-hidden">
      <div className="px-5 pt-5">
        <p className="font-mono text-[10.5px] tracking-[0.22em] text-faint uppercase mb-3">init.rc 节选 · 点击高亮片段逐段解码</p>
        <div className="font-mono text-[12px] sm:text-[12.5px] leading-[2.2]">
          {RC_LINES.map((line, li) => (
            <div key={li} className="whitespace-pre">
              {line.map((cell, ci) => {
                if (cell.plain !== undefined) return <span key={ci}>{cell.plain}</span>;
                const tok = RC_TOKENS.find((x) => x.id === cell.id);
                if (!tok) return null;
                const on = sel === tok.id;
                return (
                  <button
                    key={ci}
                    onClick={() => setSel(tok.id)}
                    className={`rounded px-1 py-0.5 border transition-all duration-200 ${
                      on ? `${tok.cls} border-current bg-abyss` : "text-[#8ba0b5] border-transparent hover:text-ink hover:border-edge"
                    }`}
                  >
                    {cell.indent ? "    " : ""}
                    {tok.seg}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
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

/* ================= service state machine ================= */

function ServiceStates() {
  const [sel, setSel] = useState("running");
  const st = SVC_STATES.find((x) => x.id === sel) ?? SVC_STATES[1];
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2.5">
        {SVC_STATES.map((x) => (
          <button
            key={x.id}
            onClick={() => setSel(x.id)}
            className={`font-mono text-[12px] px-3.5 py-2 rounded-lg border-2 transition-all duration-300 ${x.cls} ${
              sel === x.id ? "bg-abyss scale-[1.04]" : "opacity-60 hover:opacity-100 border-edge"
            }`}
            aria-pressed={sel === x.id}
          >
            {x.name}
          </button>
        ))}
        <span className="font-mono text-[11px] text-faint ml-auto hidden sm:block">← 点击状态查看语义</span>
      </div>
      <div key={sel} className="panel-in mt-4 rounded-lg border border-edge bg-pane px-5 py-4">
        <p className="text-[13.5px] leading-[1.9] text-dim">
          <code className="font-mono text-[12.5px] text-ink mr-2">{st.name}</code>
          {st.desc}
        </p>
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
                  <span className={`font-mono text-[10.5px] shrink-0 transition-all duration-200 ${on ? "text-droid opacity-100" : "text-faint opacity-0 group-hover:opacity-100"}`}>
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

/* ================= deep dive ================= */

export function SubsystemBoot({ onClose }: { onClose: () => void }) {
  return (
    <LessonShell
      stage={SUB_STAGE}
      kicker="Subsystem Deep Dive · 01 / 08 启动系统"
      bigLabel="S1"
      sections={SECTIONS}
      checkKey="aosp-subsystem-boot-checks"
      checks={CHECKS}
      onClose={onClose}
      chips={
        <>
          <Chip tone="green">角色 · 用户态第一棒</Chip>
          <Chip tone="plain">PID 1 · 不可死亡</Chip>
          <Chip tone="cyan">主源 · system/core/init/</Chip>
          <Chip tone="amber">联动 · 阶段 02 启动流程</Chip>
        </>
      }
    >
      {({ checks, toggle }) => (
        <>
          {/* B-01 position */}
          <section id="sb-position" className="scroll-mt-10">
            <SectionHead no="B-01" title="全景定位" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              内核做完自己的事之后，exec 的第一个用户态程序就是{" "}
              <span className="font-mono text-[13px] text-cyan">/system/bin/init</span>
              ——PID 永远是 1，它一死内核直接 panic。整个用户态世界都是它的子进程，它的工作可以压缩成三件事：
            </p>
            <div className="grid sm:grid-cols-3 gap-3.5">
              {THREE_JOBS.map(([k, v], i) => (
                <div key={k} className="group rounded-lg border border-edge bg-pane p-5 transition-all duration-300 hover:border-droid/40 hover:-translate-y-[2px]">
                  <div className="flex items-baseline gap-3">
                    <span className="font-display font-bold text-2xl text-droid/80">{`0${i + 1}`}</span>
                    <span className="font-display font-bold text-[15px] text-ink">{k}</span>
                  </div>
                  <p className="mt-2.5 text-[12.5px] leading-relaxed text-dim">{v}</p>
                </div>
              ))}
            </div>
            <div className="mt-5">
              <Callout tone="note" title="两段式 init（动态分区设备）">
                super 分区不能直接挂载，所以一阶段 init 先在 ramdisk 里跑{" "}
                <span className="font-mono text-[12.5px] text-cyan">init.first_stage.rc</span>
                ：挂 super、切换根目录、重新 exec 真正的 init。你平时改的 init.rc 属于二阶段。
              </Callout>
            </div>
          </section>

          {/* B-02 loop */}
          <section id="sb-loop" className="scroll-mt-10">
            <SectionHead no="B-02" title="init 主循环" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              init 的心脏是一个五拍循环。理解它，就理解了「为什么 rc 里的命令严格按顺序执行」「为什么属性写入能触发脚本」——
              <span className="text-ink font-medium">一切皆是队列 + 事件</span>。点「运转主循环」看它转起来：
            </p>
            <LoopPlayer />
          </section>

          {/* B-03 rc */}
          <section id="sb-rc" className="scroll-mt-10">
            <SectionHead no="B-03" title="rc 脚本语法解码" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              rc 语言只有三种构件：<span className="font-mono text-[13px] text-amber">on</span>（触发器 + 命令块）、
              <span className="font-mono text-[13px] text-cyan"> service</span>（服务声明 + 选项）、
              <span className="font-mono text-[13px] text-droid"> import</span>（引入子剧本）。下面这段真实节选，逐段点开看：
            </p>
            <RcDecoder />
            <div className="mt-5">
              <Callout tone="tip" title="触发器可以组合">
                <span className="font-mono text-[12.5px] text-droid">on post-fs-data && property:sys.foo=1</span>{" "}
                是合法写法：多个条件用 && 连接，全部满足才入队。复合触发器是精确控制启动时序的利器。
              </Callout>
            </div>
          </section>

          {/* B-04 property */}
          <section id="sb-property" className="scroll-mt-10">
            <SectionHead no="B-04" title="属性系统" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              Android 的全局键值库，设计目标是「读多写少」：读走共享内存零 IPC，写必须过 init 审查。五步看清一次
              <span className="font-mono text-[13px] text-cyan"> setprop</span> 的完整旅程：
            </p>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {PROP_STEPS.map(([no, t, d]) => (
                <div key={no} className="rounded-lg border border-edge bg-pane p-5 transition-all duration-300 hover:border-cyan/40 hover:-translate-y-[2px]">
                  <div className="flex items-baseline gap-3">
                    <span className="font-display font-bold text-2xl text-cyan/80">{no}</span>
                    <span className="font-display font-bold text-[14.5px] text-ink">{t}</span>
                  </div>
                  <p className="mt-2.5 text-[12.5px] leading-relaxed text-dim">{d}</p>
                </div>
              ))}
              <div className="rounded-lg border border-dashed border-edge p-5 flex items-center">
                <CodeBlockInline />
              </div>
            </div>
            <div className="mt-5">
              <Callout tone="warn" title="sys.powerctl 是唯一的方向盘">
                向 <span className="font-mono text-[12.5px] text-amber">sys.powerctl</span>{" "}
                写入 reboot / shutdown 指令，init 会直接执行关机重启——这是全系统唯一被特殊对待的属性，也是恢复出厂的底层通道。
              </Callout>
            </div>
          </section>

          {/* B-05 service */}
          <section id="sb-service" className="scroll-mt-10">
            <SectionHead no="B-05" title="服务生命周期" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              每个 service 都在四个状态之间流转，init 是唯一的裁判。点状态看语义，再看四个关键选项：
            </p>
            <ServiceStates />
            <div className="mt-6">
              <SpecTable head={["选项", "语义", "典型用途"]} rows={SVC_OPTIONS} />
            </div>
            <div className="mt-5">
              <CodeBlock
                title="terminal · 唤醒一个 disabled 服务"
                code={`# 方式一：属性控制接口（最常用）\nadb shell setprop ctl.start.hello_demo 1\nadb shell setprop ctl.stop.hello_demo 1\n\n# 方式二：写进 rc 触发器\non property:sys.demo.trigger=1\n    start hello_demo\n\n# 观察状态流转\nadb shell getprop init.svc.hello_demo   # disabled → running → restarting...`}
                note="ctl.* 属性是 init 留的遥控口：start / stop / restart 三种指令"
              />
            </div>
          </section>

          {/* B-06 events */}
          <section id="sb-events" className="scroll-mt-10">
            <SectionHead no="B-06" title="启动事件链" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              init.rc 里的事件按链条依次触发，前一个完成才轮到下一个——这就是 Android 启动顺序的底层节拍器：
            </p>
            <div className="rounded-lg border border-edge bg-pane divide-y divide-edge/60 overflow-hidden">
              {EVENT_CHAIN.map(([ev, when, what]) => (
                <div key={ev} className="flex flex-wrap sm:flex-nowrap items-baseline gap-x-4 gap-y-1 px-5 py-3 transition-colors duration-200 hover:bg-pane2/50">
                  <code className="font-mono text-[12.5px] text-amber sm:w-[150px] shrink-0">{ev}</code>
                  <span className="text-[12.5px] text-faint sm:w-[190px] shrink-0">{when}</span>
                  <span className="text-[13px] text-ink flex-1">{what}</span>
                </div>
              ))}
            </div>
            <div className="mt-5">
              <Callout tone="note" title="post-fs-data 是分水岭">
                它之前系统只有「骨架」，之后 /data 可用、zygote 才能启动。做启动优化时，把自定义动作放在正确的事件里，
                比任何微调都有效——放错位置，轻则拖慢开机，重则卡死启动。
              </Callout>
            </div>
          </section>

          {/* B-07 verify */}
          <section id="sb-verify" className="scroll-mt-10">
            <SectionHead no="B-07" title="验证启动链" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              从芯片到运行期，四级校验环环相扣——Android Verified Boot 保证「每一段代码都是被签名认可的那一段」：
            </p>
            <div className="rounded-lg border border-edge bg-pane p-5">
              <ol className="flex flex-col">
                {VERIFY_CHAIN.map(([t, d], i) => (
                  <li key={t} className="relative flex gap-4 pb-5 last:pb-0">
                    {i < VERIFY_CHAIN.length - 1 && <span className="absolute left-[13px] top-7 bottom-0 w-px bg-edge" aria-hidden />}
                    <span className="relative z-10 w-7 h-7 rounded-full border border-droid/40 bg-droid/[0.08] text-droid font-mono text-[11px] flex items-center justify-center shrink-0">
                      {i + 1}
                    </span>
                    <span className="min-w-0 pt-0.5">
                      <span className="block font-display font-bold text-[14px] text-ink">{t}</span>
                      <span className="block mt-1 text-[12.5px] leading-relaxed text-dim">{d}</span>
                    </span>
                  </li>
                ))}
              </ol>
            </div>
            <div className="mt-5">
              <Callout tone="warn" title="回滚索引防降级">
                vbmeta 里的 rollback index 只增不减：刷回含漏洞的旧固件会被引导程序拒绝。这也是为什么
                <span className="font-mono text-[12.5px] text-amber"> 解锁 bootloader 必须清空数据</span>——信任链一旦被打破，旧数据不再可信。
              </Callout>
            </div>
          </section>

          {/* B-08 src */}
          <section id="sb-src" className="scroll-mt-10">
            <SectionHead no="B-08" title="源码索引（点按复制）" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              启动系统的全部入口分三组。init 本体不到十万行，是 AOSP 里性价比最高的精读目标：
            </p>
            <SrcIndex />
          </section>

          {/* B-09 debug */}
          <section id="sb-debug" className="scroll-mt-10">
            <SectionHead no="B-09" title="调试武器库" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              三组命令，覆盖「量时间 → 看状态 → 读日志」的完整动线：
            </p>
            <div className="space-y-5">
              <CodeBlock
                title="量时间 · 每个服务的首次启动时刻"
                code={`adb shell getprop | grep ro.boottime\n# [ro.boottime.zygote]: [4102]      ← 单位毫秒（内核启动后）\n# [ro.boottime.surfaceflinger]: [5893]\n# [ro.boottime.bootanim]: [6210]`}
                note="启动优化的金矿：谁最晚上线，谁就是瓶颈"
              />
              <CodeBlock
                title="看状态 · init 的孩子们"
                code={`adb shell getprop init.svc.zygote        # running / stopped / restarting\nadb shell ps -A -o PID,PPID,NAME | awk '$2==1'   # PPID=1 全是 init 的子进程\nadb shell cat /proc/1/maps | head        # init 的地址空间：linker、libc、selinux…`}
              />
              <CodeBlock
                title="读日志 · 两个时期两种看法"
                code={`adb shell dmesg | grep init              # logd 之前：内核日志通道\nadb logcat -b all -s init                # logd 之后：init 自己的 tag\nadb shell strace -p 1                    # 终极手段：跟踪 PID 1（需 root）`}
              />
            </div>
          </section>

          {/* B-10 checks */}
          <section id="sb-checks" className="scroll-mt-10">
            <SectionHead no="B-10" title="实践清单" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              六项动手练习，全部点亮即视为吃透本子系统。进度自动保存，右上角圆环同步计数：
            </p>
            <Checklist
              items={CHECKS}
              state={checks}
              toggle={toggle}
              milestone="SB"
              completeMsg="启动系统深度篇通关。下一步：回到阶段 02，把 Zygote 之后的故事接上。"
            />
          </section>

          {/* B-11 faq */}
          <section id="sb-faq" className="scroll-mt-10">
            <SectionHead no="B-11" title="常见坑与排障" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              和 init 打交道，问题九成出在「改错文件」和「状态看不懂」上：
            </p>
            <FaqList faqs={FAQS} />
          </section>
        </>
      )}
    </LessonShell>
  );
}

/* small inline snippet used in property section */
function CodeBlockInline() {
  return (
    <pre className="font-mono text-[11.5px] leading-[1.8] text-[#b8c9d9] whitespace-pre overflow-x-auto w-full">
      {`# 读：任意进程，零 IPC\ngetprop ro.build.version.sdk\n\n# 写：必须经 init 审查\nsetprop sys.demo 1`}
    </pre>
  );
}
