import { useEffect, useState } from "react";
import type { Stage } from "./data";
import type { Check, Faq, LessonSection } from "./lessonKit";
import { Callout, Checklist, FaqList, LessonShell, SectionHead, SpecTable } from "./lessonKit";
import { Chip, CodeBlock, useReducedMotion } from "./lib";

/* ================= data ================= */

const SUB_STAGE: Stage = {
  id: "sub-binder",
  no: "02",
  title: "Binder IPC",
  en: "Binder Driver · Deep Dive",
  hours: "",
  tone: "cyan",
  goal: "Binder 是 Android 的神经网络：一次 ioctl 完成线程切换、身份认证与数据传递。本篇从内核驱动一路讲到 AIDL 生成代码，把「远程调用像本地方法」的魔法彻底拆穿。",
  modules: [],
};

const SECTIONS: LessonSection[] = [
  { id: "bi-position", no: "I-01", title: "全景定位" },
  { id: "bi-ipc", no: "I-02", title: "为什么是 Binder" },
  { id: "bi-transaction", no: "I-03", title: "一次事务全旅程" },
  { id: "bi-structures", no: "I-04", title: "核心数据结构" },
  { id: "bi-aidl", no: "I-05", title: "AIDL 解剖" },
  { id: "bi-sm", no: "I-06", title: "ServiceManager 黄页" },
  { id: "bi-oneway", no: "I-07", title: "oneway 与线程池" },
  { id: "bi-death", no: "I-08", title: "死亡通知" },
  { id: "bi-security", no: "I-09", title: "安全模型" },
  { id: "bi-src", no: "I-10", title: "源码索引（点按复制）" },
  { id: "bi-debug", no: "I-11", title: "调试武器库" },
  { id: "bi-checks", no: "I-12", title: "实践清单" },
  { id: "bi-faq", no: "I-13", title: "常见坑与排障" },
];

const FOUR_CAST = [
  ["Client", "调用方进程：拿到的是 Proxy（代理），每次调用都是一次 transact"],
  ["Server", "实现方进程：注册 Stub（骨架）到驱动，线程池里等待 BR_TRANSACTION"],
  ["ServiceManager", "Binder 世界的黄页：addService 登记、getService 查询，自身句柄恒为 0"],
  ["binder 驱动", "内核里的总机：路由事务、一次拷贝数据、伪造不了的调用者身份"],
] as const;

const IPC_ROWS = [
  ["管道 / socket", "两次拷贝（发→内核→收）", "无身份认证，靠约定", "传统 IPC 基线"],
  ["共享内存", "零拷贝", "需自建同步与保护", "SurfaceFlinger 的 BufferQueue"],
  ["Binder", "一次拷贝 + 共享映射", "驱动级 UID/PID 认证", "⭐ 系统服务默认通道"],
] as const;

type TxnStep = { lane: 0 | 1 | 2; code: string; title: string; desc: string };

const LANES = [
  { name: "Client 进程", sub: "Proxy 端", cls: "text-cyan", dot: "bg-cyan" },
  { name: "binder 驱动", sub: "kernel", cls: "text-amber", dot: "bg-amber" },
  { name: "Server 进程", sub: "Stub 端", cls: "text-droid", dot: "bg-droid" },
] as const;

const TXN_STEPS: TxnStep[] = [
  {
    lane: 0,
    code: "proxy.transact(code, data, reply)",
    title: "打包参数",
    desc: "Proxy 把方法参数 flatten 进 Parcel；跨对象引用写成 flat_binder_object，由驱动负责在目标进程里翻译。",
  },
  {
    lane: 0,
    code: "IPCThreadState::transact → ioctl",
    title: "发出 BC_TRANSACTION",
    desc: "线程状态对象把事务写进 binder_write_read，一次 ioctl 陷入内核——调用线程随即挂起等待答复。",
  },
  {
    lane: 1,
    code: "binder_transaction()",
    title: "路由与拷贝",
    desc: "驱动按 handle 找到目标进程与线程，分配 binder_buffer，copy_from_user 把数据拷进来——全程唯一一次拷贝。",
  },
  {
    lane: 2,
    code: "线程被唤醒：BR_TRANSACTION",
    title: "服务端接单",
    desc: "目标 binder 线程从等待中醒来，缓冲区已通过 mmap 映射进它的地址空间——数据无需再次搬运即可直读。",
  },
  {
    lane: 2,
    code: "BBinder::onTransact(code, ...)",
    title: "分发执行",
    desc: "Stub 按 transaction code 路由到你的接口实现；getCallingUid/Pid 在此刻可用——身份由驱动盖章。",
  },
  {
    lane: 2,
    code: "BC_REPLY(reply)",
    title: "写回结果",
    desc: "返回值 flatten 后交给驱动，同样只经历一次拷贝进入调用方的映射缓冲区。",
  },
  {
    lane: 0,
    code: "调用方收到 BR_REPLY",
    title: "解包返回",
    desc: "挂起的调用线程被唤醒，unflatten 出结果——从调用方视角，就像刚调用了一个本地方法。",
  },
];

const STRUCTURES = [
  ["Parcel", "数据货箱：二进制序列化容器，flatten/unflatten 两端对称；原生类型直接写，对象引用转成句柄"],
  ["ProcessState", "进程级单例：打开 /dev/binder、持有 1 MB 映射区、托管 binder 线程池的入口"],
  ["IPCThreadState", "线程级单例：每个 binder 线程一份，维护 in/out 两个 Parcel 与 talkWithDriver 循环"],
  ["BpBinder / BnBinder", "句柄代理 / 本地骨架：远端拿 Bp（Proxy），实现方继承 Bn（Stub），IBinder 是共同门面"],
] as const;

const PROTOCOL = [
  ["BC_TRANSACTION", "C→D", "客户端提交一次调用"],
  ["BR_TRANSACTION", "D→S", "服务端线程收到事务"],
  ["BR_TRANSACTION_COMPLETE", "D→C", "告诉发送方：驱动已接手（仅 oneway 立即返回）"],
  ["BC_REPLY", "S→D", "服务端写回结果"],
  ["BR_REPLY", "D→C", "调用方拿到答复，解除挂起"],
  ["BC_FREE_BUFFER", "*→D", "用完归还缓冲区，维持 1 MB 池周转"],
] as const;

const AIDL_STEPS = [
  ["01", "写 .aidl", "只描述接口：方法签名 + in/out/inout 参数方向"],
  ["02", "编译器生成", "aidl 工具产出三件套：接口、Stub（Bn）、Proxy（Bp）"],
  ["03", "Stub.onTransact", "服务端按 code 反序列化参数，调真实实现，序列化返回"],
  ["04", "Proxy.transact", "客户端按 code 序列化参数；同进程时直接走本地对象，跳过驱动"],
] as const;

const SM_POINTS = [
  ["句柄 0 的奥秘", "ServiceManager 本身不注册——驱动硬编码 handle 0 指向它，这是整个信任的起点"],
  ["addService", "服务启动时登记名字与 Binder 对象；重名会被拒绝，系统服务名受 SELinux 保护"],
  ["getService", "返回的是 BpBinder 句柄而非对象本体——跨进程拿到手的永远是代理"],
  ["watch", "客户端可监视名字增删：服务重启后自动拿到新句柄，不用轮询"],
] as const;

const THREAD_CARDS = [
  ["线程池", "每个进程默认最多 16 个 binder 线程，按需唤醒；服务端方法跑在池线程上，不是主线程——回 UI 要自己切"],
  ["oneway", "调用方 ioctl 后只等 BR_TRANSACTION_COMPLETE 就返回，不等结果；语义是「投递」而非「完成」"],
  ["缓冲区上限", "每进程 1 MB 映射池，所有在途事务共用；oneway 队列还有每接收方约 1 MB 上限——灌爆即阻塞"],
  ["顺序性", "同一对 C/S 之间 oneway 保序；同步调用可插队到同线程栈顶（递归调用不死锁的底层原因）"],
] as const;

const DEATH_STEPS = [
  ["注册讣告", "client 调 linkToDeath(recipient, cookie)，驱动记下这段关注关系"],
  ["进程消亡", "server 进程退出，驱动回收其所有节点，向关注者派发 BR_DEAD_BINDER"],
  ["回调触发", "client 的 binder 线程收到讣告，回调 binderDied()——通常在池线程，注意线程切换"],
  ["典型用途", "system_server 监视 zygote、应用监视系统服务：对方一死立即重建连接或触发自保逻辑"],
] as const;

const SECURITY_CARDS = [
  ["不可伪造的身份", "getCallingUid/Pid 的值来自驱动写入的 sender_euid——用户态无法伪造，这是 Android 权限检查的地基"],
  ["SELinux 门禁", "binder call / transfer / set_context 三类访问受策略控制：域之间能不能通话，编译期就钉死"],
  ["服务级权限", "addService 时可声明所需权限；checkPermission 在 onTransact 之前拦截越权调用"],
] as const;

type SrcItem = { path: string; note: string };
const SRC_INDEX: { group: string; items: SrcItem[] }[] = [
  {
    group: "用户态库（libbinder）",
    items: [
      { path: "frameworks/native/libs/binder/Parcel.cpp", note: "序列化货箱：flatten / unflatten" },
      { path: "frameworks/native/libs/binder/IPCThreadState.cpp", note: "线程状态机与 ioctl 循环" },
      { path: "frameworks/native/libs/binder/BpBinder.cpp", note: "远端句柄代理" },
      { path: "frameworks/native/libs/binder/ProcessState.cpp", note: "进程单例：打开驱动与线程池" },
    ],
  },
  {
    group: "服务管理与工具",
    items: [
      { path: "frameworks/native/cmds/servicemanager/", note: "黄页本体：svcinfo 链表与访问控制" },
      { path: "system/tools/aidl/", note: "AIDL 编译器：生成 Stub/Proxy 三件套" },
      { path: "frameworks/native/libs/binder/ndk/", note: "NDK 版 libbinder_ndk（C ABI）" },
    ],
  },
  {
    group: "内核驱动",
    items: [
      { path: "kernel/common/drivers/android/binder.c", note: "驱动核心：事务路由与一次拷贝" },
      { path: "kernel/common/drivers/android/binderfs.c", note: "binderfs：多实例 binder 设备" },
      { path: "kernel/common/drivers/android/binder_internal.h", note: "binder_proc / binder_thread 结构体" },
    ],
  },
  {
    group: "Java 框架层",
    items: [
      { path: "frameworks/base/core/java/android/os/Binder.java", note: "Java 侧 IBinder 基类" },
      { path: "frameworks/base/core/java/android/os/ServiceManager.java", note: "getService / addService 的 Java 入口" },
      { path: "frameworks/base/core/java/android/os/Parcel.java", note: "Java 货箱与 JNI 桥" },
    ],
  },
];

const FAQS: Faq[] = [
  {
    q: "getService 和 asInterface 到底什么关系？",
    a: "两步走：ServiceManager.getService(name) 拿回一个 IBinder（通常是 BpBinder 句柄）；Stub.asInterface 判断它是不是本地对象——跨进程就包成 Proxy，同进程（queryLocalInterface 命中）直接返回本地实现。所以 asInterface 才是「拿到可用接口」的最后一步。",
  },
  {
    q: "TransactionTooLargeException 的 1 MB 是哪来的？",
    a: "每个进程映射一块约 1 MB 的 binder 缓冲区，所有在途事务（收和发）共用它。单个事务超过可用空间就抛这个异常。对策：大数据走 ParcelFileDescriptor / 共享内存 / 文件路径，Binder 只传「凭据」，不传货物。",
  },
  {
    q: "oneway 调用会丢消息吗？",
    a: "不会凭空丢，但会「排队」：接收方 oneway 队列约 1 MB 上限，灌满后发送方照样阻塞。而且 oneway 只保证同一对收发方的顺序，不保证「对方已处理」。把 oneway 当可靠的异步 RPC 用是常见误区。",
  },
  {
    q: "服务端方法里为什么不能直接更新 UI？",
    a: "Binder 调用运行在服务的线程池线程上（默认最多 16 个），不是任何一方的主线程。服务端要碰 UI 必须 post 回自己的主线程；客户端同步调用虽然阻塞在主线程，但回调依然来自池线程。",
  },
  {
    q: "怎么判断 binder 线程池被打满了？",
    a: "现象：服务响应变慢、oneway 也开始阻塞。取证：cat /sys/kernel/debug/binder/state 看每个线程停在哪个事务；dumpsys meminfo 附近的服务耗时统计也有帮助。根治：把慢操作移出 onTransact 路径，或用线程池异步化。",
  },
];

const CHECKS: Check[] = [
  { id: "c1", text: "画出一次拷贝数据通路，说清共享映射省掉的是哪一次拷贝" },
  { id: "c2", text: "讲清 BR_TRANSACTION 与 BR_TRANSACTION_COMPLETE 的时机差" },
  { id: "c3", text: "读一份 AIDL 生成代码，指出同进程短路发生在哪一行" },
  { id: "c4", text: "用 debugfs 抓到一条真实事务，读懂 state 输出" },
  { id: "c5", text: "写一个 linkToDeath 监听，杀掉服务进程验证讣告到达" },
  { id: "c6", text: "解释 getCallingUid 为何不可伪造，以及 SELinux 在哪一层把关" },
];

/* ================= transaction player ================= */

function TransactionPlayer() {
  const reduced = useReducedMotion();
  const [cur, setCur] = useState(0);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!playing) return;
    if (cur >= TXN_STEPS.length - 1) {
      setPlaying(false);
      return;
    }
    const t = window.setTimeout(() => setCur((c) => c + 1), 1700);
    return () => window.clearTimeout(t);
  }, [playing, cur]);

  const play = () => {
    if (reduced) {
      setCur(TXN_STEPS.length - 1);
      return;
    }
    setCur(0);
    setPlaying(true);
  };

  const s = TXN_STEPS[cur];
  const lane = LANES[s.lane];

  return (
    <div className="rounded-lg border border-edge bg-pane overflow-hidden">
      <div className="flex items-center justify-between px-5 h-12 border-b border-edge bg-pane2/60">
        <span className="font-mono text-[11.5px] text-dim">
          <span className="text-droid">$</span> binder --trace transaction
        </span>
        <button
          onClick={play}
          className="font-mono text-[11.5px] px-3 py-1.5 rounded border border-droid/40 bg-droid/[0.08] text-droid hover:bg-droid/[0.15] transition-colors duration-200 flex items-center gap-1.5"
        >
          {playing ? (
            <>
              <span className="live-dot inline-block w-1.5 h-1.5 rounded-full bg-droid" />
              事务进行中
            </>
          ) : (
            <>
              <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor">
                <path d="M7 4.5v15l13-7.5L7 4.5Z" />
              </svg>
              {cur === TXN_STEPS.length - 1 && !playing ? "重放事务" : reduced ? "直接到终点" : "跟踪一次调用"}
            </>
          )}
        </button>
      </div>

      {/* lanes header */}
      <div className="grid grid-cols-3 border-b border-edge bg-pane2/40">
        {LANES.map((l, i) => (
          <div
            key={l.name}
            className={`px-3 sm:px-5 py-3 border-r border-edge last:border-r-0 text-center transition-colors duration-300 ${
              s.lane === i ? "bg-abyss/70" : ""
            }`}
          >
            <p className={`flex items-center justify-center gap-2 font-mono text-[11px] sm:text-[12px] ${l.cls}`}>
              <span className={`w-1.5 h-1.5 rounded-full ${l.dot}`} />
              {l.name}
            </p>
            <p className="font-mono text-[9.5px] text-faint mt-0.5">{l.sub}</p>
          </div>
        ))}
      </div>

      {/* steps */}
      <div className="p-4 sm:p-5">
        <ol className="space-y-1.5">
          {TXN_STEPS.map((st, i) => {
            const state = i < cur ? "past" : i === cur ? "now" : "future";
            const l = LANES[st.lane];
            return (
              <li key={st.code}>
                <button
                  onClick={() => {
                    setPlaying(false);
                    setCur(i);
                  }}
                  className={`relative w-full flex items-center gap-3.5 rounded-lg border px-3.5 py-2.5 text-left transition-all duration-300 ${
                    state === "now"
                      ? "border-edge2 bg-abyss/70"
                      : state === "past"
                        ? "border-edge/60 bg-pane hover:bg-pane2/50"
                        : "border-edge/40 bg-pane hover:bg-pane2/40"
                  }`}
                  aria-current={state === "now"}
                >
                  <span
                    className={`w-[19px] h-[19px] rounded-full border-2 flex items-center justify-center shrink-0 transition-all duration-300 ${
                      state === "past"
                        ? "bg-droid border-droid"
                        : state === "now"
                          ? `bg-abyss ${st.lane === 0 ? "border-cyan" : st.lane === 1 ? "border-amber" : "border-droid"} boot-active-node`
                          : "bg-abyss border-edge2"
                    }`}
                  >
                    {state === "past" ? (
                      <svg width="9" height="9" viewBox="0 0 24 24" fill="none">
                        <path d="M4 12.5 9.5 18 20 6.5" stroke="#0a0e13" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    ) : (
                      <span className={`font-mono text-[9px] ${state === "now" ? l.cls : "text-faint"}`}>{i + 1}</span>
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span
                      className={`block font-mono text-[12px] truncate transition-colors duration-300 ${
                        state === "now" ? "text-ink" : state === "past" ? "text-dim" : "text-faint"
                      }`}
                    >
                      {st.code}
                    </span>
                  </span>
                  <span
                    className={`hidden sm:inline font-mono text-[10px] px-2 py-0.5 rounded border shrink-0 transition-all duration-300 ${
                      state === "future" ? "border-edge text-faint" : `border-current ${l.cls}`
                    }`}
                  >
                    {l.name}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>

        {/* detail */}
        <div key={cur} className="panel-in mt-4 rounded-lg border border-edge bg-abyss/60 px-5 py-4">
          <div className="flex items-baseline gap-3">
            <span className={`font-mono text-[11px] ${lane.cls}`}>
              {lane.name} · 步骤 {cur + 1}/{TXN_STEPS.length}
            </span>
            <span className="font-display font-bold text-[15px] text-ink">{s.title}</span>
            <span className="h-px flex-1 bg-edge" aria-hidden />
          </div>
          <p className="mt-2 text-[13px] leading-[1.85] text-dim">{s.desc}</p>
        </div>
      </div>
    </div>
  );
}

/* ================= one-copy path ================= */

function OneCopyPath() {
  const [mode, setMode] = useState<"binder" | "pipe">("binder");
  const binder = mode === "binder";
  return (
    <div className="rounded-lg border border-edge bg-pane p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <p className="font-mono text-[10.5px] tracking-[0.22em] text-faint uppercase">数据通路对比 · 点击切换</p>
        <div className="flex gap-1.5">
          {(
            [
              ["binder", "Binder · 一次拷贝"],
              ["pipe", "管道 · 两次拷贝"],
            ] as const
          ).map(([m, label]) => (
            <button
              key={m}
              onClick={() => setMode(m)}
              className={`font-mono text-[11px] px-3 py-1.5 rounded border transition-all duration-200 ${
                mode === m ? "border-droid/50 bg-droid/[0.1] text-droid" : "border-edge text-faint hover:text-dim hover:border-edge2"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div key={mode} className="panel-in grid sm:grid-cols-3 gap-3 sm:gap-0 items-stretch">
        {/* sender */}
        <div className={`rounded-lg border p-4 sm:rounded-r-none ${binder ? "border-cyan/35 bg-cyan/[0.05]" : "border-cyan/25 bg-cyan/[0.04]"}`}>
          <p className="font-mono text-[11px] text-cyan">发送方进程</p>
          <p className="mt-2 text-[12px] leading-relaxed text-dim">Parcel 数据躺在自己的地址空间</p>
          <div className="mt-3 h-8 rounded border border-cyan/30 bg-abyss flex items-center justify-center font-mono text-[10.5px] text-cyan/80">
            用户缓冲区
          </div>
        </div>

        {/* kernel */}
        <div className={`relative rounded-lg border p-4 sm:rounded-none sm:border-x-0 ${binder ? "border-amber/40 bg-amber/[0.06]" : "border-amber/25 bg-amber/[0.04]"}`}>
          <p className="font-mono text-[11px] text-amber">内核 · binder 驱动</p>
          <p className="mt-2 text-[12px] leading-relaxed text-dim">
            {binder ? "binder_buffer：一次 copy_from_user 即完成接收" : "内核缓冲区：先收一遍，再发一遍"}
          </p>
          <div className="mt-3 h-8 rounded border border-amber/35 bg-abyss flex items-center justify-center font-mono text-[10.5px] text-amber/80">
            {binder ? "binder_buffer（唯一拷贝点）" : "内核缓冲区（两次过手）"}
          </div>
          <span
            className={`hidden sm:flex absolute top-1/2 -left-3 -translate-y-1/2 w-6 h-6 rounded-full border ${
              binder ? "border-droid bg-droid/15 text-droid" : "border-rose bg-rose/15 text-rose"
            } items-center justify-center`}
            aria-hidden
          >
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none">
              <path d="M5 12h14m-6-6 6 6-6 6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          <span
            className={`hidden sm:flex absolute top-1/2 -right-3 -translate-y-1/2 w-6 h-6 rounded-full border ${
              binder ? "border-droid bg-droid/15 text-droid" : "border-rose bg-rose/15 text-rose"
            } items-center justify-center`}
            aria-hidden
          >
            {binder ? (
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none">
                <path d="M4 12.5 9.5 18 20 6.5" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            ) : (
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none">
                <path d="M5 12h14m-6-6 6 6-6 6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            )}
          </span>
        </div>

        {/* receiver */}
        <div className={`rounded-lg border p-4 sm:rounded-l-none ${binder ? "border-droid/35 bg-droid/[0.05]" : "border-droid/25 bg-droid/[0.04]"}`}>
          <p className="font-mono text-[11px] text-droid">接收方进程</p>
          <p className="mt-2 text-[12px] leading-relaxed text-dim">
            {binder ? "mmap 映射同一块物理页——无需拷贝直接读" : "copy_to_user 再搬进自己的缓冲区"}
          </p>
          <div
            className={`mt-3 h-8 rounded border flex items-center justify-center font-mono text-[10.5px] ${
              binder ? "border-droid/40 bg-amber/[0.12] text-amber" : "border-droid/30 bg-abyss text-droid/80"
            }`}
          >
            {binder ? "映射区 = 驱动缓冲区" : "用户缓冲区"}
          </div>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2">
        <p className="font-mono text-[12px]">
          <span className="text-faint">拷贝次数：</span>
          <span className={binder ? "text-droid" : "text-rose"}>{binder ? "1 次" : "2 次"}</span>
        </p>
        <p className="font-mono text-[12px]">
          <span className="text-faint">关键机制：</span>
          <span className={binder ? "text-droid" : "text-rose"}>{binder ? "mmap 共享映射" : "两次过内核"}</span>
        </p>
        <p className="font-mono text-[12px] ml-auto text-faint">缓冲区上限 ≈ 1 MB / 进程</p>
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

export function SubsystemBinder({ onClose }: { onClose: () => void }) {
  return (
    <LessonShell
      stage={SUB_STAGE}
      kicker="Subsystem Deep Dive · 02 / 08 Binder IPC"
      bigLabel="S2"
      sections={SECTIONS}
      checkKey="aosp-subsystem-binder-checks"
      checks={CHECKS}
      onClose={onClose}
      chips={
        <>
          <Chip tone="cyan">角色 · 系统的神经网络</Chip>
          <Chip tone="green">一次拷贝 · 驱动级认证</Chip>
          <Chip tone="plain">主源 · frameworks/native/libs/binder/</Chip>
          <Chip tone="amber">联动 · 阶段 03 / 05</Chip>
        </>
      }
    >
      {({ checks, toggle }) => (
        <>
          {/* I-01 */}
          <section id="bi-position" className="scroll-mt-10">
            <SectionHead no="I-01" title="全景定位" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              Android 每个应用是一个进程，系统服务集中在 system_server——「跨进程调用像本地方法」的体验，全靠 Binder
              演出来。舞台上有四个角色：
            </p>
            <div className="grid sm:grid-cols-2 gap-3.5">
              {FOUR_CAST.map(([k, v], i) => (
                <div key={k} className="group rounded-lg border border-edge bg-pane p-5 transition-all duration-300 hover:border-cyan/40 hover:-translate-y-[2px]">
                  <div className="flex items-baseline gap-3">
                    <span className="font-display font-bold text-2xl text-cyan/80">{`0${i + 1}`}</span>
                    <span className="font-display font-bold text-[15px] text-ink">{k}</span>
                  </div>
                  <p className="mt-2.5 text-[12.5px] leading-relaxed text-dim">{v}</p>
                </div>
              ))}
            </div>
          </section>

          {/* I-02 */}
          <section id="bi-ipc" className="scroll-mt-10">
            <SectionHead no="I-02" title="为什么是 Binder" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              Linux 自带的 IPC 机制都能跨进程传数据，但没有一个同时满足 Android 的三条硬要求：
              <span className="text-ink font-medium">性能、安全、面向对象的接口语义</span>。
            </p>
            <SpecTable head={["机制", "数据拷贝", "身份认证", "在 Android 里的位置"]} rows={IPC_ROWS} />
            <div className="mt-6">
              <OneCopyPath />
            </div>
            <div className="mt-5">
              <Callout tone="note" title="共享内存零拷贝，为什么不用它做服务调用？">
                因为零拷贝的代价是「没有边界」：同步、生命周期、权限全要应用自己管。Binder 用一次拷贝换来
                <span className="font-mono text-[12.5px] text-cyan"> 驱动托管的一切</span>——这是工程取舍，不是技术落后。
              </Callout>
            </div>
          </section>

          {/* I-03 */}
          <section id="bi-transaction" className="scroll-mt-10">
            <SectionHead no="I-03" title="一次事务全旅程" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              同步调用完整穿过三条泳道、七个站点。点「跟踪一次调用」看请求如何下沉内核、唤醒服务端、再把答复送回：
            </p>
            <TransactionPlayer />
          </section>

          {/* I-04 */}
          <section id="bi-structures" className="scroll-mt-10">
            <SectionHead no="I-04" title="核心数据结构" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              读 libbinder 前先认全四张面孔，源码里 90% 的困惑都来自分不清「谁属于进程、谁属于线程」：
            </p>
            <div className="grid sm:grid-cols-2 gap-3.5">
              {STRUCTURES.map(([k, v]) => (
                <div key={k} className="rounded-lg border border-edge bg-pane p-5 transition-all duration-300 hover:border-cyan/40 hover:-translate-y-[2px]">
                  <p className="font-mono text-[13.5px] text-cyan">{k}</p>
                  <p className="mt-2.5 text-[12.5px] leading-relaxed text-dim">{v}</p>
                </div>
              ))}
            </div>
            <div className="mt-6">
              <p className="font-mono text-[11px] tracking-[0.22em] text-faint uppercase mb-3">BC / BR 协议速记（C=Client · S=Server · D=Driver）</p>
              <div className="rounded-lg border border-edge bg-pane divide-y divide-edge/60 overflow-hidden">
                {PROTOCOL.map(([cmd, dir, mean]) => (
                  <div key={cmd} className="flex flex-wrap sm:flex-nowrap items-baseline gap-x-4 gap-y-1 px-5 py-3 transition-colors duration-200 hover:bg-pane2/50">
                    <code className="font-mono text-[12.5px] text-amber sm:w-[230px] shrink-0">{cmd}</code>
                    <span className="font-mono text-[11.5px] text-faint sm:w-[60px] shrink-0">{dir}</span>
                    <span className="text-[13px] text-ink flex-1">{mean}</span>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* I-05 */}
          <section id="bi-aidl" className="scroll-mt-10">
            <SectionHead no="I-05" title="AIDL 解剖" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              AIDL 编译器替你写完了所有样板代码。四步看清从接口定义到跨进程调用的完整链条：
            </p>
            <div className="rounded-lg border border-edge bg-pane p-5">
              <ol className="flex flex-col">
                {AIDL_STEPS.map(([no, t, d], i) => (
                  <li key={no} className="relative flex gap-4 pb-5 last:pb-0">
                    {i < AIDL_STEPS.length - 1 && <span className="absolute left-[13px] top-7 bottom-0 w-px bg-edge" aria-hidden />}
                    <span className="relative z-10 w-7 h-7 rounded-full border border-cyan/40 bg-cyan/[0.08] text-cyan font-mono text-[11px] flex items-center justify-center shrink-0">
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
                title="java · asInterface 的同进程短路"
                code={`public static IService asInterface(IBinder obj) {\n    if (obj == null) return null;\n    // 同进程：本地对象直接返回，永不进驱动\n    IInterface iin = obj.queryLocalInterface(DESCRIPTOR);\n    if (iin != null && iin instanceof IService) return (IService) iin;\n    // 跨进程：包成 Proxy，每次调用 = 一次 transact\n    return new Proxy(obj);\n}`}
                note="判断「这次调用会不会过内核」，就看这一行 queryLocalInterface"
              />
              <Callout tone="tip" title="参数方向 in / out / inout">
                Parcel 序列化是有成本的：in 只序列化传入，out 只回写结果，inout 双向。大对象标对方向，
                一次调用的拷贝量能减半。
              </Callout>
            </div>
          </section>

          {/* I-06 */}
          <section id="bi-sm" className="scroll-mt-10">
            <SectionHead no="I-06" title="ServiceManager 黄页" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              所有系统服务的名字都登记在这里。它自己却从不被「注册」——四个要点：
            </p>
            <div className="grid sm:grid-cols-2 gap-3.5">
              {SM_POINTS.map(([k, v]) => (
                <div key={k} className="rounded-lg border border-edge bg-pane p-5 transition-all duration-300 hover:border-amber/40 hover:-translate-y-[2px]">
                  <p className="font-display font-bold text-[14.5px] text-ink">{k}</p>
                  <p className="mt-2.5 text-[12.5px] leading-relaxed text-dim">{v}</p>
                </div>
              ))}
            </div>
            <div className="mt-5">
              <CodeBlock
                title="terminal · 黄页现场勘查"
                code={`adb shell service list                    # 全部已注册服务\nadb shell service check activity          # 存在性探测\nadb shell dumpsys -l                      # 支持 dump 的服务清单\nadb shell service call window 1           # 直接按 transaction code 拨号（调试用）`}
              />
            </div>
          </section>

          {/* I-07 */}
          <section id="bi-oneway" className="scroll-mt-10">
            <SectionHead no="I-07" title="oneway 与线程池" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              性能问题与诡异卡顿，一半出在这一节。四张卡片把线程模型钉死：
            </p>
            <div className="grid sm:grid-cols-2 gap-3.5">
              {THREAD_CARDS.map(([k, v]) => (
                <div key={k} className="rounded-lg border border-edge bg-pane p-5 transition-all duration-300 hover:border-droid/40 hover:-translate-y-[2px]">
                  <p className="font-display font-bold text-[14.5px] text-ink">{k}</p>
                  <p className="mt-2.5 text-[12.5px] leading-relaxed text-dim">{v}</p>
                </div>
              ))}
            </div>
            <div className="mt-5">
              <Callout tone="warn" title="oneway 洪峰是真实的线上事故">
                客户端高频 oneway 轰炸一个慢服务 → 接收方队列灌满 → 发送方 ioctl 开始阻塞 → 主线程卡死。
                排查方向：<span className="font-mono text-[12.5px] text-amber">debugfs 的 binder/state</span>{" "}
                里能看到每个线程正卡在哪个事务上。
              </Callout>
            </div>
          </section>

          {/* I-08 */}
          <section id="bi-death" className="scroll-mt-10">
            <SectionHead no="I-08" title="死亡通知" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              Binder 内建「讣告系统」：对端进程死亡时，驱动主动通知所有关注者。四步流程：
            </p>
            <div className="rounded-lg border border-edge bg-pane divide-y divide-edge/60 overflow-hidden">
              {DEATH_STEPS.map(([t, d], i) => (
                <div key={t} className="flex items-start gap-4 px-5 py-3.5 transition-colors duration-200 hover:bg-pane2/50">
                  <span className="font-display font-bold text-lg text-droid/70 shrink-0 w-7">{`0${i + 1}`}</span>
                  <p className="text-[13px] leading-relaxed">
                    <span className="text-ink font-medium">{t}</span>
                    <span className="text-faint mx-2">—</span>
                    <span className="text-dim">{d}</span>
                  </p>
                </div>
              ))}
            </div>
            <div className="mt-5">
              <CodeBlock
                title="java · 监听一个系统服务的生死"
                code={`IBinder b = ServiceManager.getService("activity");\nb.linkToDeath(() -> {\n    // binderDied：运行在 binder 池线程！\n    Log.w("DEMO", "AMS 进程已死，准备重连");\n}, 0);`}
                note="system_server 重启后句柄失效，正确姿势是重新 getService 再注册一次监听"
              />
            </div>
          </section>

          {/* I-09 */}
          <section id="bi-security" className="scroll-mt-10">
            <SectionHead no="I-09" title="安全模型" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              「你是谁」这个问题，Binder 在驱动层就替你回答了——三道防线：
            </p>
            <div className="grid sm:grid-cols-3 gap-3.5">
              {SECURITY_CARDS.map(([k, v]) => (
                <div key={k} className="rounded-lg border border-edge bg-pane p-5 transition-all duration-300 hover:border-rose/40 hover:-translate-y-[2px]">
                  <p className="font-display font-bold text-[14px] text-ink">{k}</p>
                  <p className="mt-2.5 text-[12px] leading-relaxed text-dim">{v}</p>
                </div>
              ))}
            </div>
            <div className="mt-5">
              <Callout tone="note" title="为什么不能在 onTransact 里信任客户端传来的 UID？">
                因为参数可以被任意伪造——只有{" "}
                <span className="font-mono text-[12.5px] text-cyan">Binder.getCallingUid()</span>{" "}
                读的是驱动写入的内核数据。所有权限判断必须基于它，这是 Android 安全审计的第一条铁律。
              </Callout>
            </div>
          </section>

          {/* I-10 */}
          <section id="bi-src" className="scroll-mt-10">
            <SectionHead no="I-10" title="源码索引（点按复制）" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              Binder 横跨「Java 框架 → C++ 库 → 内核驱动」三层，四组路径带你穿透全栈：
            </p>
            <SrcIndex />
          </section>

          {/* I-11 */}
          <section id="bi-debug" className="scroll-mt-10">
            <SectionHead no="I-11" title="调试武器库" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              三组命令，从「全局普查」到「单事务开膛」：
            </p>
            <div className="space-y-5">
              <CodeBlock
                title="普查 · 注册表与统计"
                code={`adb shell service list | wc -l              # 当前服务总数\nadb shell dumpsys binder                      # 驱动级统计（userdebug）\nadb shell cat /proc/binder/stats              # 事务吞吐与失败计数`}
              />
              <CodeBlock
                title="开膛 · debugfs 看每个线程在干什么"
                code={`adb shell su -c 'cat /sys/kernel/debug/binder/state'\n# 输出里逐进程列出：\n#   thread 1234: 正在处理来自 pid 890 的事务\n#   pending transaction: to pid 890, code 3\n# 谁卡住谁、卡在哪个 code，一目了然`}
              />
              <CodeBlock
                title="动态追踪 · bpftrace 抓活事务"
                code={`# 需要 root 且内核开启 BPF\nbpftrace -e 'kprobe:binder_transaction {\n  printf(\"txn from pid %d\\n\", pid);\n}'`}
                note="真机上可用 perfetto 的 binder track 替代，无需 bpftrace"
              />
            </div>
          </section>

          {/* I-12 */}
          <section id="bi-checks" className="scroll-mt-10">
            <SectionHead no="I-12" title="实践清单" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              六项练习全部点亮，Binder 才算真正吃透。进度自动保存，右上角圆环同步计数：
            </p>
            <Checklist
              items={CHECKS}
              state={checks}
              toggle={toggle}
              milestone="IB"
              completeMsg="Binder IPC 深度篇通关。神经网络已透明——回去看 Framework，满眼都是 transact。"
            />
          </section>

          {/* I-13 */}
          <section id="bi-faq" className="scroll-mt-10">
            <SectionHead no="I-13" title="常见坑与排障" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              Binder 的坑集中在「语义误解」与「容量假设」上，五个高频场景：
            </p>
            <FaqList faqs={FAQS} />
          </section>
        </>
      )}
    </LessonShell>
  );
}
