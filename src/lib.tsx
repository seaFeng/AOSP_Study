import React, { useEffect, useRef, useState } from "react";

/* ============ hooks ============ */

export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(() =>
    typeof window !== "undefined" ? window.matchMedia("(prefers-reduced-motion: reduce)").matches : false
  );
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  return reduced;
}

/* ---------- theme (跨实例同步的迷你 store) ---------- */

export type ThemeMode = "dark" | "light";
const THEME_KEY = "aosp-theme";
let themeListeners: ((t: ThemeMode) => void)[] = [];

function readStoredTheme(): ThemeMode {
  try {
    return localStorage.getItem(THEME_KEY) === "light" ? "light" : "dark";
  } catch {
    return "dark";
  }
}

export function useTheme() {
  const [theme, setTheme] = useState<ThemeMode>(() => readStoredTheme());
  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      /* ignore */
    }
    themeListeners.forEach((l) => l(theme));
  }, [theme]);
  useEffect(() => {
    const l = (t: ThemeMode) => setTheme(t);
    themeListeners.push(l);
    return () => {
      themeListeners = themeListeners.filter((x) => x !== l);
    };
  }, []);
  const toggleTheme = () => setTheme((t) => (t === "dark" ? "light" : "dark"));
  return { theme, toggleTheme };
}

/* ---------- hash 路由 ---------- */

export type Route = "home" | "repo" | "flagging" | "architecture";

export function parseRoute(): Route {
  const seg = window.location.hash.replace(/^#\/?/, "").split(/[?#]/)[0];
  if (seg === "repo") return "repo";
  if (seg === "flagging") return "flagging";
  if (seg === "architecture") return "architecture";
  return "home";
}

export function useHashRoute(): Route {
  const [route, setRoute] = useState<Route>(() => parseRoute());
  useEffect(() => {
    const onHash = () => setRoute(parseRoute());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);
  return route;
}

export function useInView<T extends Element>(threshold = 0.15) {
  const ref = useRef<T | null>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          setInView(true);
          io.disconnect();
        }
      },
      { threshold, rootMargin: "0px 0px -8% 0px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [threshold]);
  return [ref, inView] as const;
}

const SCRAMBLE_SET = "01<>/{}#$%&*+=~aospz";

export function useScramble(text: string, speed = 26): string {
  const reduced = useReducedMotion();
  const [out, setOut] = useState(reduced ? text : "");
  useEffect(() => {
    if (reduced) {
      setOut(text);
      return;
    }
    let frame = 0;
    const id = window.setInterval(() => {
      frame += 1;
      const settled = Math.floor(frame / 2);
      let s = "";
      for (let i = 0; i < text.length; i++) {
        if (i < settled) s += text[i];
        else if (text[i] === " ") s += " ";
        else s += SCRAMBLE_SET[Math.floor(Math.random() * SCRAMBLE_SET.length)];
      }
      setOut(s);
      if (settled >= text.length) window.clearInterval(id);
    }, speed);
    return () => window.clearInterval(id);
  }, [text, speed, reduced]);
  return out;
}

/* ============ shared UI ============ */

export function Reveal({
  children,
  className = "",
  delay = 0,
  as: Tag = "div",
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  as?: "div" | "section" | "article" | "li" | "figure";
}) {
  const [ref, inView] = useInView<HTMLDivElement>();
  return (
    <Tag ref={ref as React.Ref<never>} className={`rv ${inView ? "rv-in" : ""} ${className}`} style={{ ["--rv-delay" as string]: `${delay}ms` }}>
      {children}
    </Tag>
  );
}

export function MaskHeading({ kicker, title, desc, className = "" }: { kicker: string; title: string; desc?: string; className?: string }) {
  const [ref, inView] = useInView<HTMLDivElement>();
  return (
    <div ref={ref} className={`${inView ? "rv-in" : ""} ${className}`}>
      <p className="font-mono text-[11px] tracking-[0.32em] text-droid uppercase mb-4">
        <span className="text-faint mr-2">//</span>
        {kicker}
      </p>
      <h2 className="mask-line font-display text-3xl sm:text-4xl lg:text-[2.75rem] font-bold leading-[1.15] tracking-tight text-ink">
        <span>{title}</span>
      </h2>
      {desc && (
        <p
          className={`mt-5 max-w-2xl text-[15px] leading-relaxed text-dim transition-all duration-700 ${inView ? "opacity-100 translate-y-0" : "opacity-0 translate-y-3"}`}
          style={{ transitionDelay: "250ms" }}
        >
          {desc}
        </p>
      )}
    </div>
  );
}

export function CodeBlock({ title, code, note }: { title: string; code: string; note?: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };
  return (
    <div className="group rounded-lg border border-edge bg-pane overflow-hidden transition-colors duration-300 hover:border-edge2">
      <div className="flex items-center justify-between px-4 h-10 border-b border-edge bg-pane2/60">
        <div className="flex items-center gap-2 min-w-0">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" className="shrink-0 text-faint">
            <path d="M8 6 3 12l5 6M16 6l5 6-5 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span className="font-mono text-xs text-dim truncate">{title}</span>
        </div>
        <button
          onClick={copy}
          className="font-mono text-[11px] px-2.5 py-1 rounded border border-edge text-faint hover:text-droid hover:border-droid/40 transition-colors duration-200 flex items-center gap-1.5"
          aria-label={`复制 ${title}`}
        >
          {copied ? (
            <>
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none">
                <path d="M4 12.5 9.5 18 20 6.5" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              已复制
            </>
          ) : (
            <>
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none">
                <rect x="8" y="8" width="13" height="13" rx="2" stroke="currentColor" strokeWidth="2" />
                <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" stroke="currentColor" strokeWidth="2" />
              </svg>
              复制
            </>
          )}
        </button>
      </div>
      <pre className="p-4 overflow-x-auto font-mono text-[12.5px] leading-[1.85] text-[color:var(--c-codetext)]">{code}</pre>
      {note && (
        <p className="px-4 pb-4 -mt-1 font-mono text-[11px] text-faint leading-relaxed">
          <span className="text-amber">#</span> {note}
        </p>
      )}
    </div>
  );
}

export function Chip({ children, tone = "green" }: { children: React.ReactNode; tone?: "green" | "amber" | "cyan" | "plain" }) {
  const tones: Record<string, string> = {
    green: "text-droid border-droid/30 bg-droid/8",
    amber: "text-amber border-amber/30 bg-amber/8",
    cyan: "text-cyan border-cyan/30 bg-cyan/8",
    plain: "text-dim border-edge bg-pane2",
  };
  return <span className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 font-mono text-[11px] leading-5 ${tones[tone]}`}>{children}</span>;
}
