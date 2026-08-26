import { useEffect, useState } from "react";
import { LogoMark } from "../data";
import { useTheme } from "../lib";

const NAV = [
  ["学习路径", "#path"],
  ["子系统", "#modules"],
  ["启动流程", "#boot"],
  ["专题深潜", "#specials"],
  ["进度测验", "#progress"],
  ["术语表", "#glossary"],
  ["资源", "#resources"],
] as const;

export function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const { theme, toggleTheme } = useTheme();
  const dark = theme === "dark";
  return (
    <button
      onClick={toggleTheme}
      className={`inline-flex items-center gap-2 rounded border px-2.5 py-2 transition-all duration-300 ${
        dark ? "border-edge2 text-amber hover:border-amber/50 hover:bg-amber/[0.06]" : "border-edge2 text-cyan hover:border-cyan/50 hover:bg-cyan/[0.06]"
      }`}
      aria-label={dark ? "切换到亮色主题" : "切换到暗色主题"}
      title={dark ? "切换到亮色主题" : "切换到暗色主题"}
    >
      {dark ? (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
          <circle cx="12" cy="12" r="4.2" stroke="currentColor" strokeWidth="2" />
          <path d="M12 2.5v2.4M12 19.1v2.4M2.5 12h2.4M19.1 12h2.4M4.9 4.9l1.7 1.7M17.4 17.4l1.7 1.7M19.1 4.9l-1.7 1.7M6.6 17.4l-1.7 1.7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      ) : (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
          <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
        </svg>
      )}
      {!compact && <span className="font-mono text-[11px] tracking-wider">{dark ? "亮色" : "暗色"}</span>}
    </button>
  );
}

export function ScrollProgress() {
  const [p, setP] = useState(0);
  useEffect(() => {
    const onScroll = () => {
      const h = document.documentElement;
      const max = h.scrollHeight - h.clientHeight;
      setP(max > 0 ? h.scrollTop / max : 0);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return (
    <div className="fixed top-0 left-0 right-0 z-[110] h-[2.5px] bg-transparent pointer-events-none">
      <div className="h-full bg-droid shadow-[0_0_12px_rgba(61,220,132,0.7)]" style={{ width: `${p * 100}%` }} />
    </div>
  );
}

export function Nav() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return (
    <header className={`fixed top-0 left-0 right-0 z-[100] transition-all duration-500 ${scrolled ? "bg-abyss/85 backdrop-blur-md border-b border-edge" : "bg-transparent border-b border-transparent"}`}>
      <div className="mx-auto max-w-7xl px-5 lg:px-8 h-16 flex items-center gap-8">
        <a href="#/" className="flex items-center gap-2.5 group">
          <LogoMark />
          <span className="font-display font-bold text-[15px] tracking-tight text-ink group-hover:text-droid transition-colors duration-300">
            AOSP <span className="text-droid">研习社</span>
          </span>
        </a>
        <nav className="hidden lg:flex items-center gap-7 ml-6" aria-label="主导航">
          {NAV.map(([label, href]) => (
            <a key={href} href={href} className="font-mono text-[12px] tracking-wide text-dim hover:text-droid transition-colors duration-200 link-underline">
              {label}
            </a>
          ))}
        </nav>
        <div className="hidden lg:flex ml-auto items-center gap-3">
          <ThemeToggle />
          <a
            href="https://source.android.com/docs"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 font-mono text-[11.5px] px-3.5 py-2 rounded border border-edge2 text-dim hover:text-droid hover:border-droid/40 transition-all duration-300"
          >
            source.android.com ↗
          </a>
        </div>
        <div className="lg:hidden ml-auto">
          <ThemeToggle compact />
        </div>
        <button onClick={() => setOpen(!open)} className="lg:hidden ml-2 w-9 h-9 rounded border border-edge flex flex-col items-center justify-center gap-[5px]" aria-label="菜单" aria-expanded={open}>
          <span className={`w-4 h-[2px] bg-ink transition-all duration-300 ${open ? "rotate-45 translate-y-[3.5px]" : ""}`} />
          <span className={`w-4 h-[2px] bg-ink transition-all duration-300 ${open ? "-rotate-45 -translate-y-[3.5px]" : ""}`} />
        </button>
      </div>
      {open && (
        <nav className="lg:hidden border-t border-edge bg-abyss/95 backdrop-blur-md px-5 py-4 space-y-1" aria-label="移动端导航">
          {NAV.map(([label, href]) => (
            <a key={href} href={href} onClick={() => setOpen(false)} className="block py-2.5 font-mono text-[13px] text-dim hover:text-droid transition-colors duration-200">
              {label}
            </a>
          ))}
        </nav>
      )}
    </header>
  );
}

export function Ambient() {
  return (
    <div className="fixed inset-0 z-0 pointer-events-none" aria-hidden>
      <div className="absolute inset-0 bg-grid" />
      <div className="absolute -top-40 -left-40 w-[620px] h-[620px] rounded-full bg-droid/[0.05] blur-[130px]" />
      <div className="absolute top-1/3 -right-52 w-[560px] h-[560px] rounded-full bg-cyan/[0.05] blur-[130px]" />
      <div className="absolute bottom-0 left-1/4 w-[480px] h-[480px] rounded-full bg-amber/[0.04] blur-[120px]" />
      <div className="noise-layer absolute inset-0" />
      <svg className="glyph-float absolute left-[8%] top-[24%] text-edge2" width="34" height="34" viewBox="0 0 32 32" fill="none">
        <path d="M8 21a8 8 0 0 1 16 0v2.6H8V21Z" stroke="currentColor" strokeWidth="1.5" />
      </svg>
      <svg className="glyph-float absolute right-[10%] top-[58%] text-edge2" style={{ animationDelay: "-4s" }} width="26" height="26" viewBox="0 0 24 24" fill="none">
        <rect x="5" y="5" width="14" height="14" rx="2" stroke="currentColor" strokeWidth="1.5" />
        <path d="M9 2v3M15 2v3M9 19v3M15 19v3M2 9h3M2 15h3M19 9h3M19 15h3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
      <svg className="glyph-float absolute left-[16%] bottom-[14%] text-edge2" style={{ animationDelay: "-8s" }} width="24" height="24" viewBox="0 0 24 24" fill="none">
        <circle cx="5.5" cy="12" r="2.5" stroke="currentColor" strokeWidth="1.5" />
        <circle cx="18.5" cy="12" r="2.5" stroke="currentColor" strokeWidth="1.5" />
        <path d="M8 12h8" stroke="currentColor" strokeWidth="1.5" />
      </svg>
    </div>
  );
}

export function Footer() {
  return (
    <footer className="relative z-10 border-t border-edge bg-pane/60">
      <div className="mx-auto max-w-7xl px-5 lg:px-8 py-14 grid md:grid-cols-[1.4fr_1fr_1fr] gap-10">
        <div>
          <div className="flex items-center gap-2.5">
            <LogoMark />
            <span className="font-display font-bold text-[15px] text-ink">
              AOSP <span className="text-droid">研习社</span>
            </span>
          </div>
          <p className="mt-4 max-w-sm text-[13px] leading-[1.9] text-dim">
            一个面向源码学习者的 Android 开源工程导读：六个阶段、八大子系统、可交互的启动与合成时间线，所有路径直指真实代码。
          </p>
          <p className="mt-5 font-mono text-[11px] text-faint leading-relaxed">
            本站为学习项目，与 Google / Android 官方无隶属关系。<br />Android 是 Google LLC 的商标。
          </p>
        </div>
        <div>
          <p className="font-mono text-[10.5px] tracking-[0.26em] text-faint uppercase mb-4">站内导航</p>
          <ul className="space-y-2.5">
            {NAV.map(([label, href]) => (
              <li key={href}>
                <a href={href} className="text-[13px] text-dim hover:text-droid transition-colors duration-200 link-underline">{label}</a>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className="font-mono text-[10.5px] tracking-[0.26em] text-faint uppercase mb-4">外部入口</p>
          <ul className="space-y-2.5">
            {[
              ["Android Code Search", "https://cs.android.com"],
              ["官方文档", "https://source.android.com/docs"],
              ["Git 仓库", "https://android.googlesource.com"],
              ["Gerrit 评审", "https://android-review.googlesource.com"],
            ].map(([label, href]) => (
              <li key={href}>
                <a href={href} target="_blank" rel="noreferrer" className="text-[13px] text-dim hover:text-cyan transition-colors duration-200 link-underline">
                  {label} ↗
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="border-t border-edge/70">
        <div className="mx-auto max-w-7xl px-5 lg:px-8 py-5 flex flex-wrap items-center justify-between gap-3">
          <p className="font-mono text-[11px] text-faint">© 2026 AOSP 研习社 · 为读懂 Android 而生</p>
          <p className="font-mono text-[11px] text-faint">
            built with <span className="text-droid">♥</span> &amp; <span className="text-cyan">rg</span> &amp; <span className="text-amber">logcat</span>
          </p>
        </div>
      </div>
    </footer>
  );
}
