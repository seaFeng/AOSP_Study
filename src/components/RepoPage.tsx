import { useEffect, useRef, useState } from "react";
import { Callout, FaqList, SectionHead } from "../lessonKit";
import { Chip, CodeBlock, Reveal, useReducedMotion, useScramble } from "../lib";
import { ThemeToggle } from "./Chrome";

const PAGE_ANCHORS = [
  ["repo-intro", "总览"],
  ["repo-manifest", "manifest"],
  ["repo-sync", "sync 机制"],
  ["repo-commands", "命令面板"],
  ["repo-workflows", "实战剧本"],
  ["repo-mirrors", "镜像加速"],
  ["repo-versions", "版本选择"],
  ["repo-faq", "FAQ"],
] as const;

const SYNC_LINES = [
  { text: "$ repo sync -c -j8 --no-tags", ok: false },
  { text: "Fetching: 1312/1312 projects", ok: false },
  { text: "platform/frameworks/base .......... done  (18.4s)", ok: false },
  { text: "platform/art ...................... done  ( 9.1s)", ok: false },
  { text: "platform/kernel/common ............ done  (22.7s)", ok: false },
  { text: "Syncing work tree: 1312/1312", ok: false },
  { text: "✓ repo sync has finished successfully.", ok: true },
];

function useSyncLoop(reduced: boolean) {
  const [n, setN] = useState(reduced ? SYNC_LINES.length : 0);
  useEffect(() => {
    if (reduced) return;
    if (n >= SYNC_LINES.length) {
      const t = window.setTimeout(() => setN(0), 3600);
      return () => window.clearTimeout(t);
    }
    const t = window.setTimeout(() => setN((x) => x + 1), n === 0 ? 900 : 620);
    return () => window.clearTimeout(t);
  }, [n, reduced]);
  return n;
}

function SyncTerminal() {
  const reduced = useReducedMotion();
  const n = useSyncLoop(reduced);
  const pct = Math.round((Math.min(n, SYNC_LINES.length) / SYNC_LINES.length) * 100);
  return (
    <div className="relative rounded-xl border border-edge bg-[#0c1218] shadow-[0_40px_90px_-30px_rgba(0,0,0,0.9)] overflow-hidden scanlines">
      <div className="flex items-center gap-2 px-4 h-11 border-b border-edge bg-pane2/80">
        <span className="w-3 h-3 rounded-full bg-rose/80" />
        <span className="w-3 h-3 rounded-full bg-amber/80" />
        <span className="w-3 h-3 rounded-full bg-droid/80" />
        <span className="ml-3 font-mono text-[11px] text-faint truncate">builder@aosp: ~/aosp — repo sync</span>
        <span className="ml-auto flex items-center gap-1.5 font-mono text-[10px] text-droid">
          <span className="live-dot inline-block w-1.5 h-1.5 rounded-full bg-droid" />
          LOOP
        </span>
      </div>
      <div className="p-5 min-h-[240px] font-mono text-[12.5px] leading-[1.95]">
        {SYNC_LINES.map((l, i) => {
          if (i > n) return null;
          return (
            <div key={i} className={l.ok ? "text-droid" : "text-[#b8c9d9]"}>
              {l.ok ? l.text : l.text}
              {!l.ok && i === n && n < SYNC_LINES.length && <span className="term-caret ml-1" />}
            </div>
          );
        })}
      </div>
      <div className="px-5 pb-4">
        <div className="h-[5px] rounded-full bg-edge overflow-hidden">
          <div className="h-full rounded-full bg-droid transition-all duration-500 ease-out" style={{ width: `${pct}%` }} />
        </div>
        <p className="mt-2 font-mono text-[10.5px] text-faint">同步进度 {pct}% · 幂等操作，断线重跑即可</p>
      </div>
    </div>
  );
}

function TopBar() {
  const [active, setActive] = useState("");
  const reduced = useReducedMotion();
  useEffect(() => {
    const ids = PAGE_ANCHORS.map(([id]) => id);
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive(e.target.id);
      },
      { rootMargin: "-20% 0px -70% 0px" }
    );
    ids.forEach((id) => {
      const el = document.getElementById(id);
      if (el) io.observe(el);
    });
    return () => io.disconnect();
  }, []);
  const jump = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
  };
  return (
    <header className="sticky top-0 z-[100] border-b border-edge bg-abyss/88 backdrop-blur-md">
      <div className="mx-auto max-w-6xl px-5 lg:px-8 h-16 flex items-center gap-4">
        <a href="#/" className="group flex items-center gap-2 font-mono text-[12px] text-dim hover:text-droid transition-colors duration-200 shrink-0">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" className="transition-transform duration-300 group-hover:-translate-x-1">
            <path d="M19 12H5m6-6-6 6 6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          返回首页
        </a>
        <nav className="hidden lg:flex items-center gap-5 ml-4 overflow-x-auto" aria-label="专题页内导航">
          {PAGE_ANCHORS.map(([id, label]) => (
            <button key={id} onClick={() => jump(id)} className={`font-mono text-[11.5px] whitespace-nowrap transition-colors duration-200 link-underline ${active === id ? "text-droid" : "text-dim hover:text-ink"}`}>
              {label}
            </button>
          ))}
        </nav>
        <div className="ml-auto">
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}

const REPO_FAQS = [
  { q: ".repo 目录和眼前这棵树是什么关系？", a: ".repo/manifests 是清单仓库本体；.repo/projects/*.git 存放每个项目的真实 git 对象库，你看到的工作目录通过 gitdir 链接指向它们。所以任何子目录都是货真价实的 git 检出——在里面直接用 git log、git commit 完全没问题。" },
  { q: "repo sync 和 git pull 有什么区别？", a: "git pull 只管一个仓库；repo sync 是整棵树的对账：补齐缺失的仓库、按需删除多余的（--prune）、逐个拉取并把你的本地主题分支 rebase 到新上游。它是 1300 个 git pull 的智能编排，外加冲突时的安全刹车。" },
  { q: "可以随便改任何子目录的代码吗？", a: "可以，每个目录都是独立的 git 仓库，本地随便开分支、随便提交。唯一的边界在上游：想推回 AOSP 必须走 repo upload 进 Gerrit 评审——这正是阶段 06 上游贡献工作流的起点。" },
  { q: "浅克隆（--depth=1）之后想要完整历史怎么办？", a: "重新执行不带 --depth 的 repo init，然后 repo sync 目标项目，repo 会补拉完整历史。日常建议保持浅克隆，需要考古某个仓库时再单独补全它。" },
  { q: "manifest 里的 groups 到底有什么用？", a: "它是仓库的分组标签：darwin 组只在需要 Mac 工具链时拉取，notdefault 组默认跳过。init 时用 -g default,-darwin 这样的表达式裁剪，能显著减小同步量——CI 机器上尤其值得。" },
];

const MIRRORS = [
  { name: "清华大学 TUNA", host: "mirrors.tuna.tsinghua.edu.cn", url: "https://mirrors.tuna.tsinghua.edu.cn/help/AOSP/", note: "教育网首选，长期稳定" },
  { name: "中科大 USTC", host: "mirrors.ustc.edu.cn", url: "https://mirrors.ustc.edu.cn/help/aosp.html", note: "南方链路友好" },
];

export function RepoPage() {
  const kicker = useScramble("SPECIAL DEEP DIVE · REPO", 20);
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "auto" });
  }, []);
  return (
    <div className="relative min-h-screen bg-abyss text-ink font-body">
      <div className="fixed inset-0 z-0 pointer-events-none" aria-hidden>
        <div className="absolute inset-0 bg-grid" />
        <div className="absolute -top-40 right-0 w-[560px] h-[560px] rounded-full bg-droid/[0.05] blur-[130px]" />
        <div className="absolute bottom-0 -left-40 w-[520px] h-[520px] rounded-full bg-cyan/[0.05] blur-[130px]" />
      </div>
      <div className="relative z-10">
        <TopBar />

        <main className="mx-auto max-w-5xl px-5 lg:px-8">
          {/* hero */}
          <section className="pt-16 lg:pt-24 pb-14 grid lg:grid-cols-[1.05fr_0.95fr] gap-12 items-center">
            <div>
              <p className="font-mono text-[11px] sm:text-[12px] tracking-[0.34em] text-droid uppercase min-h-[18px]">
                <span className="text-faint mr-2">//</span>
                {kicker}
              </p>
              <h1 className="mt-5 font-display font-bold text-4xl sm:text-5xl lg:text-[3.6rem] leading-[1.08] tracking-tight text-ink">
                repo<span className="text-droid">：</span>
                <br />
                指挥 <span className="text-droid">1300+</span> 个仓库的总谱
              </h1>
              <p className="mt-6 max-w-xl text-[15px] leading-[1.9] text-dim">
                AOSP 不是一个 git 仓库，而是一千三百多个仓库的联邦。repo 是 Google 用 Python 写的总指挥：读一份
                <span className="text-ink font-medium"> manifest 清单</span>，让整棵源码树同版本、同分支、同进退。这份专题把它拆成可交互的模型。
              </p>
              <div className="mt-7 flex flex-wrap gap-2">
                <Chip tone="green">源码 · gerrit.googlesource.com/git-repo</Chip>
                <Chip tone="cyan">本质 · git 的编排层</Chip>
                <Chip tone="amber">联动 · 阶段 01 与阶段 06</Chip>
              </div>
            </div>
            <Reveal delay={150}>
              <SyncTerminal />
            </Reveal>
          </section>

          <div className="space-y-20 pb-24">
            {/* R-01 */}
            <section id="repo-intro" className="scroll-mt-24">
              <SectionHead no="R-01" title="全景：一份清单管千仓" />
              <p className="text-[14px] leading-[1.9] text-dim mb-6">
                repo 自己不做版本控制——它站在 git 之上做三件事：<span className="text-ink font-medium">按 manifest 布局仓库、按分支对齐版本、按命令批量操作</span>。你在任何子目录里用的仍然是原汁原味的 git。
              </p>
              <div className="grid sm:grid-cols-3 gap-3.5">
                {[
                  ["布局", "clone 1300+ 仓库到清单指定的路径", "manifest 的 path 属性"],
                  ["对齐", "所有仓库钉在同一个 revision", "init -b 写的就是这里"],
                  ["批处理", "跨仓库执行命令与提交", "repo forall / upload"],
                ].map(([t, d, s], i) => (
                  <Reveal key={t} delay={i * 80}>
                    <div className="group h-full rounded-lg border border-edge bg-pane p-5 transition-all duration-300 hover:border-droid/40 hover:-translate-y-[2px]">
                      <div className="flex items-baseline gap-3">
                        <span className="font-display font-bold text-2xl text-droid/80">{`0${i + 1}`}</span>
                        <span className="font-display font-bold text-[15px] text-ink">{t}</span>
                      </div>
                      <p className="mt-2.5 text-[12.5px] leading-relaxed text-dim">{d}</p>
                      <code className="mt-3 block font-mono text-[10.5px] text-faint">{s}</code>
                    </div>
                  </Reveal>
                ))}
              </div>
              <div className="mt-5">
                <Callout tone="note" title="安装 repo 只需要一个脚本">
                  repo 本体是一个 Python 脚本：curl 下来、chmod +x、放进 PATH 就完事（见首页「环境速成」step 1）。国内可设置
                  <span className="font-mono text-[12.5px] text-cyan"> export REPO_URL=&lt;镜像&gt;/git-repo</span> 让它自我更新也走镜像。
                </Callout>
              </div>
            </section>

            {/* R-02 manifest */}
            <section id="repo-manifest" className="scroll-mt-24">
              <SectionHead no="R-02" title="manifest：千仓的图纸" />
              <p className="text-[14px] leading-[1.9] text-dim mb-6">
                repo init 克隆的不是源码，而是 <span className="font-mono text-[13px] text-cyan">platform/manifest</span> 这个清单仓库。default.xml 里的每个标签都是一个旋钮：
              </p>
              <Reveal delay={100}>
                <div className="rounded-lg border border-edge bg-pane overflow-hidden">
                  <div className="px-5 pt-5">
                    <pre className="font-mono text-[12px] sm:text-[12.5px] leading-[2.1] text-[color:var(--c-codetext)] overflow-x-auto">
{`<manifest>
  <remote name="aosp"
      fetch="https://android.googlesource.com"
      review="https://android-review.googlesource.com" />

  <default remote="aosp"
      revision="refs/tags/android-15.0.0_r1"
      sync-j="4" />

  <project path="frameworks/base"
      name="platform/frameworks/base" groups="pdk-cw-fs,pdk-fs" />

  <project path="build/soong" name="platform/build/soong">
      <copyfile src="soong_ui.bash" dest="soong_ui.bash" />
  </project>

  <remove-project name="platform/prebuilts/gcc/darwin-x86" />
</manifest>`}
                    </pre>
                  </div>
                  <div className="grid sm:grid-cols-2 gap-3 p-5">
                    {[
                      ["<remote>", "服务器别名：fetch 从哪拉，review 往哪推"],
                      ["<default>", "全局缺省：revision 就是 init -b 写入的版本钉"],
                      ["<project>", "一行一仓库：name 是仓库全名，path 是落地目录"],
                      ["groups", "分组标签：-g 表达式可按组裁剪同步范围"],
                      ["<copyfile>", "软链魔法：soong_ui.bash 由此出现在根目录"],
                      ["<remove-project>", "裁剪继承：从默认清单里摘掉某个仓库"],
                    ].map(([t, d]) => (
                      <div key={t} className="rounded-lg border border-edge bg-abyss/60 px-4 py-3">
                        <code className="font-mono text-[12px] text-droid">{t}</code>
                        <p className="mt-1.5 text-[12px] leading-relaxed text-dim">{d}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </Reveal>
              <div className="mt-5">
                <Callout tone="tip" title="manifest 本身也是 git 仓库">
                  .repo/manifests 里可以 git log 看清单的演进史；-m 参数能换用自定义清单文件——这正是厂商 ROM 在 AOSP 基础上增删仓库的方式。
                </Callout>
              </div>
            </section>

            {/* R-03 sync */}
            <section id="repo-sync" className="scroll-mt-24">
              <SectionHead no="R-03" title="sync 六拍：不是下载，是对账" />
              <p className="text-[14px] leading-[1.9] text-dim mb-6">
                「同步」的本质是<span className="text-ink font-medium">整树对账</span>：补克隆、拉新、变基、链接、报告。理解这六拍，同步报错就不再是天书：
              </p>
              <div className="rounded-lg border border-edge bg-pane divide-y divide-edge/60 overflow-hidden">
                {[
                  ["01", "读取 manifest", "解析清单，得到「该有哪些仓库、各自钉在哪个版本」"],
                  ["02", "比对本地状态", "扫描 .repo/project.list，算出缺的 / 多的 / 旧的"],
                  ["03", "并行 fetch", "按 sync-j 并行拉取——耗时大头，断线重跑最频繁的阶段"],
                  ["04", "变基本地分支", "把 repo start 的主题分支 rebase 到新上游；冲突就停下等你"],
                  ["05", "落盘与链接", "检出工作区、执行 copyfile/linkfile、更新 project.list"],
                  ["06", "报告收尾", "打印摘要；残留改动 repo status 查，游离分支 repo prune 扫"],
                ].map(([no, t, d]) => (
                  <div key={no} className="flex items-start gap-4 px-5 py-3.5 transition-colors duration-200 hover:bg-pane2/50">
                    <span className="font-display font-bold text-lg text-droid/70 shrink-0 w-7">{no}</span>
                    <p className="text-[13px] leading-relaxed">
                      <span className="text-ink font-medium">{t}</span>
                      <span className="text-faint mx-2">—</span>
                      <span className="text-dim">{d}</span>
                    </p>
                  </div>
                ))}
              </div>
              <div className="mt-5">
                <Callout tone="warn" title="force-sync 与 --prune 的边界">
                  --force-sync 会丢弃目标仓库的本地改动；--prune 会删掉清单里已不存在的仓库。动手前先 repo diff 留底——对账工具很聪明，但不会替你心疼未提交的代码。
                </Callout>
              </div>
            </section>

            {/* R-04 commands */}
            <section id="repo-commands" className="scroll-mt-24">
              <SectionHead no="R-04" title="命令面板：十三式" />
              <p className="text-[14px] leading-[1.9] text-dim mb-6">从入场到上游贡献，按场景分四组。所有命令悬停可复制：</p>
              <div className="grid md:grid-cols-2 gap-5">
                {[
                  { title: "入场 · init", tone: "text-droid", cmds: [
                    { cmd: "repo init -u <url> -b android-15.0.0_r1", note: "-u 清单仓库，-b 版本钉" },
                    { cmd: "repo init ... --depth=1 -g default,-notdefault", note: "浅克隆 + 组过滤，省约六成体积" },
                    { cmd: "repo help sync", note: "任何子命令都能 help" },
                  ]},
                  { title: "同步 · sync", tone: "text-cyan", cmds: [
                    { cmd: "repo sync -c -j8 --no-tags", note: "-c 只拉当前分支；幂等，中断重跑" },
                    { cmd: "repo sync frameworks/base build/soong", note: "按路径只同步指定项目" },
                    { cmd: "repo sync --force-sync <path>", note: "强制对齐（丢弃该仓库本地改动）" },
                  ]},
                  { title: "开发 · start / upload", tone: "text-amber", cmds: [
                    { cmd: "repo start my-topic --all", note: "批量创建主题分支" },
                    { cmd: "repo status && repo diff", note: "跨 1300 仓库查未提交改动" },
                    { cmd: "repo upload .", note: "推到 Gerrit——上游贡献的标准出口" },
                    { cmd: "repo prune", note: "清理已合入上游的本地分支" },
                  ]},
                  { title: "诊断 · forall / info", tone: "text-rose", cmds: [
                    { cmd: "repo forall -p -c 'git log --oneline -3'", note: "每个仓库批量执行 shell 命令" },
                    { cmd: "repo info -o", note: "当前 manifest 的远程与分支" },
                    { cmd: "repo branches", note: "所有仓库的本地分支全景" },
                  ]},
                ].map((g) => (
                  <div key={g.title} className="rounded-xl border border-edge bg-pane/70 p-5">
                    <p className={`font-mono text-[11px] tracking-[0.24em] uppercase mb-4 ${g.tone}`}>
                      <span className="text-faint mr-2">//</span>{g.title}
                    </p>
                    <div className="space-y-2.5">
                      {g.cmds.map((c) => (
                        <CmdCard key={c.cmd} cmd={c.cmd} note={c.note} />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* R-05 workflows */}
            <section id="repo-workflows" className="scroll-mt-24">
              <SectionHead no="R-05" title="实战剧本：照着演" />
              <p className="text-[14px] leading-[1.9] text-dim mb-6">日常与 AOSP 打交道，九成是这三个场景：</p>
              <div className="space-y-5">
                <CodeBlock
                  title="剧本 1 · 换分支对照学习（15 → 14）"
                  code={`repo init -b android-14.0.0_r1     # 只是改写 manifest 里的 revision\nrepo sync -c -j8 --no-tags          # 按新图纸增量校准整棵树\n\n# 你 repo start 出来的主题分支会被保留并 rebase——\n# 本地改动不会消失在版本切换里`}
                  note="manifest 即版本：切分支不是重新下载，而是一次全树校准"
                />
                <CodeBlock
                  title="剧本 2 · 中断与损坏的三档修复"
                  code={`# 档 1 · 断线 / 超时：直接重跑（幂等）\nrepo sync -c -j8\n\n# 档 2 · 单个仓库损坏：强制对齐该仓库（丢弃其本地改动！）\nrepo sync --force-sync frameworks/base\n\n# 档 3 · 全局大扫除：所有仓库回到 manifest 状态\nrepo forall -c 'git reset --hard && git clean -fd'`}
                  note="force-sync 与 reset --hard 都会吞掉未提交改动，动手前先 repo diff 留底"
                />
                <CodeBlock
                  title="剧本 3 · forall 把 1300 个仓库当一个用"
                  code={`repo forall -p -c 'git log --oneline -3'      # -p 在每个输出前加项目名\nrepo forall -c 'git stash push -m snapshot'   # 一键给所有脏仓库打快照\nrepo forall -g pdk -c 'git status -s'         # -g 按 manifest 分组过滤\nrepo forall -c 'git checkout -- .'            # 撤销所有未暂存改动`}
                />
              </div>
            </section>

            {/* R-06 mirrors */}
            <section id="repo-mirrors" className="scroll-mt-24">
              <SectionHead no="R-06" title="镜像加速：国内网络的生命线" />
              <p className="text-[14px] leading-[1.9] text-dim mb-6">
                直连 android.googlesource.com 同步 100 GB 是持久战；换成国内镜像，<span className="text-ink font-medium">速度提升一个数量级</span>。镜像同时托管清单与全部项目仓库，-u 换一个地址即可：
              </p>
              <div className="space-y-5">
                <CodeBlock
                  title="方案 A · init 时换清单地址（推荐）"
                  code={`# 清华 TUNA\nrepo init -u https://mirrors.tuna.tsinghua.edu.cn/git/AOSP/platform/manifest \\\n  -b android-15.0.0_r1 --depth=1\n\n# 中科大 USTC\nrepo init -u https://mirrors.ustc.edu.cn/aosp/platform/manifest \\\n  -b android-15.0.0_r1 --depth=1`}
                  note="清单里的 fetch 地址已随镜像一同替换，sync 自动走镜像拉项目"
                />
                <CodeBlock
                  title="方案 B · 全局替换（已有树 / 老清单）"
                  code={`# 让 repo 自我更新也走镜像\necho 'export REPO_URL=https://mirrors.tuna.tsinghua.edu.cn/git/git-repo' >> ~/.bashrc\n\n# 对已有源码树：批量改写各仓库的 remote url\nrepo forall -c 'git remote set-url aosp https://mirrors.tuna.tsinghua.edu.cn/git/AOSP/$REPO_PATH'`}
                />
                <div className="grid sm:grid-cols-2 gap-3.5">
                  {MIRRORS.map((m) => (
                    <a key={m.host} href={m.url} target="_blank" rel="noreferrer" className="group rounded-lg border border-edge bg-pane p-5 transition-all duration-300 hover:border-cyan/40 hover:-translate-y-[2px]">
                      <div className="flex items-center justify-between gap-3">
                        <span className="font-display font-bold text-[14.5px] text-ink group-hover:text-cyan transition-colors duration-300">{m.name}</span>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" className="text-faint group-hover:text-cyan transition-all duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 shrink-0">
                          <path d="M7 17 17 7M9 7h8v8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      </div>
                      <p className="font-mono text-[10.5px] text-faint mt-0.5">{m.host}</p>
                      <p className="mt-2.5 text-[12.5px] text-dim">{m.note} · 官方帮助文档 ↗</p>
                    </a>
                  ))}
                </div>
              </div>
            </section>

            {/* R-07 versions */}
            <section id="repo-versions" className="scroll-mt-24">
              <SectionHead no="R-07" title="版本选择：分支、标签与主线" />
              <p className="text-[14px] leading-[1.9] text-dim mb-6">repo init -b 可以填三种 ref，含义完全不同：</p>
              <div className="rounded-lg border border-edge bg-pane overflow-hidden">
                <table className="w-full min-w-[560px] text-left text-[13px]">
                  <thead>
                    <tr className="border-b border-edge bg-pane2/70">
                      {["类型", "示例", "特点", "适合"].map((h) => (
                        <th key={h} className="px-5 py-3 font-mono text-[11px] tracking-[0.18em] text-faint font-medium uppercase">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {[
                      ["发布标签", "android-15.0.0_r1", "精确到某次安全补丁，树完全冻结", "系统学习的首选——可复现"],
                      ["发布分支", "android15-release", "该版本的活跃开发分支，持续前进", "想看某版本最新修复"],
                      ["主干", "main", "所有功能的汇流点，日更", "追踪最新特性（不稳定）"],
                    ].map((r) => (
                      <tr key={r[0]} className="border-b border-edge/60 last:border-0 transition-colors duration-200 hover:bg-pane2/50">
                        <td className="px-5 py-3.5 font-medium text-ink whitespace-nowrap">{r[0]}</td>
                        <td className="px-5 py-3.5 font-mono text-[12.5px] text-cyan/90">{r[1]}</td>
                        <td className="px-5 py-3.5 text-dim">{r[2]}</td>
                        <td className="px-5 py-3.5 text-dim">{r[3]}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="mt-5">
                <CodeBlock
                  title="terminal · 查看可用版本"
                  code={`# 方法 1 · 看清单仓库的所有 ref\ngit ls-remote https://mirrors.tuna.tsinghua.edu.cn/git/AOSP/platform/manifest \\\n  | grep -E "android-1[45]"\n\n# 方法 2 · 已同步的树里看当前钉在哪\ncat .repo/manifests/default.xml | grep revision`}
                  note="标签命名规律：android-<版本>.<小版本>.<修订>_r<序号>，序号越大补丁越新"
                />
              </div>
              <div className="mt-5">
                <Callout tone="note" title="学习建议">从 <span className="font-mono text-[12.5px] text-droid">android-15.0.0_r1</span> 这类稳定标签入手：文档齐全、社区资料对得上号；等地图画熟了，再切 main 看世界最前沿的样子。</Callout>
              </div>
            </section>

            {/* R-08 faq */}
            <section id="repo-faq" className="scroll-mt-24">
              <SectionHead no="R-08" title="常见误会，一次掰正" />
              <p className="text-[14px] leading-[1.9] text-dim mb-6">「repo 是另一种 git」「.repo 是缓存」——这些误会让人在出错时找错方向：</p>
              <FaqList faqs={REPO_FAQS} />
            </section>

            {/* 返回 */}
            <section className="pt-4">
              <div className="rounded-xl border border-droid/30 bg-droid/[0.05] p-7 flex flex-wrap items-center gap-5">
                <div className="flex-1 min-w-[240px]">
                  <p className="font-mono text-[10.5px] tracking-[0.26em] text-droid uppercase">专题完毕</p>
                  <p className="mt-2 font-display font-bold text-xl text-ink">工具已上手？回主线继续深挖系统</p>
                  <p className="mt-1.5 text-[13px] text-dim">阶段 01 的第 1.4 节「同步源码树」与这份专题互为表里。</p>
                </div>
                <a href="#/" className="group inline-flex items-center gap-2.5 font-display font-bold text-[14px] px-6 py-3.5 rounded-lg bg-droid text-abyss hover:bg-droid2 transition-all duration-300 hover:-translate-y-[2px] hover:shadow-[0_16px_40px_-16px_rgba(61,220,132,0.5)]">
                  返回学习主线
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" className="transition-transform duration-300 group-hover:translate-x-1">
                    <path d="M5 12h14m-6-6 6 6-6 6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </a>
              </div>
            </section>
          </div>
        </main>
      </div>
    </div>
  );
}

function CmdCard({ cmd, note }: { cmd: string; note: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(cmd);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
    } catch {
      setCopied(false);
    }
  };
  return (
    <div className="group rounded-lg border border-edge bg-abyss/60 p-3.5 transition-all duration-200 hover:border-edge2">
      <div className="flex items-start gap-3">
        <code className="flex-1 font-mono text-[11.5px] leading-relaxed text-cyan/90 break-all">{cmd}</code>
        <button
          onClick={copy}
          className={`shrink-0 font-mono text-[10px] px-2 py-1 rounded border transition-all duration-200 ${copied ? "text-droid border-droid/50 bg-droid/[0.08]" : "text-faint border-edge hover:text-droid hover:border-droid/40 opacity-0 group-hover:opacity-100"}`}
          aria-label={`复制 ${cmd}`}
        >
          {copied ? "✓ 已复制" : "复制"}
        </button>
      </div>
      <p className="mt-2 text-[11.5px] leading-relaxed text-faint">{note}</p>
    </div>
  );
}
