import { useEffect, useState } from "react";
import type { Stage } from "./data";
import type { Check, Faq, LessonSection } from "./lessonKit";
import { Callout, Checklist, FaqList, LessonShell, SectionHead, SpecTable } from "./lessonKit";
import { Chip, CodeBlock, useReducedMotion } from "./lib";

const SUB_STAGE: Stage = {
  id: "sub-binder", no: "02", title: "Binder IPC", en: "Binder Driver · Deep Dive", hours: "", tone: "cyan",
  goal: "Binder 是 Android 的神经网络：一次 ioctl 完成跨进程调用，一次拷贝完成数据投递。本篇从用户态代理一路拆到内核驱动，把事务的完整旅程走一遍。",
  modules: [],
};

const SECTIONS: LessonSection[] = [
  { id: "ib-position", no: "I-01", title: "全景定位" },
  { id: "ib-why", no: "I-02", title: "为什么是 Binder" },
  { id: "ib-trip", no: "I-03", title: "一次事务全旅程" },
  { id: "ib-struct", no: "I-04", title: "核心数据结构" },
  { id: "ib-aidl", no: "I-05", title: "AIDL 解剖" },
  { id: "ib-sm", no: "I-06", title: "ServiceManager 黄页" },
  { id: "ib-oneway", no: "I-07", title: "oneway 与线程池" },
  { id: "ib-death", no: "I-08", title: "死亡通知" },
  { id: "ib-src", no: "I-09", title: "源码索引（点按复制）" },
  { id: "ib-debug", no: "I-10", title: "调试武器库" },
  { id: "ib-checks", no: "I-11", title: "实践清单" },
  { id: "ib-faq", no: "I-12", title: "常见坑与排障" },
];

const ACTORS = [
  ["Client", "持有 Proxy，调用像本地方法——实际每次都是跨进程"],
  ["Server", "注册 Stub 实现，Binder 线程池里醒来处理事务"],
  ["ServiceManager", "全局黄页：名字 ↔ 句柄的注册表，自己也是 Binder 服务（句柄 0）"],
  ["binder 驱动", "内核态的总机：路由事务、唤醒线程、映射内存，一次拷贝在这里发生"],
] as const;

const IPC_ROWS = [
  ["管道 / FIFO", "2 次拷贝", "亲缘进程", "简单字节流，无服务概念"],
  ["Socket", "2 次拷贝", "任意（含网络）", "通用但开销大，非 Android 主路径"],
  ["共享内存", "0 次拷贝", "需自行同步", "最快但无内核仲裁，易错"],
  ["Binder", "1 次拷贝", "任意进程", "内核级身份认证 + 线程调度 + 对象传递"],
] as const;

type TripStep = { lane: "client" | "kernel" | "server"; name: string; code: string; desc: string };
const TRIP: TripStep[] = [
  { lane: "client", name: "proxy.transact", code: "BpInterface / Proxy", desc: "调用方把参数写入 Parcel，发起 transact——同步调用在这里阻塞等待回复。" },
  { lane: "kernel", name: "BC_TRANSACTION", code: "ioctl(BINDER_WRITE_READ)", desc: "IPCThreadState 把命令交给驱动：这是用户态与内核态的分界线。" },
  { lane: "kernel", name: "驱动路由 + 拷贝", code: "binder_transaction()", desc: "驱动按句柄找到目标进程与线程，copy_from_user 一次写入共享映射区——一次拷贝完成。" },
  { lane: "kernel", name: "BR_TRANSACTION", code: "唤醒目标线程", desc: "Binder 线程池里休眠的线程被唤醒，带着事务数据返回用户态。" },
  { lane: "server", name: "onTransact 分发", code: "BnInterface / Stub", desc: "按 transaction code 路由到真实实现，参数从 Parcel 里拆箱。" },
  { lane: "server", name: "BC_REPLY", code: "写回结果", desc: "服务端把返回值写入 Parcel，经同一条通道送回——同步调用此刻才解除阻塞。" },
  { lane: "client", name: "BR_REPLY", code: "调用方收到回复", desc: "transact 返回，结果拆箱，一次完整的远程调用画上句号。" },
];
const LANE_META: Record<TripStep["lane"], { label: string; cls: string }> = {
  client: { label: "Client 进程", cls: "text-cyan border-cyan/40 bg-cyan/[0.08]" },
  kernel: { label: "binder 驱动", cls: "text-amber border-amber/40 bg-amber/[0.08]" },
  server: { label: "Server 进程", cls: "text-droid border-droid/40 bg-droid/[0.08]" },
};

const STRUCTS = [
  ["Parcel", "二进制序列化容器", "跨进程的数据箱子：支持基本类型、IBinder 与文件描述符"],
  ["ProcessState", "进程级单例", "打开 /dev/binder，管理 mmap 的共享映射区"],
  ["IPCThreadState", "线程级单例", "每线程一份收发缓冲，talkWithDriver 是与驱动对话的唯一出口"],
  ["Bp / Bn", "代理 / 骨架", "AIDL 生成的两端：Bp 在客户端打包，Bn 在服务端拆包分发"],
] as const;

const BR_BC = [
  ["BC_TRANSACTION", "→", "客户端发起调用"],
  ["BC_REPLY", "→", "服务端写回结果"],
  ["BC_FREE_BUFFER", "→", "释放驱动里的共享缓冲"],
  ["BR_TRANSACTION", "←", "服务端收到调用"],
  ["BR_REPLY", "←", "客户端收到回复"],
  ["BR_DEAD_BINDER", "←", "对端死亡通知送达"],
] as const;

const POOL_CARDS = [
  ["线程池", "默认 15 个工作线程 + 主线程；服务端并发能力由它决定，打满后新事务排队"],
  ["oneway 语义", "异步：数据塞进队列即返回。代价：无返回值、无同步错误、可能乱序"],
  ["缓冲区上限", "每个进程 1 MB - 8 KB 的共享映射区——跨进程大数据必须走共享内存或 fd"],
  ["顺序性", "同一对端、同一 Binder 对象的同步调用保序；oneway 与多线程下不保证"],
] as const;

type SrcItem = { path: string; note: string };
const SRC_INDEX: { group: string; items: SrcItem[] }[] = [
  { group: "用户态库", items: [
    { path: "frameworks/native/libs/binder/", note: "libbinder：IPCThreadState、Parcel、ProcessState" },
    { path: "frameworks/native/libs/binder/ndk/", note: "NDK 版 Binder（AIDL NDK backend）" },
    { path: "frameworks/base/core/java/android/os/", note: "Java 侧：Binder、IBinder、Parcel" },
  ]},
  { group: "服务管理", items: [
    { path: "frameworks/native/cmds/servicemanager/", note: "ServiceManager 本体" },
    { path: "frameworks/base/core/java/android/os/ServiceManager.java", note: "Java 侧黄页 API" },
  ]},
  { group: "内核驱动", items: [
    { path: "kernel/common/drivers/android/binder.c", note: "驱动主体：事务路由与线程调度" },
    { path: "kernel/common/drivers/android/binder_alloc.c", note: "共享映射区分配器（一次拷贝的家）" },
  ]},
];

const FAQS: Faq[] = [
  { q: "IBinder、Binder、Stub、Proxy 到底什么关系？", a: "IBinder 是接口契约；Binder 是本地实现类；Stub 是 AIDL 生成的服务端骨架（继承 Binder）；Proxy 是生成的客户端代理（实现同接口）。asInterface 就是在这两者之间做选择的开关。" },
  { q: "TransactionTooLargeException 怎么根治？", a: "Binder 缓冲区每进程只有 1 MB - 8 KB，且被该进程所有事务共享。根治不是分片传，而是换通道：大内存用 MemoryFile/共享内存，文件用 ParcelFileDescriptor 传 fd。" },
  { q: "oneway 调用「丢了」怎么办？", a: "oneway 没有返回值也没有同步错误通道：队列满会直接返回 DEAD_OBJECT 或被丢弃。可靠语义请改用同步调用 + 显式 ACK，或用死亡通知兜底。" },
  { q: "服务端线程池打满有什么征兆？", a: "客户端同步调用普遍变慢甚至超时，dumpsys 里能看到 binder 线程全部 active。常见诱因：服务端处理里又发起慢速同步跨进程调用形成链式等待——Binder 不防递归死锁。" },
  { q: "为什么 Binder 不用 socket 实现？", a: "socket 要两次拷贝、无内核级身份认证、也没有线程调度与死亡通知。Binder 把这些全做进了驱动：安全、高效、语义完整。" },
];

const CHECKS: Check[] = [
  { id: "c1", text: "默写 BC/BR 六种命令的方向与含义" },
  { id: "c2", text: "讲清「一次拷贝」中 mmap 共享区扮演的角色" },
  { id: "c3", text: "手写一个 AIDL 接口，说清生成物三件套" },
  { id: "c4", text: "用 service list 与 service check 勘查真实注册表" },
  { id: "c5", text: "实现 linkToDeath，杀掉服务端验证通知到达" },
  { id: "c6", text: "解释 getCallingUid 为什么不可伪造" },
];

function TripPlayer() {
  const reduced = useReducedMotion();
  const [cur, setCur] = useState(0);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (!playing) return;
    if (cur >= TRIP.length - 1) { setPlaying(false); return; }
    const t = window.setTimeout(() => setCur((c) => c + 1), 1500);
    return () => window.clearTimeout(t);
  }, [playing, cur]);
  const play = () => {
    if (reduced) { setCur(TRIP.length - 1); return; }
    setCur(0);
    setPlaying(true);
  };
  const s = TRIP[cur];
  const lane = LANE_META[s.lane];
  return (
    <div className="rounded-lg border border-edge bg-pane overflow-hidden">
      <div className="flex items-center justify-between px-5 h-12 border-b border-edge bg-pane2/60">
        <span className="font-mono text-[11.5px] text-dim"><span className="text-droid">$</span> binder --trace-one-transaction</span>
        <div className="flex items-center gap-2">
          {playing && <span className="hidden sm:flex items-center gap-1.5 font-mono text-[10.5px] text-amber"><span className="live-dot inline-block w-1.5 h-1.5 rounded-full bg-amber" />跟踪中</span>}
          <button onClick={play} className="font-mono text-[11.5px] px-3 py-1.5 rounded border border-droid/40 bg-droid/[0.08] text-droid hover:bg-droid/[0.15] transition-colors duration-200 flex items-center gap-1.5">
            <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15l13-7.5L7 4.5Z" /></svg>
            {reduced ? "直接到终点" : cur === TRIP.length - 1 && !playing ? "重新跟踪" : "跟踪一次事务"}
          </button>
        </div>
      </div>
      <div className="grid lg:grid-cols-[310px_1fr]">
        <div className="border-b lg:border-b-0 lg:border-r border-edge p-4">
          <ol className="relative">
            <span className="absolute left-[9px] top-2 bottom-2 w-px bg-edge" aria-hidden />
            {TRIP.map((j, i) => {
              const state = i < cur ? "past" : i === cur ? "now" : "future";
              const jlane = LANE_META[j.lane];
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
                      <span className={`block font-mono text-[9.5px] mt-0.5 ${state === "now" ? jlane.cls.split(" ")[0] : "text-faint"}`}>{jlane.label}</span>
                    </span>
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
            <span className={`font-mono text-[10.5px] px-2 py-0.5 rounded border ${lane.cls}`}>{lane.label}</span>
          </div>
          <p className="mt-3.5 text-[13.5px] leading-[1.9] text-dim">{s.desc}</p>
          <div className="mt-auto pt-5">
            <p className="font-mono text-[10.5px] tracking-[0.22em] text-faint uppercase mb-2">对应代码</p>
            <code className="inline-block font-mono text-[12px] px-3 py-1.5 rounded bg-abyss border border-edge text-cyan/90">{s.code}</code>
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
        {[{ id: "binder" as const, name: "Binder · 一次拷贝" }, { id: "pipe" as const, name: "管道 · 两次拷贝" }].map((x) => (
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

export function SubsystemBinder({ onClose }: { onClose: () => void }) {
  return (
    <LessonShell stage={SUB_STAGE} kicker="Subsystem Deep Dive · 02 / 08 Binder IPC" bigLabel="S2" sections={SECTIONS} checkKey="aosp-subsystem-binder-checks" checks={CHECKS} onClose={onClose}
      chips={<><Chip tone="cyan">角色 · 系统的神经网络</Chip><Chip tone="plain">一次 ioctl · 一次拷贝</Chip><Chip tone="green">主源 · libs/binder + drivers/android</Chip><Chip tone="amber">联动 · 阶段 03 服务全家福</Chip></>}
    >
      {({ checks, toggle }) => (
        <>
          <section id="ib-position" className="scroll-mt-10">
            <SectionHead no="I-01" title="全景定位" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">应用调 <span className="font-mono text-[13px] text-cyan">getSystemService()</span> 拿到的每一个对象，背后都是一条 Binder 链路。舞台上共四个角色：</p>
            <div className="grid sm:grid-cols-2 gap-3.5">
              {ACTORS.map(([t, d]) => (
                <div key={t} className="group rounded-lg border border-edge bg-pane p-5 transition-all duration-300 hover:border-cyan/40 hover:-translate-y-[2px]">
                  <p className="font-display font-bold text-[14.5px] text-ink">{t}</p>
                  <p className="mt-2.5 text-[12.5px] leading-relaxed text-dim">{d}</p>
                </div>
              ))}
            </div>
          </section>

          <section id="ib-why" className="scroll-mt-10">
            <SectionHead no="I-02" title="为什么是 Binder" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">Linux 自带一堆 IPC，Android 却自己造了 Binder。横向一比就明白了：</p>
            <SpecTable head={["机制", "拷贝次数", "适用", "短板 / 特长"]} rows={IPC_ROWS} />
            <div className="mt-6">
              <p className="font-mono text-[11px] tracking-[0.22em] text-faint uppercase mb-3">一次拷贝的内存走法 · 可切换对比</p>
              <CopyLab />
            </div>
          </section>

          <section id="ib-trip" className="scroll-mt-10">
            <SectionHead no="I-03" title="一次事务全旅程" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">点「跟踪一次事务」，看一个同步调用如何穿过三条泳道、七个站点——<span className="text-ink font-medium">BC 是写给驱动的命令，BR 是驱动给你的回复</span>：</p>
            <TripPlayer />
          </section>

          <section id="ib-struct" className="scroll-mt-10">
            <SectionHead no="I-04" title="核心数据结构" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">用户态侧的四张面孔：</p>
            <div className="grid sm:grid-cols-2 gap-3.5">
              {STRUCTS.map(([t, s, d]) => (
                <div key={t} className="rounded-lg border border-edge bg-pane p-5 transition-all duration-300 hover:border-cyan/40 hover:-translate-y-[2px]">
                  <div className="flex items-baseline gap-3">
                    <span className="font-display font-bold text-[14.5px] text-ink font-mono">{t}</span>
                    <span className="text-[11px] text-faint">{s}</span>
                  </div>
                  <p className="mt-2.5 text-[12.5px] leading-relaxed text-dim">{d}</p>
                </div>
              ))}
            </div>
            <div className="mt-6">
              <p className="font-mono text-[11px] tracking-[0.22em] text-faint uppercase mb-3">BC / BR 协议速记</p>
              <div className="rounded-lg border border-edge bg-pane divide-y divide-edge/60 overflow-hidden">
                {BR_BC.map(([cmd, dir, mean]) => (
                  <div key={cmd} className="flex items-baseline gap-x-4 px-5 py-2.5 transition-colors duration-200 hover:bg-pane2/50">
                    <code className="font-mono text-[12.5px] text-amber w-[170px] shrink-0">{cmd}</code>
                    <span className={`font-mono text-[12px] ${dir === "→" ? "text-cyan" : "text-droid"}`}>{dir}</span>
                    <span className="text-[13px] text-dim">{mean}</span>
                  </div>
                ))}
              </div>
            </div>
          </section>

          <section id="ib-aidl" className="scroll-mt-10">
            <SectionHead no="I-05" title="AIDL 解剖" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">AIDL 把 Binder 的所有样板自动化。asInterface 是其中的开关：</p>
            <div className="space-y-5">
              <CodeBlock
                title="aidl → java · asInterface 的开关逻辑"
                code={`public static IMyService asInterface(IBinder obj) {\n    IInterface iin = obj.queryLocalInterface(DESCRIPTOR);\n    if (iin != null && iin instanceof IMyService) {\n        return (IMyService) iin;      // 同进程：本地直连\n    }\n    return new Proxy(obj);            // 跨进程：包装代理\n}`}
                note="queryLocalInterface 是同进程优化的关键：连 Binder 都不用过"
              />
              <Callout tone="tip" title="参数方向是性能开关">in / out / inout 决定 Parcel 拷贝几个方向。只读数据标 in，回写容器标 out——少一个方向就少一次序列化。</Callout>
            </div>
          </section>

          <section id="ib-sm" className="scroll-mt-10">
            <SectionHead no="I-06" title="ServiceManager 黄页" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">所有「按名找服务」的故事都从它开始。句柄 0 是公理：不需要被查，所有进程默认就有它。</p>
            <div className="space-y-5">
              <CodeBlock
                title="terminal · 勘查黄页"
                code={`adb shell service list | head -20    # 当前注册表\nadb shell service check activity     # 单点查询\nadb shell dumpsys -l                 # 支持 dump 的服务一览`}
              />
              <Callout tone="note" title="注册即门禁">addService 会被 SELinux 审查：哪个域能注册什么名字，sepolicy 里写得明明白白。自定义系统服务起不来，先查这里。</Callout>
            </div>
          </section>

          <section id="ib-oneway" className="scroll-mt-10">
            <SectionHead no="I-07" title="oneway 与线程池" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">并发模型四要点：</p>
            <div className="grid sm:grid-cols-2 gap-3.5">
              {POOL_CARDS.map(([t, d]) => (
                <div key={t} className="rounded-lg border border-edge bg-pane p-5 transition-all duration-300 hover:border-cyan/40 hover:-translate-y-[2px]">
                  <p className="font-display font-bold text-[14.5px] text-ink">{t}</p>
                  <p className="mt-2.5 text-[12.5px] leading-relaxed text-dim">{d}</p>
                </div>
              ))}
            </div>
            <div className="mt-5">
              <Callout tone="warn" title="oneway 洪峰事故">输入派发就是最大的 oneway 消费方。如果某个应用进程卡死，派给它的事件会堆积占满缓冲区——其他应用跟着收不到触摸。系统对此的兜底是 ANR 弹窗与进程查杀。</Callout>
            </div>
          </section>

          <section id="ib-death" className="scroll-mt-10">
            <SectionHead no="I-08" title="死亡通知" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">对端进程随时可能死，Binder 内置了讣告系统：</p>
            <div className="space-y-5">
              <CodeBlock
                title="java · 可运行的最小示例"
                code={`binder.linkToDeath(new IBinder.DeathRecipient() {\n    @Override\n    public void binderDied() {\n        Log.w(TAG, "对端进程已死，清理本地引用");\n    }\n}, 0);`}
                note="链路：linkToDeath 登记 → 驱动记账 → 进程消亡 → BR_DEAD_BINDER 送达"
              />
            </div>
          </section>

          <section id="ib-src" className="scroll-mt-10">
            <SectionHead no="I-09" title="源码索引（点按复制）" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">Binder 横跨 Java、C++ 与内核三层：</p>
            <SrcIndex />
          </section>

          <section id="ib-debug" className="scroll-mt-10">
            <SectionHead no="I-10" title="调试武器库" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">三件武器：</p>
            <div className="space-y-5">
              <CodeBlock title="武器 1 · 注册表普查" code={`adb shell service list\nadb shell dumpsys <服务名>          # 每个服务自带 dump 接口`} />
              <CodeBlock
                title="武器 2 · 驱动状态开膛"
                code={`adb shell su -c cat /sys/kernel/debug/binder/state\n# 每个进程的 binder 线程、待处理事务、死亡通知一览无余`}
                note="需要 userdebug + root；生产内核通常关闭 debugfs"
              />
            </div>
          </section>

          <section id="ib-checks" className="scroll-mt-10">
            <SectionHead no="I-11" title="实践清单" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">六项全部点亮即视为吃透本子系统：</p>
            <Checklist items={CHECKS} state={checks} toggle={toggle} milestone="IB" completeMsg="Binder IPC 深度篇通关。神经网络已看清——下一章去见它供养的系统服务们。" />
          </section>

          <section id="ib-faq" className="scroll-mt-10">
            <SectionHead no="I-12" title="常见坑与排障" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">Binder 的误区几乎都围绕「关系」与「边界」：</p>
            <FaqList faqs={FAQS} />
          </section>
        </>
      )}
    </LessonShell>
  );
}
