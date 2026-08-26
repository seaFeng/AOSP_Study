import { useState } from "react";
import { SUBSYSTEMS, SubsystemIcon } from "../data";
import { Chip, MaskHeading, Reveal } from "../lib";
import { SubsystemBoot } from "../SubsystemBoot";
import { SubsystemBinder } from "../SubsystemBinder";
import { SubsystemFramework } from "../SubsystemFramework";
import { SubsystemGraphics } from "../SubsystemGraphics";
import { SubsystemART } from "../SubsystemART";
import { SubsystemHAL } from "../SubsystemHAL";
import { SubsystemKernel } from "../SubsystemKernel";
import { SubsystemSoong } from "../SubsystemSoong";

const DEEP = new Set(["boot", "binder", "framework", "sf", "art", "hal", "kernel", "soong"]);

export function Modules() {
  const [sel, setSel] = useState(0);
  const [deepOpen, setDeepOpen] = useState<string | null>(null);
  const s = SUBSYSTEMS[sel];
  return (
    <section id="modules" className="relative z-10 scroll-mt-20">
      <div className="mx-auto max-w-7xl px-5 lg:px-8 py-24 lg:py-28">
        <MaskHeading
          kicker="02 · Subsystems"
          title="八大子系统，一张解剖图"
          desc="Android 不是一坨代码，而是分工明确的八个器官。逐个点开，看清每个子系统的职责、关键路径与一次请求的流转方式——八个子系统均已开放完整深度章节，构成整张 AOSP 解剖图。"
        />

        <Reveal delay={120}>
          <div className="mt-12 rounded-xl border border-edge bg-pane/70 overflow-hidden">
            <div className="grid lg:grid-cols-[320px_1fr]">
              <div
                className="flex lg:flex-col overflow-x-auto lg:overflow-x-visible lg:overflow-y-auto lg:max-h-[520px] border-b lg:border-b-0 lg:border-r border-edge bg-pane2/40"
                role="tablist"
                aria-label="子系统列表"
              >
                {SUBSYSTEMS.map((m, i) => (
                  <button
                    key={m.id}
                    role="tab"
                    aria-selected={i === sel}
                    onClick={() => setSel(i)}
                    className={`shrink-0 lg:shrink flex items-center gap-3.5 px-5 py-4 text-left border-b border-edge/50 last:border-0 transition-all duration-200 ${
                      i === sel ? "bg-droid/[0.09] border-l-2 border-l-droid" : "border-l-2 border-l-transparent hover:bg-pane hover:text-ink"
                    }`}
                  >
                    <span className={`shrink-0 transition-colors duration-200 ${i === sel ? "text-droid" : "text-faint"}`}>
                      <SubsystemIcon id={m.id} />
                    </span>
                    <span className="min-w-0">
                      <span className={`block text-[14px] font-medium whitespace-nowrap transition-colors duration-200 ${i === sel ? "text-ink" : "text-dim"}`}>{m.name}</span>
                      <span className="block font-mono text-[10px] tracking-wider text-faint uppercase truncate">{m.en}</span>
                    </span>
                    <span className={`hidden lg:block ml-auto font-mono text-[10px] shrink-0 ${DEEP.has(m.id) ? "text-amber" : "text-faint"}`}>
                      {DEEP.has(m.id) ? "完整章节" : `0${i + 1}`}
                    </span>
                  </button>
                ))}
              </div>

              <div key={s.id} className="panel-in p-6 sm:p-8 lg:p-10 flex flex-col">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-droid">
                    <SubsystemIcon id={s.id} size={30} />
                  </span>
                  <h3 className="font-display font-bold text-2xl text-ink">{s.name}</h3>
                  <span className="font-mono text-[11px] tracking-[0.2em] text-faint uppercase">{s.en}</span>
                  <Chip tone="amber">{s.role}</Chip>
                </div>
                <p className="mt-4 max-w-2xl text-[14px] leading-[1.9] text-dim">{s.desc}</p>

                <p className="mt-7 font-mono text-[10.5px] tracking-[0.24em] text-faint uppercase">一次请求的流转</p>
                <div className="mt-3 flex flex-wrap items-center gap-y-2.5">
                  {s.flow.map((f, i) => (
                    <span key={f} className="flex items-center">
                      <code className="font-mono text-[12.5px] px-3 py-1.5 rounded bg-abyss border border-edge text-cyan/90 transition-colors duration-200 hover:border-cyan/40">{f}</code>
                      {i < s.flow.length - 1 && (
                        <svg width="22" height="12" viewBox="0 0 22 12" fill="none" className="mx-1.5 text-droid/70">
                          <path d="M1 6h18m-5-5 5 5-5 5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      )}
                    </span>
                  ))}
                </div>

                <p className="mt-7 font-mono text-[10.5px] tracking-[0.24em] text-faint uppercase">关键源码路径</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {s.paths.map((p) => (
                    <code key={p} className="font-mono text-[12px] px-2.5 py-1.5 rounded bg-abyss border border-edge text-droid/90 transition-colors duration-200 hover:border-droid/40">{p}</code>
                  ))}
                </div>

                {DEEP.has(s.id) && (
                  <button
                    onClick={() => setDeepOpen(s.id)}
                    className="group mt-7 inline-flex items-center gap-2.5 self-start font-display font-bold text-[13.5px] px-5 py-3 rounded-lg bg-droid text-abyss hover:bg-droid2 transition-all duration-300 hover:-translate-y-[2px] hover:shadow-[0_16px_38px_-14px_rgba(61,220,132,0.45)]"
                  >
                    打开「{s.name}」完整深度章节
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" className="transition-transform duration-300 group-hover:translate-x-1">
                      <path d="M5 12h14m-6-6 6 6-6 6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </button>
                )}

                <div className="mt-auto pt-8">
                  <div className="rounded-lg border border-amber/25 bg-amber/[0.05] px-5 py-4 flex items-start gap-3">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" className="text-amber shrink-0 mt-[2px]">
                      <path d="M12 3 2.8 19.5h18.4L12 3Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
                      <path d="M12 10v4.2M12 17.2v.1" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                    </svg>
                    <p className="text-[13px] leading-relaxed text-dim">
                      <span className="font-mono text-[11px] tracking-[0.2em] text-amber mr-2">冷知识</span>
                      {s.fact}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </Reveal>
      </div>

      {deepOpen === "boot" && <SubsystemBoot onClose={() => setDeepOpen(null)} />}
      {deepOpen === "binder" && <SubsystemBinder onClose={() => setDeepOpen(null)} />}
      {deepOpen === "framework" && <SubsystemFramework onClose={() => setDeepOpen(null)} />}
      {deepOpen === "sf" && <SubsystemGraphics onClose={() => setDeepOpen(null)} />}
      {deepOpen === "art" && <SubsystemART onClose={() => setDeepOpen(null)} />}
      {deepOpen === "hal" && <SubsystemHAL onClose={() => setDeepOpen(null)} />}
      {deepOpen === "kernel" && <SubsystemKernel onClose={() => setDeepOpen(null)} />}
      {deepOpen === "soong" && <SubsystemSoong onClose={() => setDeepOpen(null)} />}
    </section>
  );
}
