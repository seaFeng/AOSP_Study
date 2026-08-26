import { MaskHeading, Reveal } from "../lib";

const SPECIAL_REPO_STATS: [string, string][] = [
  ["8", "章节"],
  ["2", "交互模型"],
  ["13", "可复制命令"],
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

export function Specials() {
  return (
    <section id="specials" className="relative z-10 scroll-mt-20 border-t border-edge/70">
      <div className="mx-auto max-w-7xl px-5 lg:px-8 py-24 lg:py-28">
        <MaskHeading
          kicker="05 · Specials"
          title="专题深潜"
          desc="主线按阶段纵切，专题按工具横切。每个专题深挖一件绕不开的利器——从首页出发，独立成页，随时往返。"
        />

        <div className="mt-12 grid md:grid-cols-3 gap-5">
          {/* 主推：repo 专题 */}
          <Reveal delay={80} className="md:col-span-2">
            <a
              href="#/repo"
              className="group relative block h-full overflow-hidden rounded-xl border border-droid/30 bg-pane p-7 sm:p-9 transition-all duration-500 hover:border-droid/70 hover:-translate-y-1 hover:shadow-[0_28px_70px_-24px_rgba(61,220,132,0.35)]"
            >
              <div className="absolute -top-24 -right-24 w-[300px] h-[300px] rounded-full bg-droid/[0.07] blur-[90px] transition-all duration-500 group-hover:bg-droid/[0.12]" aria-hidden />
              <div className="relative">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-mono text-[10.5px] tracking-[0.26em] text-droid uppercase">Special · 01</span>
                  <span className="inline-flex items-center gap-1.5 font-mono text-[10.5px] px-2 py-0.5 rounded border border-droid/40 bg-droid/[0.08] text-droid">
                    <span className="live-dot inline-block w-1.5 h-1.5 rounded-full bg-droid" />
                    已开放 · 独立页面
                  </span>
                </div>
                <h3 className="mt-5 font-display font-bold text-3xl sm:text-4xl text-ink tracking-tight leading-tight">
                  repo<span className="text-droid">：</span>指挥千仓的总谱
                </h3>
                <p className="mt-4 max-w-xl text-[14px] leading-[1.9] text-dim">
                  AOSP 不是一个仓库，而是 1300+ 个 git 仓库的联邦。这份专题把 manifest 语法、sync 六拍、镜像加速与上游提交流拆成可交互的模型——读懂它，「同步源码」不再是黑箱咒语。
                </p>
                <dl className="mt-7 flex flex-wrap gap-x-10 gap-y-4">
                  {SPECIAL_REPO_STATS.map(([v, k]) => (
                    <div key={k}>
                      <dt className="font-display font-bold text-[1.6rem] text-droid leading-none">{v}</dt>
                      <dd className="mt-1 font-mono text-[10.5px] tracking-wider text-faint">{k}</dd>
                    </div>
                  ))}
                </dl>
                <span className="mt-8 inline-flex items-center gap-2.5 font-display font-bold text-[14px] text-droid">
                  进入专题
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" className="transition-transform duration-300 group-hover:translate-x-1.5">
                    <path d="M5 12h14m-6-6 6 6-6 6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </span>
              </div>
            </a>
          </Reveal>

          {/* 筹备中占位 */}
          <div className="flex flex-col gap-5">
            {SPECIAL_PLANNED.map((s, i) => (
              <Reveal key={s.title} delay={160 + i * 90} className="flex-1">
                <div className="group h-full rounded-xl border border-dashed border-edge2/70 bg-pane/50 p-6 transition-all duration-300 hover:border-edge2 hover:bg-pane/80">
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-mono text-[10.5px] tracking-[0.26em] text-faint uppercase">Special · 0{i + 2}</span>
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
