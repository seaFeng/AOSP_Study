import { useEffect, useState } from "react";
import { Reveal, useReducedMotion, useScramble } from "../lib";

const TERM_LINES = [
  { cmd: "repo init -u https://mirrors.tuna.tsinghua.edu.cn/git/AOSP/platform/manifest \\\n  -b android-15.0.0_r1 --depth=1", ok: false },
  { cmd: "repo sync -c -j8 --no-tags", ok: false },
  { cmd: "source build/envsetup.sh", ok: false },
  { cmd: "lunch aosp_arm64-userdebug", ok: false },
  { cmd: "m -j$(nproc)", ok: false },
  { cmd: "emulator -gpu swiftshader_indirect", ok: false },
  { cmd: "boot completed in 42s · Launcher 已就绪", ok: true },
];

function useTypedLines(reduced: boolean) {
  const [li, setLi] = useState(reduced ? TERM_LINES.length - 1 : 0);
  const [ch, setCh] = useState(reduced ? TERM_LINES[TERM_LINES.length - 1].cmd.length : 0);

  useEffect(() => {
    if (reduced) return;
    if (li >= TERM_LINES.length) return;
    const line = TERM_LINES[li];
    let t: number;
    if (ch < line.cmd.length) {
      t = window.setTimeout(() => setCh((c) => Math.min(c + 2, line.cmd.length)), line.ok ? 30 : 14);
    } else {
      t = window.setTimeout(
        () => {
          setLi((l) => l + 1);
          setCh(0);
        },
        li === TERM_LINES.length - 1 ? 100000 : line.ok ? 0 : 360
      );
    }
    return () => window.clearTimeout(t);
  }, [li, ch, reduced]);

  return { li, ch };
}

function Terminal() {
  const reduced = useReducedMotion();
  const { li, ch } = useTypedLines(reduced);
  return (
    <div className="relative rounded-xl border border-edge bg-[#0c1218] shadow-[0_40px_90px_-30px_rgba(0,0,0,0.9)] overflow-hidden scanlines">
      {/* title bar */}
      <div className="flex items-center gap-2 px-4 h-11 border-b border-edge bg-pane2/80">
        <span className="w-3 h-3 rounded-full bg-rose/80" />
        <span className="w-3 h-3 rounded-full bg-amber/80" />
        <span className="w-3 h-3 rounded-full bg-droid/80" />
        <span className="ml-3 font-mono text-[11px] text-faint truncate">builder@aosp: ~/aosp — zsh</span>
        <span className="ml-auto flex items-center gap-1.5 font-mono text-[10px] text-droid">
          <span className="live-dot inline-block w-1.5 h-1.5 rounded-full bg-droid" />
          LIVE
        </span>
      </div>
      {/* body */}
      <div className="p-5 min-h-[280px] font-mono text-[12.5px] leading-[1.9]">
        {TERM_LINES.map((l, i) => {
          if (i > li) return null;
          const full = reduced || i < li;
          const shown = full ? l.cmd : l.cmd.slice(0, ch);
          const isTyping = !full && i === li;
          return (
            <div key={i} className="whitespace-pre-wrap break-all">
              {l.ok ? (
                <span className="text-droid">✓ {shown}{isTyping && <span className="term-caret ml-1" />}</span>
              ) : (
                <>
                  <span className="text-droid select-none">$ </span>
                  <span className="text-[#b8c9d9]">{shown}</span>
                  {isTyping && <span className="term-caret ml-1" />}
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

const STATS = [
  ["1,300+", "Git 子仓库"],
  ["100 GB", "源码树体量"],
  ["API 36", "最新平台版本"],
  ["6 阶段", "学习路线"],
];

const TICKER = [
  "frameworks/base",
  "system/core/init",
  "art/runtime",
  "binder",
  "surfaceflinger",
  "bionic",
  "kernel/common",
  "build/soong",
  "hardware/interfaces",
  "system/sepolicy",
  "packages/apps",
  "bootable/recovery",
];

export function Hero() {
  const kicker = useScramble("ANDROID OPEN SOURCE PROJECT", 22);
  return (
    <section id="top" className="relative z-10 overflow-hidden">
      <div className="mx-auto max-w-7xl px-5 lg:px-8 pt-32 lg:pt-40 pb-16 lg:pb-20">
        <div className="grid lg:grid-cols-[1.05fr_0.95fr] gap-14 lg:gap-12 items-center">
          {/* left */}
          <div>
            <p className="font-mono text-[11px] sm:text-[12px] tracking-[0.34em] text-droid uppercase min-h-[18px]">
              <span className="text-faint mr-2">//</span>
              {kicker}
            </p>
            <Reveal delay={80}>
              <h1 className="mt-6 font-display font-bold text-[2.6rem] sm:text-6xl lg:text-[4.2rem] leading-[1.06] tracking-tight text-ink">
                <span className="mask-line">
                  <span>把 Android</span>
                </span>
                <span className="mask-line" style={{ ["--rv-delay" as string]: "140ms" }}>
                  <span>
                    <span className="text-droid">拆开</span>，一行行读进去
                  </span>
                </span>
              </h1>
            </Reveal>
            <Reveal delay={220}>
              <p className="mt-7 max-w-xl text-[15px] sm:text-[15.5px] leading-[1.9] text-dim">
                AOSP 研习社把 100 GB 的 Android 开源工程压缩成
                <span className="text-ink font-medium"> 六个阶段、八大子系统、一条启动时间线</span>
                ——每一节都给出真实源码路径、可复制的命令和一份能带走的验收清单。
              </p>
            </Reveal>
            <Reveal delay={320}>
              <div className="mt-9 flex flex-wrap items-center gap-3.5">
                <a
                  href="#path"
                  className="group inline-flex items-center gap-2.5 font-display font-bold text-[14.5px] px-6 py-3.5 rounded-lg bg-droid text-abyss hover:bg-droid2 transition-all duration-300 hover:-translate-y-[2px] hover:shadow-[0_18px_44px_-14px_rgba(61,220,132,0.5)]"
                >
                  从阶段 01 开始
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" className="transition-transform duration-300 group-hover:translate-x-1">
                    <path d="M5 12h14m-6-6 6 6-6 6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </a>
                <a
                  href="#modules"
                  className="inline-flex items-center gap-2 font-display font-medium text-[14px] px-6 py-3.5 rounded-lg border border-edge2 text-dim hover:text-ink hover:border-droid/40 transition-all duration-300"
                >
                  先看八大子系统
                </a>
              </div>
            </Reveal>
            <Reveal delay={420}>
              <dl className="mt-12 grid grid-cols-2 sm:grid-cols-4 gap-px bg-edge rounded-lg overflow-hidden border border-edge">
                {STATS.map(([v, k]) => (
                  <div key={k} className="bg-pane/80 px-4 py-4 hover:bg-pane2 transition-colors duration-300">
                    <dt className="font-display font-bold text-[1.35rem] text-ink leading-none">{v}</dt>
                    <dd className="mt-1.5 font-mono text-[10.5px] tracking-wider text-faint">{k}</dd>
                  </div>
                ))}
              </dl>
            </Reveal>
          </div>

          {/* right: terminal */}
          <Reveal delay={260}>
            <Terminal />
            <p className="mt-4 text-center font-mono text-[11px] text-faint">
              从 <span className="text-cyan">repo sync</span> 到 <span className="text-droid">boot completed</span> —— 这门课的标准开场
            </p>
          </Reveal>
        </div>
      </div>

      {/* marquee ticker */}
      <div className="relative border-y border-edge bg-pane/50 overflow-hidden" aria-hidden>
        <div className="marquee-track flex w-max items-center gap-8 py-3.5 pr-8">
          {[...TICKER, ...TICKER].map((t, i) => (
            <span key={i} className="flex items-center gap-8 font-mono text-[12px] text-faint whitespace-nowrap">
              <span className="text-droid">✳</span>
              {t}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
