import { useEffect, useState } from "react";
import { BOOT_STAGES } from "../data";
import { Chip, CodeBlock, MaskHeading, Reveal, useReducedMotion } from "../lib";

function BootPlayer() {
  const reduced = useReducedMotion();
  const [cur, setCur] = useState(0);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!playing || reduced) return;
    if (cur >= BOOT_STAGES.length - 1) {
      setPlaying(false);
      return;
    }
    const t = window.setTimeout(() => setCur((c) => c + 1), 1900);
    return () => window.clearTimeout(t);
  }, [playing, cur, reduced]);

  const s = BOOT_STAGES[cur];

  return (
    <Reveal delay={100}>
      <div className="rounded-xl border border-edge bg-pane/70 overflow-hidden">
        {/* controls */}
        <div className="flex flex-wrap items-center gap-3 px-5 sm:px-7 h-14 border-b border-edge bg-pane2/50">
          <span className="font-mono text-[11.5px] text-dim">
            <span className="text-droid">$</span> boot --watch
          </span>
          <div className="ml-auto flex items-center gap-2">
            <button
              onClick={() => setCur((c) => Math.max(0, c - 1))}
              disabled={cur === 0}
              className="w-8 h-8 rounded border border-edge flex items-center justify-center text-faint hover:text-ink hover:border-edge2 disabled:opacity-30 disabled:pointer-events-none transition-colors duration-200"
              aria-label="上一阶段"
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none">
                <path d="M15 6l-6 6 6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
            <button
              onClick={() => {
                if (reduced) {
                  setCur(BOOT_STAGES.length - 1);
                } else {
                  setCur(0);
                  setPlaying(true);
                }
              }}
              className="font-mono text-[11.5px] px-3.5 py-1.5 rounded border border-droid/40 bg-droid/[0.08] text-droid hover:bg-droid/[0.15] transition-colors duration-200 flex items-center gap-1.5"
            >
              {playing ? (
                <>
                  <span className="live-dot inline-block w-1.5 h-1.5 rounded-full bg-droid" />
                  运行中…
                </>
              ) : (
                <>
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M7 4.5v15l13-7.5L7 4.5Z" />
                  </svg>
                  {cur === BOOT_STAGES.length - 1 ? "重放" : "播放开机"}
                </>
              )}
            </button>
            <button
              onClick={() => setCur((c) => Math.min(BOOT_STAGES.length - 1, c + 1))}
              disabled={cur === BOOT_STAGES.length - 1}
              className="w-8 h-8 rounded border border-edge flex items-center justify-center text-faint hover:text-ink hover:border-edge2 disabled:opacity-30 disabled:pointer-events-none transition-colors duration-200"
              aria-label="下一阶段"
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none">
                <path d="M9 6l6 6-6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          </div>
        </div>

        {/* nodes */}
        <div className="px-5 sm:px-7 pt-7">
          <ol className="flex items-center gap-1.5 overflow-x-auto pb-2" role="tablist" aria-label="启动阶段">
            {BOOT_STAGES.map((b, i) => {
              const state = i < cur ? "past" : i === cur ? "now" : "future";
              return (
                <li key={b.id} className="flex items-center gap-1.5 shrink-0">
                  <button
                    role="tab"
                    aria-selected={state === "now"}
                    onClick={() => {
                      setPlaying(false);
                      setCur(i);
                    }}
                    className={`flex items-center gap-2 rounded-full border px-3 py-1.5 font-mono text-[11px] transition-all duration-300 whitespace-nowrap ${
                      state === "past"
                        ? "border-droid/40 bg-droid/[0.08] text-droid"
                        : state === "now"
                          ? "border-droid bg-droid/[0.14] text-droid2 boot-active-node"
                          : "border-edge text-faint hover:border-edge2 hover:text-dim"
                    }`}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${state === "past" ? "bg-droid" : state === "now" ? "bg-droid2" : "bg-edge2"}`} />
                    {b.name}
                  </button>
                  {i < BOOT_STAGES.length - 1 && (
                    <span className={`h-px w-4 sm:w-6 transition-colors duration-300 ${i < cur ? "bg-droid/60" : "bg-edge"}`} aria-hidden />
                  )}
                </li>
              );
            })}
          </ol>
        </div>

        {/* detail */}
        <div key={cur} className="panel-in px-5 sm:px-7 py-7 grid sm:grid-cols-[1fr_220px] gap-6">
          <div>
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="font-display font-bold text-xl text-ink">{s.name}</span>
              <span className="font-mono text-[11px] text-faint">{s.who}</span>
              <span className="ml-auto font-mono text-[10.5px] px-2 py-0.5 rounded border border-amber/30 text-amber">{s.time}</span>
            </div>
            <ul className="mt-3.5 space-y-2">
              {s.points.map((p) => (
                <li key={p} className="flex gap-3 text-[13.5px] leading-relaxed text-dim">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" className="mt-[3px] shrink-0 text-droid">
                    <path d="M5 12h14m-6-6 6 6-6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  {p}
                </li>
              ))}
            </ul>
          </div>
          <div className="sm:border-l sm:border-edge sm:pl-6">
            <p className="font-mono text-[10.5px] tracking-[0.22em] text-faint uppercase mb-2.5">当前进度</p>
            <div className="flex items-center gap-3">
              <div className="flex-1 h-[6px] rounded-full bg-edge overflow-hidden">
                <div
                  className="h-full rounded-full bg-droid transition-all duration-700 ease-out"
                  style={{ width: `${((cur + 1) / BOOT_STAGES.length) * 100}%` }}
                />
              </div>
              <span className="font-mono text-[11px] text-dim shrink-0">
                {cur + 1}/{BOOT_STAGES.length}
              </span>
            </div>
            <p className="mt-3 text-[12px] leading-relaxed text-faint">
              {cur === BOOT_STAGES.length - 1
                ? "桌面出现——整条启动链跑通了。去第二章把每一步的源码读透。"
                : "点击节点可跳转；第二章有完整的源码级讲解。"}
            </p>
          </div>
        </div>
      </div>
    </Reveal>
  );
}

export function BootEnv() {
  return (
    <section id="boot" className="relative z-10 scroll-mt-20">
      <div className="mx-auto max-w-7xl px-5 lg:px-8 py-24 lg:py-28 space-y-14">
        <MaskHeading
          kicker="03 · Boot & Environment"
          title="先看一次完整的开机"
          desc="按下电源之后，七个角色接力上场。这里是一个可以「播放」的启动链——建立直觉后，第二章会带你逐帧读源码。"
        />
        <BootPlayer />

        <div className="grid lg:grid-cols-[0.9fr_1.1fr] gap-10 lg:gap-14 items-start">
          <div className="lg:sticky lg:top-28">
            <MaskHeading
              kicker="04 · Setup"
              title="十分钟备好构建环境"
              desc="阶段 01 的完整章节里每一步都有解释；这里给出最短路径——三条命令组，复制即可开跑。"
            />
            <div className="mt-8 flex flex-wrap gap-2">
              <Chip tone="green">Ubuntu 22.04 LTS</Chip>
              <Chip tone="cyan">16 核 / 32 GB 内存</Chip>
              <Chip tone="amber">500 GB NVMe SSD</Chip>
              <Chip tone="plain">JDK 17</Chip>
              <Chip tone="plain">KVM 加速（模拟器）</Chip>
            </div>
          </div>
          <div className="space-y-5">
            <Reveal>
              <CodeBlock
                title="step 1 · 依赖与 repo"
                code={`sudo apt update && sudo apt install -y git-core gnupg flex bison \\\n  build-essential zip curl zlib1g-dev libncurses5 libxml2-utils \\\n  unzip fontconfig python3 rsync openjdk-17-jdk\n\nmkdir -p ~/bin && curl https://storage.googleapis.com/git-repo-downloads/repo > ~/bin/repo\nchmod a+x ~/bin/repo && export PATH=~/bin:$PATH`}
              />
            </Reveal>
            <Reveal delay={100}>
              <CodeBlock
                title="step 2 · 同步源码树（约 100 GB）"
                code={`mkdir aosp && cd aosp\nrepo init -u https://mirrors.tuna.tsinghua.edu.cn/git/AOSP/platform/manifest \\\n  -b android-15.0.0_r1 --depth=1\nrepo sync -c -j8 --no-tags`}
                note="断线直接重跑同一条命令；repo sync 是幂等的"
              />
            </Reveal>
            <Reveal delay={200}>
              <CodeBlock
                title="step 3 · 构建并点亮模拟器"
                code={`source build/envsetup.sh\nlunch aosp_arm64-userdebug\nm -j$(nproc)\nemulator -gpu swiftshader_indirect`}
                note="首次全量构建 1~3 小时；之后的增量构建通常只需几分钟"
              />
            </Reveal>
          </div>
        </div>
      </div>
    </section>
  );
}
