import type { ReactNode } from "react";
import { MaskHeading, Reveal } from "../lib";

const SPECIAL_REPO_STATS: [string, string][] = [
  ["8", "章节"],
  ["2", "交互模型"],
  ["13", "可复制命令"],
  ["5", "高频 FAQ"],
];

const SPECIAL_FLAG_STATS: [string, string][] = [
  ["9", "章节"],
  ["1", "实时标志控制台"],
  ["9", "可复制命令"],
  ["5", "高频 FAQ"],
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

function FeaturedCard({
  href,
  no,
  glow,
  border,
  title,
  accentWord,
  desc,
  stats,
  statColor,
  delay,
}: {
  href: string;
  no: string;
  glow: string;
  border: string;
  title: ReactNode;
  accentWord: string;
  desc: ReactNode;
  stats: [string, string][];
  statColor: string;
  delay: number;
}) {
  return (
    <Reveal delay={delay} className="h-full">
      <a
        href={href}
        className={`group relative block h-full overflow-hidden rounded-xl border ${border} bg-pane p-7 sm:p-8 transition-all duration-500 hover:-translate-y-1 hover:shadow-[0_28px_70px_-24px_rgba(61,220,132,0.3)]`}
      >
        <div className={`absolute -top-24 -right-24 w-[280px] h-[280px] rounded-full ${glow} blur-[90px] transition-all duration-500`} aria-hidden />
        <div className="relative">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-mono text-[10.5px] tracking-[0.26em] text-droid uppercase">{no}</span>
            <span className="inline-flex items-center gap-1.5 font-mono text-[10.5px] px-2 py-0.5 rounded border border-droid/40 bg-droid/[0.08] text-droid">
              <span className="live-dot inline-block w-1.5 h-1.5 rounded-full bg-droid" />
              已开放 · 独立页面
            </span>
          </div>
          <h3 className="mt-5 font-display font-bold text-[1.7rem] sm:text-3xl text-ink tracking-tight leading-tight">
            {title}
            <span className={accentWord}>：</span>
          </h3>
          <p className="mt-4 max-w-xl text-[13.5px] leading-[1.9] text-dim">{desc}</p>
          <dl className="mt-6 flex flex-wrap gap-x-8 gap-y-3.5">
            {stats.map(([v, k]) => (
              <div key={k}>
                <dt className={`font-display font-bold text-[1.4rem] leading-none ${statColor}`}>{v}</dt>
                <dd className="mt-1 font-mono text-[10px] tracking-wider text-faint">{k}</dd>
              </div>
            ))}
          </dl>
          <span className="mt-7 inline-flex items-center gap-2.5 font-display font-bold text-[13.5px] text-droid">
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
          desc="主线按阶段纵切，专题按工具横切。每个专题深挖一件绕不开的利器——从首页出发，独立成页，随时往返。"
        />

        {/* 两个已开放专题 */}
        <div className="mt-12 grid lg:grid-cols-2 gap-5">
          <FeaturedCard
            href="#/repo"
            no="Special · 01"
            glow="bg-droid/[0.09] group-hover:bg-droid/[0.14]"
            border="border-droid/30 hover:border-droid/70"
            title={<>repo</>}
            accentWord="text-droid"
            desc="AOSP 不是一个仓库，而是 1300+ 个 git 仓库的联邦。这份专题把 manifest 语法、sync 六拍、镜像加速与上游提交流拆成可交互的模型——读懂它，「同步源码」不再是黑箱咒语。"
            stats={SPECIAL_REPO_STATS}
            statColor="text-droid"
            delay={80}
          />
          <FeaturedCard
            href="#/flagging"
            no="Special · 02"
            glow="bg-amber/[0.09] group-hover:bg-amber/[0.14]"
            border="border-amber/30 hover:border-amber/70"
            title={<>功能发布标志</>}
            accentWord="text-amber"
            desc="Android 15 起，aconfig 把「这个功能要不要上」从代码里抽出来，变成一个可声明、可发布、可回收的开关。一份代码、一条主干，功能按发布精准投放——trunk-stable 开发的基石。"
            stats={SPECIAL_FLAG_STATS}
            statColor="text-amber"
            delay={160}
          />
        </div>

        {/* 筹备中占位 */}
        <div className="mt-5 grid sm:grid-cols-2 gap-5">
          {SPECIAL_PLANNED.map((s, i) => (
            <Reveal key={s.title} delay={240 + i * 90}>
              <div className="group h-full rounded-xl border border-dashed border-edge2/70 bg-pane/50 p-6 transition-all duration-300 hover:border-edge2 hover:bg-pane/80">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono text-[10.5px] tracking-[0.26em] text-faint uppercase">Special · 0{i + 3}</span>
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
    </section>
  );
}
