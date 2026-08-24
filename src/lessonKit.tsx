import React, { useEffect, useMemo, useRef, useState } from "react";
import type { Stage } from "./data";
import { useReducedMotion } from "./lib";

/* ============ types ============ */

export type LessonSection = { id: string; no: string; title: string };
export type Check = { id: string; text: string };
export type Faq = { q: string; a: string };

/* ============ overlay behaviors ============ */

export function useOverlay(onClose: () => void) {
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);
}

/* ============ small blocks ============ */

export function SectionHead({ no, title }: { no: string; title: string }) {
  return (
    <div className="flex items-baseline gap-4 mb-6">
      <span className="font-mono text-[13px] text-droid tracking-widest shrink-0">{no}</span>
      <h3 className="font-display text-[1.55rem] sm:text-[1.75rem] font-bold text-ink tracking-tight leading-tight">
        {title}
      </h3>
      <span className="hidden sm:block h-px flex-1 bg-edge translate-y-[-4px]" aria-hidden />
    </div>
  );
}

export function Callout({
  tone,
  title,
  children,
}: {
  tone: "tip" | "warn" | "note";
  title: string;
  children: React.ReactNode;
}) {
  const map = {
    tip: { border: "border-droid/35", text: "text-droid", label: "TIP" },
    warn: { border: "border-amber/35", text: "text-amber", label: "NOTE" },
    note: { border: "border-cyan/35", text: "text-cyan", label: "INFO" },
  }[tone];
  return (
    <div className={`rounded-lg border ${map.border} bg-pane/70 px-5 py-4`}>
      <p className={`font-mono text-[11px] tracking-[0.22em] ${map.text} mb-1.5`}>▸ {map.label} · {title}</p>
      <p className="text-[13.5px] leading-relaxed text-dim">{children}</p>
    </div>
  );
}

export function SpecTable({ head, rows }: { head: string[]; rows: readonly (readonly string[])[] }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-edge bg-pane">
      <table className="w-full min-w-[560px] text-left text-[13px]">
        <thead>
          <tr className="border-b border-edge bg-pane2/70">
            {head.map((h) => (
              <th key={h} className="px-5 py-3 font-mono text-[11px] tracking-[0.18em] text-faint font-medium uppercase">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-b border-edge/60 last:border-0 transition-colors duration-200 hover:bg-pane2/50">
              <td className="px-5 py-3.5 font-medium text-ink whitespace-nowrap">{r[0]}</td>
              <td className="px-5 py-3.5 font-mono text-[12.5px] text-cyan/90">{r[1]}</td>
              <td className="px-5 py-3.5 text-dim">{r[2]}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function ProgressRing({ value }: { value: number }) {
  const R = 24;
  const C = 2 * Math.PI * R;
  return (
    <div className="relative w-[64px] h-[64px] shrink-0">
      <svg width="64" height="64" viewBox="0 0 64 64" className="-rotate-90">
        <circle cx="32" cy="32" r={R} fill="none" stroke="var(--color-edge)" strokeWidth="4" />
        <circle
          cx="32"
          cy="32"
          r={R}
          fill="none"
          stroke="var(--color-droid)"
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={C}
          strokeDashoffset={C * (1 - value)}
          className="ring-arc"
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center font-mono text-[12px] text-ink">
        {Math.round(value * 100)}
        <span className="text-[9px] text-faint">%</span>
      </span>
    </div>
  );
}

/* ============ checklist ============ */

export function Checklist({
  items,
  state,
  toggle,
  milestone,
  completeMsg,
}: {
  items: readonly Check[];
  state: Record<string, boolean>;
  toggle: (id: string) => void;
  milestone: string;
  completeMsg: string;
}) {
  const done = items.filter((c) => state[c.id]).length;
  const allDone = done === items.length;
  return (
    <div>
      <div className="flex items-center gap-4 mb-5">
        <div className="flex-1 h-[6px] rounded-full bg-edge overflow-hidden">
          <div
            className="h-full rounded-full bg-droid transition-all duration-700 ease-out"
            style={{ width: `${(done / items.length) * 100}%` }}
          />
        </div>
        <span className="font-mono text-[12px] text-dim shrink-0">
          <span className={allDone ? "text-droid" : "text-ink"}>{done}</span> / {items.length} 已完成
        </span>
      </div>
      <ul className="space-y-2.5">
        {items.map((c, i) => {
          const on = !!state[c.id];
          return (
            <li key={c.id}>
              <button
                onClick={() => toggle(c.id)}
                className={`w-full flex items-start gap-3.5 rounded-lg border px-4 py-3.5 text-left transition-all duration-300 ${
                  on ? "border-droid/40 bg-droid/[0.07]" : "border-edge bg-pane hover:border-edge2 hover:-translate-y-[1px]"
                }`}
                aria-pressed={on}
              >
                <span
                  className={`mt-[1px] w-[18px] h-[18px] rounded border flex items-center justify-center shrink-0 transition-all duration-300 ${
                    on ? "bg-droid border-droid" : "border-edge2 bg-abyss"
                  }`}
                >
                  <svg
                    width="11"
                    height="11"
                    viewBox="0 0 24 24"
                    fill="none"
                    className={`text-abyss transition-all duration-300 ${on ? "opacity-100 scale-100" : "opacity-0 scale-50"}`}
                  >
                    <path d="M4 12.5 9.5 18 20 6.5" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </span>
                <span>
                  <span className={`block text-[13.5px] font-medium transition-colors duration-300 ${on ? "text-droid2" : "text-ink"}`}>
                    {c.text}
                  </span>
                  <span className="block mt-0.5 font-mono text-[10.5px] text-faint">
                    里程碑 {milestone}-{String(i + 1).padStart(2, "0")}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {allDone && (
        <div className="panel-in mt-5 rounded-lg border border-droid/40 bg-droid/[0.08] px-5 py-4 flex items-center gap-3">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" className="text-droid shrink-0">
            <circle cx="12" cy="12" r="9.5" stroke="currentColor" strokeWidth="1.8" />
            <path d="M7.5 12.5 10.5 15.5 16.5 9" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <p className="text-[13.5px] text-droid2">{completeMsg}</p>
        </div>
      )}
    </div>
  );
}

/* ============ faq ============ */

export function FaqList({ faqs }: { faqs: readonly Faq[] }) {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <div className="rounded-lg border border-edge bg-pane divide-y divide-edge/70 overflow-hidden">
      {faqs.map((f, i) => {
        const on = open === i;
        return (
          <div key={i}>
            <button
              onClick={() => setOpen(on ? null : i)}
              className="w-full flex items-center gap-4 px-5 py-4 text-left transition-colors duration-200 hover:bg-pane2/50"
              aria-expanded={on}
            >
              <span className={`font-mono text-[11.5px] shrink-0 ${on ? "text-amber" : "text-faint"}`}>
                {String(i + 1).padStart(2, "0")}
              </span>
              <span className={`flex-1 text-[14px] font-medium transition-colors duration-200 ${on ? "text-ink" : "text-dim"}`}>
                {f.q}
              </span>
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                className={`shrink-0 transition-transform duration-300 ${on ? "rotate-45 text-amber" : "text-faint"}`}
              >
                <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </button>
            <div className="grid transition-[grid-template-rows] duration-300 ease-out" style={{ gridTemplateRows: on ? "1fr" : "0fr" }}>
              <div className="overflow-hidden">
                <p className="px-5 pb-5 pl-[52px] text-[13.5px] leading-[1.9] text-dim">{f.a}</p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ============ lesson shell ============ */

export function LessonShell({
  stage,
  sections,
  checkKey,
  checks,
  chips,
  kicker,
  bigLabel,
  onClose,
  onNavigate,
  prev,
  next,
  children,
}: {
  stage: Stage;
  kicker?: string;
  bigLabel?: string;
  sections: readonly LessonSection[];
  checkKey: string;
  checks: readonly Check[];
  chips: React.ReactNode;
  onClose: () => void;
  onNavigate?: (id: string) => void;
  prev?: Stage;
  next?: Stage;
  children: React.ReactNode | ((ctx: { checks: Record<string, boolean>; toggle: (id: string) => void }) => React.ReactNode);
}) {
  const reduced = useReducedMotion();
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const [active, setActive] = useState(sections[0].id);
  const [state, setState] = useState<Record<string, boolean>>(() => {
    try {
      return JSON.parse(localStorage.getItem(checkKey) || "{}") as Record<string, boolean>;
    } catch {
      return {};
    }
  });

  useOverlay(onClose);

  useEffect(() => {
    closeRef.current?.focus();
  }, []);

  useEffect(() => {
    localStorage.setItem(checkKey, JSON.stringify(state));
  }, [checkKey, state]);

  /* scrollspy */
  useEffect(() => {
    const root = scrollRef.current;
    if (!root) return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive(e.target.id);
      },
      { root, rootMargin: "-18% 0px -70% 0px" }
    );
    sections.forEach((s) => {
      const el = root.querySelector(`#${s.id}`);
      if (el) io.observe(el);
    });
    return () => io.disconnect();
  }, [sections]);

  const jump = (id: string) => {
    const el = scrollRef.current?.querySelector(`#${id}`);
    el?.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
  };

  const doneCount = useMemo(() => checks.filter((c) => state[c.id]).length, [checks, state]);
  const toggle = (id: string) => setState((p) => ({ ...p, [id]: !p[id] }));

  return (
    <div className="fixed inset-0 z-[90] bg-abyss/95 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label={`阶段课程：${stage.title}`}>
      <div className="absolute inset-0 bg-grid pointer-events-none" aria-hidden />
      <div ref={scrollRef} className="relative h-full overflow-y-auto overscroll-contain">
        {/* ---------- header ---------- */}
        <header className="relative border-b border-edge">
          <div className="mx-auto max-w-6xl px-5 lg:px-8 pt-10 pb-9">
            <div className="flex items-center justify-between mb-8">
              <button
                onClick={onClose}
                ref={closeRef}
                className="group flex items-center gap-2 font-mono text-[12px] text-dim hover:text-droid transition-colors duration-200"
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" className="transition-transform duration-300 group-hover:-translate-x-1">
                  <path d="M19 12H5m6-6-6 6 6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                返回学习路径
              </button>
              <button
                onClick={onClose}
                className="w-9 h-9 rounded border border-edge flex items-center justify-center text-faint hover:text-rose hover:border-rose/40 transition-colors duration-200"
                aria-label="关闭课程"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                  <path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
              </button>
            </div>

            <div className="flex items-end gap-6">
              <div className="min-w-0 flex-1">
                <p className="font-mono text-[11px] tracking-[0.32em] text-droid uppercase mb-3">
                  <span className="text-faint mr-2">//</span>
                  {kicker ?? `Stage ${stage.no} · 完整章节已开放`}
                </p>
                <div className="flex items-baseline gap-4">
                  <span
                    className="font-display font-bold text-[64px] sm:text-[86px] leading-[0.85] text-transparent select-none"
                    style={{ WebkitTextStroke: "1.5px var(--color-edge2)" }}
                    aria-hidden
                  >
                    {bigLabel ?? stage.no}
                  </span>
                  <div>
                    <h2 className="font-display text-3xl sm:text-4xl lg:text-[2.9rem] font-bold text-ink tracking-tight leading-tight">
                      {stage.title}
                    </h2>
                    <p className="font-mono text-[11.5px] tracking-[0.24em] text-faint uppercase mt-2">{stage.en}</p>
                  </div>
                </div>
                <p className="mt-5 max-w-2xl text-[14px] leading-relaxed text-dim">{stage.goal}</p>
                <div className="mt-6 flex flex-wrap gap-2">{chips}</div>
              </div>
              <div className="hidden sm:flex flex-col items-center gap-1.5">
                <ProgressRing value={checks.length ? doneCount / checks.length : 0} />
                <span className="font-mono text-[10px] tracking-[0.18em] text-faint uppercase">验收进度</span>
              </div>
            </div>
          </div>
        </header>

        {/* ---------- body ---------- */}
        <div className="mx-auto max-w-6xl px-5 lg:px-8 py-12 lg:py-16">
          <div className="grid lg:grid-cols-[220px_1fr] gap-12 lg:gap-16 items-start">
            {/* TOC */}
            <nav className="hidden lg:block sticky top-8" aria-label="章节目录">
              <p className="font-mono text-[10.5px] tracking-[0.26em] text-faint uppercase mb-4">本章目录</p>
              <ul className="space-y-1 border-l border-edge">
                {sections.map((s) => {
                  const on = active === s.id;
                  return (
                    <li key={s.id}>
                      <button
                        onClick={() => jump(s.id)}
                        className={`relative w-full text-left py-2 pl-5 pr-2 text-[13px] transition-all duration-300 ${
                          on ? "text-droid font-medium" : "text-dim hover:text-ink"
                        }`}
                      >
                        <span
                          className={`absolute left-[-1px] top-1.5 bottom-1.5 w-[2px] rounded-full bg-droid transition-all duration-300 ${
                            on ? "opacity-100 scale-y-100" : "opacity-0 scale-y-50"
                          }`}
                        />
                        <span className="font-mono text-[11px] mr-2 opacity-70">{s.no}</span>
                        {s.title}
                      </button>
                    </li>
                  );
                })}
              </ul>
              <p className="mt-6 pl-5 font-mono text-[11px] text-faint leading-relaxed">
                按 <span className="text-dim">Esc</span> 随时返回
              </p>
            </nav>

            {/* content */}
            <div className="max-w-[780px] space-y-20">
              {typeof children === "function" ? children({ checks: state, toggle }) : children}

              {/* footer nav */}
              <div className="border-t border-edge pt-8 flex flex-wrap items-center gap-3">
                <button
                  onClick={onClose}
                  className="font-mono text-[12.5px] px-4 py-2.5 rounded border border-edge text-dim hover:text-ink hover:border-edge2 transition-colors duration-200"
                >
                  ← 返回学习路径
                </button>
                {prev && (
                  <button
                    onClick={() => onNavigate?.(prev.id)}
                    className="font-mono text-[12.5px] px-4 py-2.5 rounded border border-edge text-dim hover:text-cyan hover:border-cyan/40 transition-colors duration-200"
                  >
                    ← {prev.no} · {prev.title}
                  </button>
                )}
                {next && (
                  <button
                    onClick={() => onNavigate?.(next.id)}
                    className="group ml-auto inline-flex items-center gap-2 font-mono text-[12.5px] px-4 py-2.5 rounded border border-droid/35 bg-droid/[0.07] text-droid hover:bg-droid/[0.13] hover:border-droid/60 transition-all duration-200"
                  >
                    下一章 · {next.no} {next.title}
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" className="transition-transform duration-300 group-hover:translate-x-1">
                      <path d="M5 12h14m-6-6 6 6-6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ============ preview (upcoming stages) ============ */

export function LessonPreview({
  stage,
  onClose,
  onNavigate,
  prev,
  next,
}: {
  stage: Stage;
  onClose: () => void;
  onNavigate?: (id: string) => void;
  prev?: Stage;
  next?: Stage;
}) {
  useOverlay(onClose);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    scrollRef.current?.scrollTo(0, 0);
  }, [stage.id]);
  return (
    <div className="fixed inset-0 z-[90] bg-abyss/95 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label={`阶段预览：${stage.title}`}>
      <div className="absolute inset-0 bg-grid pointer-events-none" aria-hidden />
      <div ref={scrollRef} className="relative h-full overflow-y-auto overscroll-contain">
        <div className="mx-auto max-w-6xl px-5 lg:px-8 pt-10">
          <button onClick={onClose} className="group flex items-center gap-2 font-mono text-[12px] text-dim hover:text-droid transition-colors duration-200">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" className="transition-transform duration-300 group-hover:-translate-x-1">
              <path d="M19 12H5m6-6-6 6 6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            返回学习路径
          </button>
        </div>
        <div className="mx-auto max-w-2xl px-5 text-center py-16">
          <div className="inline-flex items-center gap-2 font-mono text-[11px] tracking-[0.26em] text-amber uppercase border border-amber/30 bg-amber/[0.07] rounded px-3 py-1.5 mb-8">
            <span className="live-dot inline-block w-1.5 h-1.5 rounded-full bg-amber" />
            详细内容编写中
          </div>
          <h3 className="font-display text-2xl sm:text-3xl font-bold text-ink tracking-tight">
            阶段 {stage.no} · {stage.title}
          </h3>
          <p className="mt-4 text-[14px] leading-[1.9] text-dim">{stage.goal}</p>
          <div className="mt-8 text-left rounded-lg border border-edge bg-pane p-6">
            <p className="font-mono text-[11px] tracking-[0.22em] text-faint uppercase mb-4">本章将覆盖</p>
            <ul className="space-y-3">
              {stage.modules.map((m) => (
                <li key={m.name} className="flex gap-3 text-[13.5px] leading-relaxed">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" className="mt-[3px] shrink-0 text-droid">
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
          </div>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            {prev && (
              <button
                onClick={() => onNavigate?.(prev.id)}
                className="font-mono text-[12.5px] px-4 py-2.5 rounded border border-edge text-dim hover:text-cyan hover:border-cyan/40 transition-colors duration-200"
              >
                ← {prev.no} · {prev.title}
              </button>
            )}
            {next && (
              <button
                onClick={() => onNavigate?.(next.id)}
                className="font-mono text-[12.5px] px-4 py-2.5 rounded border border-edge text-dim hover:text-cyan hover:border-cyan/40 transition-colors duration-200"
              >
                {next.no} · {next.title} →
              </button>
            )}
          </div>
          <p className="mt-8 text-[13px] text-faint">
            想先睹为快？
            <button onClick={() => onNavigate?.("s1")} className="text-droid link-underline mx-1">
              阶段 01 完整章节已开放 →
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}
