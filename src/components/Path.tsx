import { useState } from "react";
import { STAGES } from "../data";
import type { Stage } from "../data";
import { Chip, MaskHeading, Reveal } from "../lib";
import { LessonPreview } from "../lessonKit";
import { Lesson01 } from "../Lesson01";
import { Lesson02 } from "../Lesson02";
import { Lesson03 } from "../Lesson03";
import { Lesson04 } from "../Lesson04";
import { Lesson05 } from "../Lesson05";
import { Lesson06 } from "../Lesson06";

const TONE_TEXT: Record<string, string> = {
  green: "text-droid",
  amber: "text-amber",
  cyan: "text-cyan",
};
const TONE_BORDER: Record<string, string> = {
  green: "hover:border-droid/50",
  amber: "hover:border-amber/50",
  cyan: "hover:border-cyan/50",
};

const READY = new Set(["s1", "s2", "s3", "s4", "s5", "s6"]);

function LessonHost({
  stageId,
  onClose,
  onNavigate,
}: {
  stageId: string;
  onClose: () => void;
  onNavigate: (id: string) => void;
}) {
  const idx = STAGES.findIndex((s) => s.id === stageId);
  const stage = STAGES[idx] ?? STAGES[0];
  const prev: Stage | undefined = STAGES[idx - 1];
  const next: Stage | undefined = STAGES[idx + 1];
  if (stageId === "s1") return <Lesson01 onClose={onClose} onNavigate={onNavigate} prev={prev} next={next} />;
  if (stageId === "s2") return <Lesson02 onClose={onClose} onNavigate={onNavigate} prev={prev} next={next} />;
  if (stageId === "s3") return <Lesson03 onClose={onClose} onNavigate={onNavigate} prev={prev} next={next} />;
  if (stageId === "s4") return <Lesson04 onClose={onClose} onNavigate={onNavigate} prev={prev} next={next} />;
  if (stageId === "s5") return <Lesson05 onClose={onClose} onNavigate={onNavigate} prev={prev} next={next} />;
  if (stageId === "s6") return <Lesson06 onClose={onClose} onNavigate={onNavigate} prev={prev} />;
  return <LessonPreview stage={stage} onClose={onClose} onNavigate={onNavigate} prev={prev} next={next} />;
}

export function Path() {
  const [openStage, setOpenStage] = useState<string | null>(null);

  return (
    <section id="path" className="relative z-10 scroll-mt-20">
      <div className="mx-auto max-w-7xl px-5 lg:px-8 py-24 lg:py-28">
        <div className="grid lg:grid-cols-[0.9fr_1.1fr] gap-12 lg:gap-16 items-start">
          {/* sticky intro */}
          <div className="lg:sticky lg:top-28">
            <MaskHeading
              kicker="01 · Learning Path"
              title="六个阶段，从会用到读懂"
              desc="按照 Android 系统自身的生长顺序编排：先拿到地图（环境与全局观），再沿启动流程走进系统，随后深入 Framework、图形、运行时与内核，最终亲手定制并向上游贡献。每个阶段都给出明确目标与课时预估。"
            />
            <div className="mt-10 hidden lg:block space-y-3">
              {[
                ["主线原则", "每个阶段以「能画出一张图」为验收标准"],
                ["验收方式", "能向别人讲清楚，才算真正读懂"],
                ["节奏建议", "每周 6~8 小时，全程约 3 个月"],
              ].map(([k, v]) => (
                <div key={k} className="flex gap-4 items-baseline border-l-2 border-edge pl-4 py-1">
                  <span className="font-mono text-[11px] text-droid tracking-wider shrink-0 w-16">{k}</span>
                  <span className="text-[13px] text-dim">{v}</span>
                </div>
              ))}
            </div>
            <Reveal delay={160}>
              <button
                onClick={() => setOpenStage("s1")}
                className="group mt-10 hidden lg:inline-flex items-center gap-3 rounded-lg border border-droid/35 bg-droid/[0.07] px-5 py-3.5 text-left transition-all duration-300 hover:bg-droid/[0.13] hover:border-droid/60 hover:-translate-y-[2px] hover:shadow-[0_16px_40px_-18px_rgba(61,220,132,0.35)]"
              >
                <span className="font-display font-bold text-lg text-droid">▶</span>
                <span>
                  <span className="block font-display font-bold text-[15px] text-ink leading-tight">
                    从阶段 01「环境与全局观」开始
                  </span>
                  <span className="block mt-0.5 font-mono text-[11px] text-dim">
                    01 · 02 完整章节已开放 · 含验收清单与排障手册
                  </span>
                </span>
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  className="ml-2 text-droid transition-transform duration-300 group-hover:translate-x-1"
                >
                  <path d="M5 12h14m-6-6 6 6-6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            </Reveal>
          </div>

          {/* stage cards */}
          <div className="space-y-5">
            {STAGES.map((s, i) => {
              const ready = READY.has(s.id);
              return (
                <Reveal key={s.id} delay={Math.min(i * 60, 240)}>
                  <article
                    role="button"
                    tabIndex={0}
                    aria-label={`打开阶段 ${s.no} ${s.title} 课程详情`}
                    onClick={() => setOpenStage(s.id)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setOpenStage(s.id);
                      }
                    }}
                    className={`group relative rounded-lg border border-edge bg-pane/80 p-6 sm:p-7 cursor-pointer outline-none transition-all duration-500 hover:-translate-y-1 focus-visible:ring-2 focus-visible:ring-droid/60 hover:shadow-[0_20px_50px_-20px_rgba(0,0,0,0.8)] ${TONE_BORDER[s.tone]} ${
                      ready ? "border-droid/25" : ""
                    }`}
                  >
                    <div className="flex items-start gap-5">
                      <span
                        className={`font-display font-bold text-4xl sm:text-5xl leading-none ${TONE_TEXT[s.tone]} opacity-90 select-none transition-transform duration-500 group-hover:scale-110 origin-left`}
                      >
                        {s.no}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                          <h3 className="font-display font-bold text-xl text-ink">{s.title}</h3>
                          <span className="font-mono text-[11px] tracking-[0.18em] text-faint uppercase">{s.en}</span>
                        </div>
                        <p className="mt-2.5 text-[13.5px] leading-relaxed text-dim">{s.goal}</p>
                        <ul className="mt-5 space-y-2.5">
                          {s.modules.map((m) => (
                            <li key={m.name} className="flex gap-3 text-[13px] leading-relaxed">
                              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" className={`mt-[3px] shrink-0 ${TONE_TEXT[s.tone]}`}>
                                <path d="M4 7h16M4 12h10M4 17h7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                              </svg>
                              <p>
                                <span className="text-ink font-medium">{m.name}</span>
                                <span className="text-faint"> — </span>
                                <span className="text-dim">{m.detail}</span>
                              </p>
                            </li>
                          ))}
                        </ul>
                        <div className="mt-5 flex flex-wrap items-center gap-2">
                          <Chip tone={s.tone}>{s.hours}</Chip>
                          <Chip tone="plain">{s.modules.length} 个模块</Chip>
                          {ready ? (
                            <span className="ml-auto inline-flex items-center gap-1.5 font-mono text-[11px] text-droid">
                              <span className="live-dot inline-block w-1.5 h-1.5 rounded-full bg-droid" />
                              详情已开放
                              <svg
                                width="12"
                                height="12"
                                viewBox="0 0 24 24"
                                fill="none"
                                className="transition-transform duration-300 group-hover:translate-x-1"
                              >
                                <path d="M5 12h14m-6-6 6 6-6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                              </svg>
                            </span>
                          ) : (
                            <span className="ml-auto font-mono text-[11px] text-faint">点击预览大纲</span>
                          )}
                        </div>
                      </div>
                    </div>
                    <span
                      className={`absolute left-0 top-6 bottom-6 w-[3px] rounded-full ${
                        s.tone === "green" ? "bg-droid/25" : s.tone === "amber" ? "bg-amber/25" : "bg-cyan/25"
                      }`}
                    />
                  </article>
                </Reveal>
              );
            })}
          </div>
        </div>
      </div>

      {openStage && <LessonHost stageId={openStage} onClose={() => setOpenStage(null)} onNavigate={(id) => setOpenStage(id)} />}
    </section>
  );
}
