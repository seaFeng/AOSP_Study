import { useEffect, useState } from "react";
import { QUIZ } from "../data";
import { Chip, MaskHeading, Reveal } from "../lib";
import { ProgressRing } from "../lessonKit";

const KEY = "aosp-progress-v1";

const MILESTONES = [
  { id: "m01", stage: "01", text: "构建环境自检通过（JDK 17 / git / repo）" },
  { id: "m02", stage: "01", text: "repo sync 全量完成" },
  { id: "m03", stage: "01", text: "首次 m 构建成功并进入模拟器" },
  { id: "m04", stage: "02", text: "画出七段启动接力图" },
  { id: "m05", stage: "02", text: "用 getprop 抓到三个开机信号" },
  { id: "m06", stage: "02", text: "自定义 init 服务验证成功" },
  { id: "m07", stage: "03", text: "读懂 AMS startActivity 调用链" },
  { id: "m08", stage: "03", text: "讲清 Input 事件分发路径" },
  { id: "m09", stage: "04", text: "dumpsys SurfaceFlinger 看懂 Layer" },
  { id: "m10", stage: "04", text: "解释 VSYNC 与 Triple Buffering" },
  { id: "m11", stage: "05", text: "说清 dex2oat 与 JIT 的分工" },
  { id: "m12", stage: "05", text: "跟踪一次 Binder ioctl 全路径" },
  { id: "m13", stage: "06", text: "用 RRO 完成一次换肤" },
  { id: "m14", stage: "06", text: "SELinux 策略从 denied 到放行" },
  { id: "m15", stage: "06", text: "向上游提交第一个 patch" },
];

function Tracker() {
  const [done, setDone] = useState<Record<string, boolean>>(() => {
    try {
      return JSON.parse(localStorage.getItem(KEY) || "{}") as Record<string, boolean>;
    } catch {
      return {};
    }
  });
  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify(done));
  }, [done]);

  const count = MILESTONES.filter((m) => done[m.id]).length;
  const pct = count / MILESTONES.length;

  return (
    <div className="rounded-xl border border-edge bg-pane/70 p-6 sm:p-7">
      <div className="flex items-center gap-5">
        <ProgressRing value={pct} />
        <div>
          <p className="font-display font-bold text-lg text-ink leading-tight">总体进度</p>
          <p className="mt-1 text-[12.5px] text-dim">
            <span className="text-droid font-medium">{count}</span> / {MILESTONES.length} 个里程碑 · 自动保存在本地
          </p>
        </div>
      </div>
      <ul className="mt-6 space-y-2">
        {MILESTONES.map((m, i) => {
          const on = !!done[m.id];
          return (
            <li key={m.id}>
              <button
                onClick={() => setDone((p) => ({ ...p, [m.id]: !p[m.id] }))}
                aria-pressed={on}
                className={`w-full flex items-center gap-3.5 rounded-lg border px-3.5 py-2.5 text-left transition-all duration-300 ${
                  on ? "border-droid/35 bg-droid/[0.06]" : "border-edge bg-abyss/40 hover:border-edge2 hover:-translate-y-[1px]"
                }`}
              >
                <span
                  className={`w-[17px] h-[17px] rounded border flex items-center justify-center shrink-0 transition-all duration-300 ${
                    on ? "bg-droid border-droid" : "border-edge2 bg-pane"
                  }`}
                >
                  <svg
                    width="10"
                    height="10"
                    viewBox="0 0 24 24"
                    fill="none"
                    className={`text-abyss transition-all duration-300 ${on ? "opacity-100 scale-100" : "opacity-0 scale-50"}`}
                  >
                    <path d="M4 12.5 9.5 18 20 6.5" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </span>
                <span className={`flex-1 text-[13px] transition-colors duration-300 ${on ? "text-droid2 line-through decoration-droid/40" : "text-ink"}`}>
                  {m.text}
                </span>
                <span className="font-mono text-[10px] text-faint shrink-0">S{m.stage}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Quiz() {
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [submitted, setSubmitted] = useState(false);
  const score = QUIZ.reduce((acc, q, i) => acc + (answers[i] === q.ans ? 1 : 0), 0);
  const answered = Object.keys(answers).length;

  return (
    <div className="rounded-xl border border-edge bg-pane/70 p-6 sm:p-7 flex flex-col">
      <div className="flex items-center gap-3">
        <span className="font-mono text-[11px] tracking-[0.24em] text-amber uppercase">Quiz</span>
        <h3 className="font-display font-bold text-lg text-ink">随堂六问</h3>
        <span className="ml-auto font-mono text-[11px] text-faint">
          {submitted ? (
            <span className={score >= 5 ? "text-droid" : score >= 3 ? "text-amber" : "text-rose"}>
              得分 {score} / {QUIZ.length}
            </span>
          ) : (
            `已答 ${answered} / ${QUIZ.length}`
          )}
        </span>
      </div>

      <div className="mt-5 space-y-6">
        {QUIZ.map((q, qi) => (
          <div key={qi}>
            <p className="text-[13.5px] font-medium text-ink">
              <span className="font-mono text-[11px] text-faint mr-2">Q{qi + 1}</span>
              {q.q}
            </p>
            <div className="mt-2.5 grid sm:grid-cols-2 gap-2">
              {q.opts.map((opt, oi) => {
                const chosen = answers[qi] === oi;
                const correct = q.ans === oi;
                let cls = "border-edge bg-abyss/40 text-dim hover:border-edge2 hover:text-ink";
                if (!submitted && chosen) cls = "border-droid/50 bg-droid/[0.08] text-ink";
                if (submitted && correct) cls = "border-droid/60 bg-droid/[0.1] text-droid2";
                if (submitted && chosen && !correct) cls = "border-rose/50 bg-rose/[0.07] text-rose";
                return (
                  <button
                    key={oi}
                    disabled={submitted}
                    onClick={() => setAnswers((p) => ({ ...p, [qi]: oi }))}
                    className={`rounded-lg border px-3.5 py-2.5 text-left font-mono text-[12px] transition-all duration-200 disabled:cursor-default ${cls}`}
                  >
                    <span className="opacity-60 mr-2">{String.fromCharCode(65 + oi)}.</span>
                    {opt}
                  </button>
                );
              })}
            </div>
            {submitted && (
              <p className="panel-in mt-2.5 text-[12px] leading-relaxed text-dim border-l-2 border-cyan/40 pl-3">
                {q.why}
              </p>
            )}
          </div>
        ))}
      </div>

      <div className="mt-7 pt-5 border-t border-edge flex flex-wrap items-center gap-3">
        {!submitted ? (
          <button
            onClick={() => setSubmitted(true)}
            disabled={answered < QUIZ.length}
            className="font-display font-bold text-[13.5px] px-5 py-2.5 rounded-lg bg-droid text-abyss hover:bg-droid2 disabled:opacity-40 disabled:pointer-events-none transition-all duration-300 hover:-translate-y-[1px]"
          >
            提交答案
          </button>
        ) : (
          <button
            onClick={() => {
              setSubmitted(false);
              setAnswers({});
            }}
            className="font-display font-medium text-[13.5px] px-5 py-2.5 rounded-lg border border-edge2 text-dim hover:text-ink hover:border-droid/40 transition-colors duration-200"
          >
            重新作答
          </button>
        )}
        {!submitted && answered < QUIZ.length && (
          <span className="font-mono text-[11px] text-faint">全部作答后可提交</span>
        )}
        {submitted && score === QUIZ.length && <Chip tone="green">全对！可以去阶段 02 继续了</Chip>}
      </div>
    </div>
  );
}

export function ProgressQuiz() {
  return (
    <section id="progress" className="relative z-10 scroll-mt-20">
      <div className="mx-auto max-w-7xl px-5 lg:px-8 py-24 lg:py-28">
        <MaskHeading
          kicker="05 · Progress & Quiz"
          title="进度自己记，理解自己测"
          desc="十五个里程碑对应六个阶段的硬核产出，勾选即存入本地；六道题检验你对启动与系统的直觉——全对再往下走。"
        />
        <div className="mt-12 grid lg:grid-cols-[0.95fr_1.05fr] gap-8 items-start">
          <Reveal>
            <Tracker />
          </Reveal>
          <Reveal delay={140}>
            <Quiz />
          </Reveal>
        </div>
      </div>
    </section>
  );
}
