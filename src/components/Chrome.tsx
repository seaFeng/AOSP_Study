import { useEffect, useState } from "react";
import { LogoMark } from "../data";

/* ============ ambient background ============ */

const GLYPHS = [
  { t: "{ }", x: "6%", y: "18%", d: "0s", s: "text-[26px]" },
  { t: "</>", x: "88%", y: "14%", d: "1.8s", s: "text-[22px]" },
  { t: "01", x: "80%", y: "72%", d: "3.2s", s: "text-[30px]" },
  { t: "&&", x: "12%", y: "78%", d: "0.9s", s: "text-[20px]" },
  { t: ">>", x: "48%", y: "8%", d: "2.4s", s: "text-[18px]" },
];

export function Ambient() {
  return (
    <div className="fixed inset-0 z-0 pointer-events-none" aria-hidden>
      <div className="absolute inset-0 bg-grid" />
      <div
        className="absolute -top-40 left-1/2 -translate-x-1/2 w-[900px] h-[560px] rounded-full opacity-[0.13]"
        style={{ background: "radial-gradient(closest-side, #3ddc84, transparent 70%)" }}
      />
      <div
        className="absolute top-[38%] -right-48 w-[620px] h-[620px] rounded-full opacity-[0.07]"
        style={{ background: "radial-gradient(closest-side, #56c8d8, transparent 70%)" }}
      />
      <div
        className="absolute bottom-[-200px] -left-40 w-[640px] h-[640px] rounded-full opacity-[0.06]"
        style={{ background: "radial-gradient(closest-side, #ffb454, transparent 70%)" }}
      />
      {GLYPHS.map((g) => (
        <span
          key={g.t + g.x}
          className={`glyph-float absolute font-mono text-edge2/80 select-none ${g.s}`}
          style={{ left: g.x, top: g.y, animationDelay: g.d }}
        >
          {g.t}
        </span>
      ))}
      <div className="noise-layer absolute inset-0" />
    </div>
  );
}

/* ============ scroll progress ============ */

export function ScrollProgress() {
  const [p, setP] = useState(0);
  useEffect(() => {
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const h = document.documentElement;
        const max = h.scrollHeight - h.clientHeight;
        setP(max > 0 ? h.scrollTop / max : 0);
      });
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);
  return (
    <div className="fixed top-0 left-0 right-0 h-[2px] z-[80] pointer-events-none" aria-hidden>
      <div className="h-full bg-droid shadow-[0_0_12px_rgba(61,220,132,0.7)]" style={{ width: `${p * 100}%` }} />
    </div>
  );
}

/* ============ nav ============ */

const LINKS = [
  { href: "#path", label: "学习路径" },
  { href: "#modules", label: "子系统" },
  { href: "#boot", label: "启动与环境" },
  { href: "#progress", label: "进度" },
  { href: "#glossary", label: "术语" },
  { href: "#resources", label: "资源" },
];

export function Nav() {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return (
    <header
      className={`fixed top-0 left-0 right-0 z-[70] transition-all duration-500 ${
        scrolled ? "bg-abyss/85 backdrop-blur-md border-b border-edge shadow-[0_10px_40px_-20px_rgba(0,0,0,0.9)]" : "bg-transparent border-b border-transparent"
      }`}
    >
      <div className="mx-auto max-w-7xl px-5 lg:px-8 h-16 flex items-center gap-6">
        <a href="#top" className="flex items-center gap-3 group">
          <span className="transition-transform duration-300 group-hover:rotate-[8deg]">
            <LogoMark />
          </span>
          <span className="leading-tight">
            <span className="block font-display font-bold text-[15px] text-ink tracking-tight">AOSP 研习社</span>
            <span className="block font-mono text-[9.5px] tracking-[0.3em] text-faint uppercase">Android Source Lab</span>
          </span>
        </a>
        <nav className="ml-auto hidden md:flex items-center gap-1" aria-label="主导航">
          {LINKS.map((l) => (
            <a
              key={l.href}
              href={l.href}
              className="px-3 py-2 rounded text-[13px] text-dim hover:text-ink hover:bg-pane2/70 transition-colors duration-200"
            >
              {l.label}
            </a>
          ))}
        </nav>
        <a
          href="#path"
          className="ml-auto md:ml-2 font-mono text-[11.5px] px-3.5 py-2 rounded border border-droid/40 bg-droid/[0.08] text-droid hover:bg-droid/[0.15] hover:border-droid/60 transition-all duration-200"
        >
          开始学习 →
        </a>
      </div>
    </header>
  );
}

/* ============ footer ============ */

export function Footer() {
  return (
    <footer className="relative z-10 border-t border-edge bg-pane/40">
      <div className="mx-auto max-w-7xl px-5 lg:px-8 py-14 grid gap-10 md:grid-cols-[1.2fr_1fr_1fr]">
        <div>
          <div className="flex items-center gap-3">
            <LogoMark size={34} />
            <span className="font-display font-bold text-lg text-ink">AOSP 研习社</span>
          </div>
          <p className="mt-4 max-w-sm text-[13px] leading-[1.9] text-dim">
            一条从「会刷机」到「能改系统」的学习路线。六个阶段、八大子系统、真实源码路径——把 Android
            这头大象，一块一块装进你的地图里。
          </p>
        </div>
        <div>
          <p className="font-mono text-[11px] tracking-[0.26em] text-faint uppercase mb-4">章节导航</p>
          <ul className="space-y-2.5">
            {LINKS.map((l) => (
              <li key={l.href}>
                <a href={l.href} className="text-[13px] text-dim hover:text-droid transition-colors duration-200 link-underline">
                  {l.label}
                </a>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className="font-mono text-[11px] tracking-[0.26em] text-faint uppercase mb-4">外部资源</p>
          <ul className="space-y-2.5">
            {[
              ["Android Code Search", "https://cs.android.com"],
              ["source.android.com", "https://source.android.com/docs"],
              ["AOSP 清华镜像", "https://mirrors.tuna.tsinghua.edu.cn/help/AOSP/"],
              ["Gerrit 评审", "https://android-review.googlesource.com"],
            ].map(([name, url]) => (
              <li key={url}>
                <a href={url} target="_blank" rel="noreferrer" className="text-[13px] text-dim hover:text-droid transition-colors duration-200 link-underline">
                  {name} ↗
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="border-t border-edge/70">
        <div className="mx-auto max-w-7xl px-5 lg:px-8 py-5 flex flex-wrap items-center gap-x-4 gap-y-2">
          <span className="font-mono text-[11px] text-faint">$ make learn -j$(nproc)</span>
          <span className="ml-auto font-mono text-[11px] text-faint">内容基于 AOSP 公开资料整理 · 仅供学习交流</span>
        </div>
      </div>
    </footer>
  );
}
