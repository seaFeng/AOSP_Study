import { useState } from "react";
import { STAGES } from "./data";
import type { Check, Faq, LessonSection } from "./lessonKit";
import { Callout, Checklist, FaqList, LessonShell, SectionHead, SpecTable } from "./lessonKit";
import { Chip, CodeBlock } from "./lib";

/* ================= data ================= */

const SECTIONS: LessonSection[] = [
  { id: "l1-objectives", no: "1.1", title: "学习目标" },
  { id: "l1-requirements", no: "1.2", title: "硬件与系统要求" },
  { id: "l1-toolchain", no: "1.3", title: "工具链安装" },
  { id: "l1-sync", no: "1.4", title: "同步源码树" },
  { id: "l1-build", no: "1.5", title: "第一次完整构建" },
  { id: "l1-tree", no: "1.6", title: "源码树全景导览" },
  { id: "l1-reading", no: "1.7", title: "读码方法论" },
  { id: "l1-checklist", no: "1.8", title: "阶段验收清单" },
  { id: "l1-faq", no: "1.9", title: "常见坑与排障" },
];

const OBJECTIVES = [
  ["搭得起", "建立一台通过检查清单的 AOSP 构建机：JDK 17、Git、repo 全部就位"],
  ["拉得下", "用 repo 完成整棵源码树的同步，理解 manifest 与 1300+ 子仓库的关系"],
  ["编得过", "掌握 source → lunch → m → emulator 的标准动线，拿到第一份产物"],
  ["画得出", "合上屏幕能画出源码树地图：每个顶层目录住着谁、归哪个阶段管"],
] as const;

const SPEC_ROWS = [
  ["操作系统", "Ubuntu 20.04 LTS (x64)", "Ubuntu 22.04 / 24.04 LTS"],
  ["CPU", "8 核 x86_64", "16 核以上，核心数直接决定编译时长"],
  ["内存", "16 GB", "32 ~ 64 GB（链接阶段非常吃内存）"],
  ["磁盘", "250 GB SSD", "500 GB+ NVMe：源码 ≈100 GB + out ≈150 GB"],
  ["网络", "稳定的外网出口", "国内镜像加速（TUNA / USTC）"],
] as const;

const VARIANT_ROWS = [
  ["user", "锁定发布版：无 root、无调试符号", "真机出厂形态"],
  ["userdebug", "≈ user，但可 root、adb 默认可调试", "⭐ 学习首选"],
  ["eng", "开发版，附带完整调试工具与日志", "板级 bring-up 阶段"],
] as const;

const IMAGES = [
  ["system.img", "Android 框架与系统应用", "frameworks/ · packages/"],
  ["vendor.img", "HAL 与厂商组件", "hardware/ · device/"],
  ["boot.img", "Linux 内核 + ramdisk（init 第一阶段）", "kernel/ · system/"],
  ["super.img", "动态分区容器（Android 10+）", "build/make 打包生成"],
  ["userdata.img", "用户数据分区，恢复出厂即清空", "运行时生成"],
] as const;

type DirEntry = { dir: string; role: string; hot?: boolean; stage: string; detail: string; lives: string[] };

const DIRS: DirEntry[] = [
  {
    dir: "frameworks/",
    role: "⭐ 框架层",
    hot: true,
    stage: "03",
    detail:
      "整个系统的心脏：AMS / WMS / PMS 等系统服务运行在 base/services，应用调用的 Java API 层在 base/core。读 AOSP 的多数时间都会停在这里。",
    lives: ["frameworks/base/services/", "frameworks/base/core/", "frameworks/native/"],
  },
  {
    dir: "system/",
    role: "原生系统",
    stage: "02",
    detail: "C++ 世界的第一现场：init 进程、logd、vold、SELinux 策略。开机后内核拉起的第一个用户态进程就出自这里。",
    lives: ["system/core/init/", "system/logging/logd/", "system/sepolicy/"],
  },
  {
    dir: "art/",
    role: "ART 运行时",
    stage: "05",
    detail: "5.0 起取代 Dalvik：dex2oat 做 AOT 编译，JIT + Profile 引导优化，GC 与线程模型都在这里实现。",
    lives: ["art/runtime/", "art/compiler/", "art/dex2oat/"],
  },
  {
    dir: "bionic/",
    role: "C 库与链接器",
    stage: "05",
    detail: "Android 自研的 libc / libm / libdl 和动态链接器。所有 native 代码——包括 ART 自己——都跑在它之上。",
    lives: ["bionic/libc/", "bionic/linker/"],
  },
  {
    dir: "kernel/",
    role: "内核源码",
    stage: "05",
    detail: "通用内核源码树与各平台的 build config；Binder、ashmem、ion/dma-heaps 等 Android 特有驱动值得单独研读。",
    lives: ["kernel/common/", "kernel/build.config", "kernel/tests/"],
  },
  {
    dir: "hardware/",
    role: "HAL 硬件抽象",
    stage: "04",
    detail: "HIDL / AIDL 接口定义与参考实现，Project Treble 划下的那条边界线：框架更新不再强迫厂商重写 HAL。",
    lives: ["hardware/interfaces/", "hardware/libhardware/"],
  },
  {
    dir: "build/",
    role: "构建系统",
    stage: "06",
    detail: "编译入口：source build/envsetup.sh 注入 lunch 与 m；Soong（Blueprint→ninja）与遗留 Make 双轨并存。",
    lives: ["build/envsetup.sh", "build/soong/", "build/make/core/"],
  },
  {
    dir: "bootable/",
    role: "引导与恢复",
    stage: "02",
    detail: "bootloader 相关代码与 recovery：OTA 升级包的安装逻辑、A/B 分区切换都能在这里找到。",
    lives: ["bootable/recovery/", "bootable/libbootloader/"],
  },
  {
    dir: "packages/",
    role: "系统应用",
    stage: "03",
    detail: "自带源码的系统应用：Settings、Launcher3、SystemUI……是练习「改一行、编一次、看效果」的最佳沙盘。",
    lives: ["packages/apps/Settings/", "packages/apps/Launcher3/"],
  },
  {
    dir: "device/",
    role: "设备配置",
    stage: "06",
    detail: "每款设备的 BoardConfig 与产品 makefile。generic/ 与 cuttlefish 是最干净的学习样本，Pixel 系列可对照真机。",
    lives: ["device/google/cuttlefish/", "device/generic/"],
  },
  {
    dir: "external/",
    role: "第三方开源库",
    stage: "01",
    detail: "随 AOSP 一同编译的数百个开源库：skia 画图形、boringssl 管加密、protobuf 传数据，版本都被钉死保证可复现。",
    lives: ["external/skia/", "external/boringssl/", "external/zlib/"],
  },
  {
    dir: "prebuilts/",
    role: "预编译工具链",
    stage: "01",
    detail: "clang、JDK、Go 等按平台预编译好的工具链，保证任何机器上构建结果一致，不依赖外部环境。",
    lives: ["prebuilts/clang/host/", "prebuilts/jdk/"],
  },
  {
    dir: "cts/",
    role: "兼容性测试",
    stage: "06",
    detail: "Compatibility Test Suite——决定一台设备「能不能叫 Android」的考卷，也是验证自定义修改没破坏语义的标尺。",
    lives: ["cts/tests/", "cts/tools/"],
  },
  {
    dir: "vendor/",
    role: "厂商私有",
    stage: "06",
    detail: "厂商闭源实现通常落在这里；刷入工厂镜像后才会出现，定制 ROM 时经常要和它打交道。",
    lives: ["vendor/<oem>/proprietary/"],
  },
];

const METHODS = [
  {
    tag: "首选",
    tone: "green" as const,
    name: "Android Code Search",
    url: "https://cs.android.com",
    host: "cs.android.com",
    desc: "跨分支全文检索 + 符号跳转 + 引用查找。搜 ActivityManagerService 三秒定位源码，支持直接跳转到任意 Android 版本。",
  },
  {
    tag: "查历史",
    tone: "cyan" as const,
    name: "Git 网页仓库",
    url: "https://android.googlesource.com",
    host: "android.googlesource.com",
    desc: "按仓库浏览原始代码与完整 git 历史，适合回答「这行代码是哪个提交改的、为什么改」这类考古问题。",
  },
  {
    tag: "深挖",
    tone: "amber" as const,
    name: "AIDEGen / Android Studio",
    url: "https://source.android.com/docs/setup/develop/ide",
    host: "source.android.com",
    desc: "用 aidagen 从构建产物生成 IDE 工程，把 frameworks/base 拖进 Android Studio，断点单步跟读系统服务。",
  },
];

const FAQS: Faq[] = [
  {
    q: "repo sync 中途失败、连接被重置怎么办？",
    a: "直接重跑 repo sync -c -j4 即可，它是幂等的；个别仓库损坏时加 --force-sync。国内网络强烈建议把 -u 换成 TUNA / USTC 镜像，并设置 REPO_URL 指向镜像的 git-repo。",
  },
  {
    q: "编译时 ninja 被 kill / 提示 out of memory？",
    a: "链接阶段单进程就可能吃掉十几 GB 内存。降低并行度 m -j8，或加一条 16 GB 的 swap；预算允许就上 32 GB+ 内存，回报立竿见影。",
  },
  {
    q: "磁盘占用为什么会爆？",
    a: "全量历史克隆 + 编译产物轻松超过 300 GB。用 --depth=1 浅克隆省下约六成源码体积；清产物用 m installclean（只清 image）或 m clean（全清，慎用）。",
  },
  {
    q: "lunch 之后找不到 emulator 命令？",
    a: "emulator 由 lunch 环境注入，确认先 source build/envsetup.sh 再 lunch；Linux 上还需把用户加入 kvm 组才能硬件加速；Apple Silicon 请选 aosp_cf_arm64 等 arm64 目标。",
  },
  {
    q: "想改的 Java 代码到底在哪？比如 AMS。",
    a: "路径是 frameworks/base/services/core/java/com/android/server/am/。养成习惯：先在 cs.android.com 搜类名拿到路径，再回到本地树里用 rg 精确定位。",
  },
];

const CHECKS: Check[] = [
  { id: "c1", text: "环境自检通过：JDK 17、git、repo --version 全部就位" },
  { id: "c2", text: "repo sync -c 完整结束，终端没有红色报错" },
  { id: "c3", text: "lunch + m 首次完整构建成功（忍住没中途 clean）" },
  { id: "c4", text: "emulator 启动并进入 Launcher 桌面" },
  { id: "c5", text: "能默写源码树地图：说清每个顶层目录住着谁" },
  { id: "c6", text: "定位到 AMS 源码，加一行自定义日志并编译验证" },
];

/* ================= directory explorer ================= */

function DirExplorer() {
  const [sel, setSel] = useState(0);
  const d = DIRS[sel];
  return (
    <div className="rounded-lg border border-edge bg-pane overflow-hidden">
      <div className="grid md:grid-cols-[250px_1fr]">
        <div className="border-b md:border-b-0 md:border-r border-edge bg-pane2/40 max-h-[340px] md:max-h-[430px] overflow-y-auto">
          {DIRS.map((item, i) => (
            <button
              key={item.dir}
              onClick={() => setSel(i)}
              className={`w-full text-left px-4 py-2.5 flex items-center gap-2.5 border-b border-edge/50 last:border-0 transition-all duration-200 ${
                sel === i
                  ? "bg-droid/10 text-ink border-l-2 border-l-droid"
                  : "text-dim hover:bg-pane hover:text-ink border-l-2 border-l-transparent"
              }`}
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" className={sel === i ? "text-droid" : "text-faint"}>
                <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
              </svg>
              <span className="font-mono text-[12.5px] truncate">{item.dir}</span>
              {item.hot && <span className="ml-auto font-mono text-[10px] text-amber shrink-0">HOT</span>}
            </button>
          ))}
        </div>
        <div key={d.dir} className="panel-in p-5 sm:p-6 flex flex-col">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="font-mono text-[15px] text-droid">{d.dir}</span>
            <span className="text-[13px] text-ink font-medium">{d.role}</span>
            <span className="ml-auto font-mono text-[10.5px] px-2 py-0.5 rounded border border-edge text-faint">
              主修于阶段 {d.stage}
            </span>
          </div>
          <p className="mt-3.5 text-[13.5px] leading-[1.9] text-dim">{d.detail}</p>
          <p className="mt-5 font-mono text-[10.5px] tracking-[0.22em] text-faint uppercase">这里住着</p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {d.lives.map((l) => (
              <code key={l} className="font-mono text-[12px] px-2.5 py-1 rounded bg-abyss border border-edge text-cyan/90">
                {l}
              </code>
            ))}
          </div>
          <div className="mt-auto pt-5">
            <div className="flex gap-1.5">
              {DIRS.map((_, i) => (
                <button
                  key={i}
                  aria-label={`查看 ${DIRS[i].dir}`}
                  onClick={() => setSel(i)}
                  className={`h-1 flex-1 rounded-full transition-all duration-300 ${i === sel ? "bg-droid" : "bg-edge hover:bg-edge2"}`}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ================= lesson 01 ================= */

export function Lesson01({
  onClose,
  onNavigate,
  prev,
  next,
}: {
  onClose: () => void;
  onNavigate?: (id: string) => void;
  prev?: import("./data").Stage;
  next?: import("./data").Stage;
}) {
  const stage = STAGES[0];
  return (
    <LessonShell
      stage={stage}
      sections={SECTIONS}
      checkKey="aosp-lesson01-checks"
      checks={CHECKS}
      prev={prev}
      next={next}
      onClose={onClose}
      onNavigate={onNavigate}
      chips={
        <>
          <Chip tone="green">⏱ 建议 1~2 天</Chip>
          <Chip tone="plain">难度 · 入门</Chip>
          <Chip tone="cyan">前置 · Linux 命令行 / Git</Chip>
          <Chip tone="amber">产出 · 完整构建 × 源码树地图</Chip>
        </>
      }
    >
      {({ checks, toggle }) => (
        <>
          {/* 1.1 objectives */}
          <section id="l1-objectives" className="scroll-mt-10">
            <SectionHead no="1.1" title="学习目标" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              这一章不碰任何源码细节，只做两件事：<span className="text-ink font-medium">把地基打到能随时编译</span>，以及
              <span className="text-ink font-medium">在脑子里铺开一张源码地图</span>。之后所有阶段的深挖，都靠这张地图导航。
            </p>
            <div className="grid sm:grid-cols-2 gap-3.5">
              {OBJECTIVES.map(([k, v], i) => (
                <div key={k} className="group rounded-lg border border-edge bg-pane p-5 transition-all duration-300 hover:border-droid/40 hover:-translate-y-[2px]">
                  <div className="flex items-baseline gap-3">
                    <span className="font-display font-bold text-2xl text-droid/80">{`0${i + 1}`}</span>
                    <span className="font-display font-bold text-[15px] text-ink">{k}</span>
                  </div>
                  <p className="mt-2.5 text-[13px] leading-relaxed text-dim">{v}</p>
                </div>
              ))}
            </div>
          </section>

          {/* 1.2 requirements */}
          <section id="l1-requirements" className="scroll-mt-10">
            <SectionHead no="1.2" title="硬件与系统要求" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              AOSP 官方只支持 Linux 构建（macOS 可编部分目标）。下面是一张「能编过」与「编得爽」的分界线：
            </p>
            <SpecTable head={["项目", "最低门槛", "推荐配置"]} rows={SPEC_ROWS} />
            <div className="mt-5 space-y-4">
              <Callout tone="warn" title="Windows 与 macOS 用户">
                Windows 请走 WSL2（Ubuntu 22.04）或虚拟机，直接在 NTFS 上构建会遇到符号链接与权限问题；Apple Silicon 可编译
                aosp_cf_arm64 等目标，但 x86 模拟器不可用。
              </Callout>
              <Callout tone="tip" title="一块好 SSD 是最值的投资">
                全量构建是数万个文件的读写风暴，NVMe 与机械盘的差距可以是从 3 小时到 40 分钟。
              </Callout>
            </div>
          </section>

          {/* 1.3 toolchain */}
          <section id="l1-toolchain" className="scroll-mt-10">
            <SectionHead no="1.3" title="工具链安装" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              第一步装齐编译依赖与 <span className="font-mono text-[13px] text-cyan">repo</span> —— 它读取一份 manifest
              XML，把 1300 多个 git 仓库按正确分支摆到正确位置，是管理 AOSP 源码树的唯一入口。
            </p>
            <div className="space-y-5">
              <CodeBlock
                title="terminal · 安装基础依赖（Ubuntu 22.04+）"
                code={`sudo apt update\nsudo apt install -y git-core gnupg flex bison build-essential \\\n  zip curl zlib1g-dev libc6-dev-i386 libncurses5 x11proto-core-dev \\\n  libx11-dev lib32z1-dev libgl1-mesa-dev libxml2-utils xsltproc \\\n  unzip fontconfig python3 python3-pip rsync openjdk-17-jdk`}
                note="JDK 必须是 17：AOSP 构建自身用 Java 写（soong_ui），版本不对会直接在开头报错"
              />
              <CodeBlock
                title="terminal · 安装 repo 工具"
                code={`mkdir -p ~/bin\ncurl https://storage.googleapis.com/git-repo-downloads/repo > ~/bin/repo\nchmod a+x ~/bin/repo\necho 'export PATH=~/bin:$PATH' >> ~/.bashrc && source ~/.bashrc\nrepo --version   # 能打印版本即成功`}
              />
            </div>
          </section>

          {/* 1.4 sync */}
          <section id="l1-sync" className="scroll-mt-10">
            <SectionHead no="1.4" title="同步源码树" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              选一个分支初始化 manifest，然后全量同步。<span className="text-ink font-medium">--depth=1 浅克隆</span>
              能省下约六成体积，等真正需要查历史时再 repo sync 补全。
            </p>
            <CodeBlock
              title="terminal · 初始化并同步（约 100 GB，留足时间）"
              code={`mkdir aosp && cd aosp\n\n# 国内网络推荐 TUNA 镜像；-b 指定要学的分支\nrepo init -u https://mirrors.tuna.tsinghua.edu.cn/git/AOSP/platform/manifest \\\n  -b android-15.0.0_r1 --depth=1\n\nrepo sync -c -j8 --no-tags`}
              note="同步完成后约 1300+ 个子仓库就位；网络抖动中断直接重跑同一条命令即可"
            />
            <div className="mt-5">
              <Callout tone="warn" title="磁盘预警">
                源码约 100 GB，编译产物还会再吃 100~150 GB。开工前先 <span className="font-mono text-[12.5px] text-amber">df -h</span>{" "}
                确认剩余空间 ≥ 300 GB，否则大概率在 ninja 90% 时功亏一篑。
              </Callout>
            </div>
          </section>

          {/* 1.5 first build */}
          <section id="l1-build" className="scroll-mt-10">
            <SectionHead no="1.5" title="第一次完整构建" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              标准三连：<span className="font-mono text-[13px] text-cyan">source</span> 注入命令 →
              <span className="font-mono text-[13px] text-cyan"> lunch</span> 选定「产品 × 变体」→
              <span className="font-mono text-[13px] text-cyan"> m</span> 触发 Soong/ninja 全量构建。
            </p>
            <CodeBlock
              title="terminal · 标准动线"
              code={`source build/envsetup.sh        # 注入 lunch / m / croot 等命令\nlunch aosp_arm64-userdebug      # 选择目标：产品 aosp_arm64 × 变体 userdebug\nm -j$(nproc)                    # 完整构建（首次 1~3 小时，去喝杯咖啡）\nemulator                        # 启动模拟器，亲眼验收成果`}
              note="产物落在 out/target/product/<device>/：system.img · vendor.img · boot.img 等"
            />
            <div className="mt-6 space-y-6">
              <div>
                <p className="font-mono text-[11px] tracking-[0.22em] text-faint uppercase mb-3">lunch 的三种构建变体</p>
                <SpecTable head={["变体", "特征", "用途"]} rows={VARIANT_ROWS} />
              </div>
              <div>
                <p className="font-mono text-[11px] tracking-[0.22em] text-faint uppercase mb-3">构建产物 → 分区对照</p>
                <div className="rounded-lg border border-edge bg-pane divide-y divide-edge/60 overflow-hidden">
                  {IMAGES.map(([img, what, from]) => (
                    <div key={img} className="flex flex-wrap sm:flex-nowrap items-baseline gap-x-4 gap-y-1 px-5 py-3 transition-colors duration-200 hover:bg-pane2/50">
                      <code className="font-mono text-[12.5px] text-amber w-[130px] shrink-0">{img}</code>
                      <span className="text-[13px] text-ink flex-1">{what}</span>
                      <span className="font-mono text-[11.5px] text-faint">← {from}</span>
                    </div>
                  ))}
                </div>
              </div>
              <Callout tone="tip" title="用 ccache 把第二次构建压到几十分钟">
                安装 ccache 后设置 <span className="font-mono text-[12.5px] text-droid">export CCACHE_DIR=~/.ccache && ccache -M 50G</span>
                ，之后增量构建与分支切换的速度会有数量级差异。
              </Callout>
            </div>
          </section>

          {/* 1.6 tree */}
          <section id="l1-tree" className="scroll-mt-10">
            <SectionHead no="1.6" title="源码树全景导览" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              点开每个顶层目录，弄清「这里住着谁」。标签上的阶段编号，就是你以后回来深挖它的时机。
            </p>
            <DirExplorer />
          </section>

          {/* 1.7 reading */}
          <section id="l1-reading" className="scroll-mt-10">
            <SectionHead no="1.7" title="读码方法论" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              读 AOSP 不靠蛮力，靠工具链。三种姿势覆盖从「快速定位」到「单步跟读」的全部场景：
            </p>
            <div className="space-y-3.5">
              {METHODS.map((m, i) => (
                <a
                  key={m.name}
                  href={m.url}
                  target="_blank"
                  rel="noreferrer"
                  className="group flex items-start gap-5 rounded-lg border border-edge bg-pane p-5 transition-all duration-300 hover:border-droid/40 hover:-translate-y-[2px] hover:shadow-[0_16px_40px_-18px_rgba(0,0,0,0.8)]"
                >
                  <span className="font-display font-bold text-3xl text-edge2 group-hover:text-droid transition-colors duration-300 leading-none mt-0.5">
                    {i + 1}
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span className="font-display font-bold text-[15.5px] text-ink">{m.name}</span>
                      <Chip tone={m.tone}>{m.tag}</Chip>
                      <span className="font-mono text-[11.5px] text-faint">{m.host} ↗</span>
                    </span>
                    <span className="block mt-2 text-[13px] leading-relaxed text-dim">{m.desc}</span>
                  </span>
                </a>
              ))}
            </div>
            <div className="mt-5">
              <Callout tone="note" title="黄金动线：搜 → 读 → 验">
                在 Code Search 定位类与调用链 → 回到本地树用 <span className="font-mono text-[12.5px] text-cyan">rg</span>{" "}
                精读上下文 → 加一行日志重新编译，用 logcat 验证猜想。闭环一次，胜过泛读十遍。
              </Callout>
            </div>
          </section>

          {/* 1.8 checklist */}
          <section id="l1-checklist" className="scroll-mt-10">
            <SectionHead no="1.8" title="阶段验收清单" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              六项全部点亮才算通关本章，进度会自动保存在浏览器里——右上角的圆环同步为你计数。
            </p>
            <Checklist
              items={CHECKS}
              state={checks}
              toggle={toggle}
              milestone="M-01"
              completeMsg="阶段 01 通关。地图已到手——下一站沿启动流程走进系统内部。"
            />
          </section>

          {/* 1.9 faq */}
          <section id="l1-faq" className="scroll-mt-10">
            <SectionHead no="1.9" title="常见坑与排障" />
            <p className="text-[14px] leading-[1.9] text-dim mb-6">
              这些坑每一届学习者都会踩。先读一遍，能省下十几个小时的排查时间：
            </p>
            <FaqList faqs={FAQS} />
          </section>
        </>
      )}
    </LessonShell>
  );
}
