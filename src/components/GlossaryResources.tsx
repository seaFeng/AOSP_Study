import { useMemo, useState } from "react";
import { GLOSSARY, RESOURCES, VERSIONS } from "../data";
import { Chip, MaskHeading, Reveal } from "../lib";

function Glossary() {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("全部");
  const cats = useMemo(() => ["全部", ...Array.from(new Set(GLOSSARY.map((g) => g.cat)))], []);
  const list = useMemo(
    () =>
      GLOSSARY.filter(
        (g) =>
          (cat === "全部" || g.cat === cat) &&
          (g.term.toLowerCase().includes(q.toLowerCase()) ||
            g.en.toLowerCase().includes(q.toLowerCase()) ||
            g.def.includes(q))
      ),
    [q, cat]
  );

  return (
    <section id="glossary" className="relative z-10 scroll-mt-20">
      <div className="mx-auto max-w-7xl px-5 lg:px-8 py-24 lg:py-28">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <MaskHeading
            kicker="06 · Glossary"
            title="术语速查手册"
            desc="读源码时卡住的名词，九成都在这里。支持按分类筛选与全文搜索——建议收藏，常翻常新。"
          />
          <div className="w-full sm:w-[300px]">
            <label className="relative block">
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-faint pointer-events-none"
              >
                <circle cx="11" cy="11" r="6.5" stroke="currentColor" strokeWidth="2" />
                <path d="m16 16 4.5 4.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="搜索术语，如 binder…"
                className="w-full rounded-lg border border-edge bg-pane pl-10 pr-4 py-2.5 text-[13.5px] text-ink placeholder:text-faint outline-none focus:border-droid/50 focus:shadow-[0_0_0_3px_rgba(61,220,132,0.08)] transition-all duration-200"
              />
            </label>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {cats.map((c) => (
                <button
                  key={c}
                  onClick={() => setCat(c)}
                  className={`px-2.5 py-1 rounded font-mono text-[11px] border transition-all duration-200 ${
                    cat === c
                      ? "border-droid/50 bg-droid/[0.1] text-droid"
                      : "border-edge text-faint hover:text-dim hover:border-edge2"
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>
        </div>

        <p className="mt-8 font-mono text-[11px] text-faint">
          命中 <span className="text-droid">{list.length}</span> 个词条
        </p>
        <div className="mt-3 grid sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {list.map((g, i) => (
            <Reveal key={g.term} delay={Math.min(i * 40, 200)}>
              <article className="group h-full rounded-lg border border-edge bg-pane p-5 transition-all duration-300 hover:border-droid/40 hover:-translate-y-[2px] hover:shadow-[0_16px_40px_-18px_rgba(0,0,0,0.8)]">
                <div className="flex items-baseline justify-between gap-3">
                  <h3 className="font-display font-bold text-[16px] text-ink group-hover:text-droid2 transition-colors duration-300">
                    {g.term}
                  </h3>
                  <Chip tone={g.cat === "启动" ? "green" : g.cat === "通信" ? "cyan" : g.cat === "运行时" ? "amber" : "plain"}>
                    {g.cat}
                  </Chip>
                </div>
                <p className="font-mono text-[10.5px] tracking-wider text-faint uppercase mt-0.5">{g.en}</p>
                <p className="mt-3 text-[13px] leading-[1.85] text-dim">{g.def}</p>
              </article>
            </Reveal>
          ))}
          {list.length === 0 && (
            <p className="sm:col-span-2 lg:col-span-3 rounded-lg border border-dashed border-edge px-6 py-12 text-center text-[13.5px] text-faint">
              没有匹配的词条——换个关键词，或去
              <a href="https://cs.android.com" target="_blank" rel="noreferrer" className="text-droid link-underline mx-1">
                Code Search
              </a>
              直接搜源码。
            </p>
          )}
        </div>
      </div>
    </section>
  );
}

function Resources() {
  return (
    <section id="resources" className="relative z-10 scroll-mt-20 border-t border-edge/70">
      <div className="mx-auto max-w-7xl px-5 lg:px-8 py-24 lg:py-28">
        <MaskHeading
          kicker="07 · Resources"
          title="官方武器库与版本地图"
          desc="六个高频外部入口，加上一张近年版本对照表——选分支、查 API、看演进，一页搞定。"
        />
        <div className="mt-12 grid sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {RESOURCES.map((r, i) => (
            <Reveal key={r.url} delay={Math.min(i * 50, 250)}>
              <a
                href={r.url}
                target="_blank"
                rel="noreferrer"
                className="group h-full flex flex-col rounded-lg border border-edge bg-pane p-5 transition-all duration-300 hover:border-cyan/40 hover:-translate-y-[2px] hover:shadow-[0_16px_40px_-18px_rgba(0,0,0,0.8)]"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="font-display font-bold text-[15px] text-ink group-hover:text-cyan transition-colors duration-300">
                    {r.name}
                  </span>
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    className="text-faint group-hover:text-cyan transition-all duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 shrink-0"
                  >
                    <path d="M7 17 17 7M9 7h8v8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </div>
                <p className="font-mono text-[10.5px] text-faint mt-0.5">{r.host}</p>
                <p className="mt-3 text-[12.5px] leading-relaxed text-dim flex-1">{r.desc}</p>
                <div className="mt-4">
                  <Chip tone={r.tag === "读码首选" ? "green" : r.tag === "国内加速" ? "amber" : "cyan"}>{r.tag}</Chip>
                </div>
              </a>
            </Reveal>
          ))}
        </div>

        <Reveal delay={150}>
          <div className="mt-14 overflow-x-auto rounded-lg border border-edge bg-pane">
            <table className="w-full min-w-[720px] text-left text-[13px]">
              <thead>
                <tr className="border-b border-edge bg-pane2/70">
                  {["版本", "代号", "API", "年份", "学习价值"].map((h) => (
                    <th key={h} className="px-5 py-3.5 font-mono text-[11px] tracking-[0.18em] text-faint font-medium uppercase">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {VERSIONS.map((v, i) => (
                  <tr key={v[0]} className={`border-b border-edge/60 last:border-0 transition-colors duration-200 hover:bg-pane2/50 ${i === VERSIONS.length - 1 ? "bg-droid/[0.04]" : ""}`}>
                    <td className="px-5 py-3.5 font-display font-bold text-ink whitespace-nowrap">{v[0]}</td>
                    <td className="px-5 py-3.5 font-mono text-[12px] text-cyan/90">{v[1]}</td>
                    <td className="px-5 py-3.5 font-mono text-[12px] text-dim">{v[2]}</td>
                    <td className="px-5 py-3.5 font-mono text-[12px] text-faint">{v[3]}</td>
                    <td className="px-5 py-3.5 text-dim">{v[4]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-4 font-mono text-[11px] text-faint">
            <span className="text-droid">▸</span> 建议从 <span className="text-ink">android-15.0.0_r1</span> 入手：文档齐全、生态成熟，且与最新主线差异可控。
          </p>
        </Reveal>
      </div>
    </section>
  );
}

export function GlossaryResources() {
  return (
    <>
      <Glossary />
      <Resources />
    </>
  );
}
