import type { ReactNode } from "react";
import { MaskHeading, Reveal } from "../lib";

type SpecialDef = {
  href: string;
  no: string;
  glow: string;
  border: string;
  title: ReactNode;
  accent: string;
  desc: ReactNode;
  stats: [string, string][];
  statColor: string;
};

const SPECIALS: SpecialDef[] = [
  {
    href: "#/repo",
    no: "01",
    glow: "group-hover:bg-droid/[0.12] bg-droid/[0.07]",
    border: "hover:border-droid/70 hover:shadow-[0_28px_70px_-24px_rgba(61,220,132,0.35)]",
    title: (
      <>
        repo<span className="text-droid">：</span>指挥千仓的总谱
      </>
    ),
    accent: "Special · 01",
    desc: "AOSP 不是一个仓库，而是 1300+ 个 git 仓库的联邦。这份专题把 manifest 语法、sync 六拍、镜像加速与上游提交流拆成可交互的模型——读懂它，「同步源码」不再是黑箱咒语。",
    stats: [
      ["8", "章节"],
      ["2", "交互模型"],
      ["13", "可复制命令"],
    ],
    statColor: "text-droid",
  },
  {
    href: "#/architecture",
    no: "02",
    glow: "group-hover:bg-amber/[0.12] bg-amber/[0.07]",
    border: "hover:border-amber/70 hover:shadow-[0_28px_70px_-24px_rgba(255,180,84,0.3)]",
    title: (
      <>
        架构概览<span className="text-amber">：</span>五层塔解剖
      </>
    ),
    accent: "Special · 02",
    desc: "从应用层到 Linux 内核：五层、四道边界、一次纵贯全塔的点击旅程。官方那张经典架构图，在这里被逐层拆开——每一层住着谁、说什么语言、跨层要守什么规矩。",
    stats: [
      ["5", "个层"],
      ["4", "跨层边界"],
      ["8", "Mainline 模块"],
    ],
    statColor: "text-amber",
  },
  {
    href: "#/flagging",
    no: "03",
    glow: "group-hover:bg-cyan/[0.12] bg-cyan/[0.07]",
    border: "hover:border-cyan/70 hover:shadow-[0_28px_70px_-24px_rgba(86,200,216,0.3)]",
    title: (
      <>
        功能发布标志<span className="text-cyan">：</span>开关的艺术
      </>
    ),
    accent: "Special · 03",
    desc: "一份 .aconfig 声明如何让新功能「编进镜像却默认关闭」？这个专题讲透 aconfig 标志体系：只读与读写的分界、运行时翻转、发布配置与标志的一生。",
    stats: [
      ["9", "章节"],
      ["1", "交互控制台"],
      ["5", "高频 FAQ"],
    ],
    statColor: "text-cyan",
  },
];

const SPECIAL_PLANNED = [
  {
    title: "调试武器库",
    en: "Debug Arsenal",
    desc: "logcat 过滤器、Perfetto 轨道、tombstone 解剖与 bugreport 速读——把「凭感觉排查」升级成证据链。",
    tag: "筹备中",
  },
  {
    title: "版本考古学",
    en: "Version Archaeology",
    desc: "用 git log 与 cs.android.com 追溯一个 API 的十年演进，读懂 Android 的「为什么变成现在这样」。",
    tag: "规划中",
  },
];

function SpecialCard({ s, wide, delay }: { s: SpecialDef; wide?: boolean; delay: number }) {
  return (
    <Reveal delay={delay} className={wide ? "md:col-span-2" : ""}>
      <a
        href={s.href}
        className={`group relative block h-full overflow-hidden rounded-xl border border-edge bg-pane p-7 transition-all duration-500 hover:-translate-y-1 ${s.border}`}
      >
        <div className={`absolute -top-24 -right-24 w-[300px] h-[300px] rounded-full blur-[90px] transition-all duration-500 ${s.glow}`} aria-hidden />
        <div className="relative flex h-full flex-col">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-mono text-[10.5px] tracking-[0.26em] text-droid uppercase">{s.accent}</span>
            <span className="inline-flex items-center gap-1.5 font-mono text-[10.5px] px-2 py-0.5 rounded border border-droid/40 bg-droid/[0.08] text-droid">
              <span className="live-dot inline-block w-1.5 h-1.5 rounded-full bg-droid" />
              已开放 · 独立页面
            </span>
          </div>
          <h3 className="mt-5 font-display font-bold text-2xl sm:text-[1.7rem] text-ink tracking-tight leading-tight">{s.title}</h3>
          <p className="mt-3.5 max-w-xl text-[13.5px] leading-[1.85] text-dim">{s.desc}</p>
          <dl className="mt-6 flex flex-wrap gap-x-9 gap-y-3">
            {s.stats.map(([v, k]) => (
              <div key={k}>
                <dt className={`font-display font-bold text-[1.45rem] leading-none ${s.statColor}`}>{v}</dt>
                <dd className="mt-1 font-mono text-[10.5px] tracking-wider text-faint">{k}</dd>
              </div>
            ))}
          </dl>
          <span className={`mt-auto pt-6 inline-flex items-center gap-2.5 font-display font-bold text-[14px] ${s.statColor}`}>
            进入专题
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" className="transition-transform duration-300 group-hover:translate-x-1.5">
              <path d="M5 12h14m-6-6 6 6-6 6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
        </div>
      </a>
    </Reveal>
  );
}

export function Specials() {
  return (
    <section id="specials" className="relative z-10 scroll-mt-20 border-t border-edge/70">
      <div className="mx-auto max-w-7xl px-5 lg:px-8 py-24 lg:py-28">
        <MaskHeading
          kicker="05 · Specials"
          title="专题深潜"
          desc="主线按阶段纵切，专题按主题横切。每个专题深挖一个绕不开的核心概念——从首页出发，独立成页，随时往返。"
        />

        <div className="mt-12 grid md:grid-cols-3 gap-5">
          <SpecialCard s={SPECIALS[0]} wide delay={80} />
          <SpecialCard s={SPECIALS[1]} delay={160} />
          <SpecialCard s={SPECIALS[2]} wide delay={120} />

          {/* 筹备中占位 */}
          <div className="flex flex-col gap-5">
            {SPECIAL_PLANNED.map((s, i) => (
              <Reveal key={s.title} delay={200 + i * 90} className="flex-1">
                <div className="group h-full rounded-xl border border-dashed border-edge2/70 bg-pane/50 p-6 transition-all duration-300 hover:border-edge2 hover:bg-pane/80">
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-mono text-[10.5px] tracking-[0.26em] text-faint uppercase">Special · 0{i + 4}</span>
                    <span className="font-mono text-[10.5px] px-2 py-0.5 rounded border border-amber/30 bg-amber/[0.06] text-amber">{s.tag}</span>
                  </div>
                  <h4 className="mt-4 font-display font-bold text-lg text-ink">{s.title}</h4>
                  <p className="font-mono text-[10.5px] tracking-wider text-faint uppercase mt-0.5">{s.en}</p>
                  <p className="mt-3 text-[12.5px] leading-[1.85] text-dim">{s.desc}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
