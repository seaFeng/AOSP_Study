import React from "react";

/* ============ types ============ */

export type Stage = {
  id: string;
  no: string;
  title: string;
  en: string;
  hours: string;
  tone: "green" | "amber" | "cyan";
  goal: string;
  modules: { name: string; detail: string }[];
};

export type Subsystem = {
  id: string;
  name: string;
  en: string;
  role: string;
  desc: string;
  paths: string[];
  flow: string[];
  fact: string;
};

/* ============ logo ============ */

export function LogoMark({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden>
      <rect width="32" height="32" rx="8" fill="#101922" stroke="#1e2833" />
      <path d="M8 21a8 8 0 0 1 16 0v2.6H8V21Z" fill="#3ddc84" />
      <circle cx="12.6" cy="19.4" r="1.35" fill="#0a0e13" />
      <circle cx="19.4" cy="19.4" r="1.35" fill="#0a0e13" />
      <path d="M11 12.6 8.8 9.4M21 12.6l2.2-3.2" stroke="#3ddc84" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

/* ============ learning path ============ */

export const STAGES: Stage[] = [
  {
    id: "s1",
    no: "01",
    title: "环境与全局观",
    en: "Toolchain & Map",
    hours: "约 10 学时",
    tone: "green",
    goal: "搭好一台能编译 AOSP 的机器，完成第一次完整构建，并在脑中铺开源码树的全景地图。",
    modules: [
      { name: "硬件与系统要求", detail: "Ubuntu 22.04、16 核 / 32 GB / 500 GB SSD 的现实门槛" },
      { name: "工具链与 repo", detail: "envsetup.sh、repo init/sync 与 manifest 的作用" },
      { name: "第一次完整构建", detail: "lunch 选目标、m 出镜像、emulator 点亮" },
      { name: "源码树地图", detail: "14 个顶层目录各自住着谁" },
    ],
  },
  {
    id: "s2",
    no: "02",
    title: "启动流程",
    en: "Boot Sequence",
    hours: "约 14 学时",
    tone: "green",
    goal: "从按下电源到 Launcher 出现，把七个阶段的接力棒一次看清，知道每段代码躺在哪个目录。",
    modules: [
      { name: "Bootloader 与 boot.img", detail: "U-Boot / ABL、ramdisk 与 kernel cmdline" },
      { name: "init 进程", detail: "init.rc、属性系统与服务管理" },
      { name: "Zygote 孵化", detail: "fork 出 system_server 与全部应用进程" },
      { name: "系统服务启动", detail: "SystemServer 的服务启动顺序" },
      { name: "开机完成", detail: "boot_completed 广播与 Launcher 启动" },
    ],
  },
  {
    id: "s3",
    no: "03",
    title: "Framework 核心",
    en: "App Framework",
    hours: "约 20 学时",
    tone: "amber",
    goal: "进入 frameworks/base：读懂 AMS / WMS / PMS 如何协作，把一次点击的完整旅程走通。",
    modules: [
      { name: "四大组件管理", detail: "AMS 如何调度 Activity 生命周期" },
      { name: "Window 与显示", detail: "WMS、View 树与输入事件分发" },
      { name: "包管理", detail: "PMS 安装、权限与签名校验" },
      { name: "系统服务全家福", detail: "ServiceManager 与 Binder 注册表" },
    ],
  },
  {
    id: "s4",
    no: "04",
    title: "图形与渲染",
    en: "Graphics Pipeline",
    hours: "约 16 学时",
    tone: "cyan",
    goal: "跟着一帧画面从 App 画布走到屏幕：SurfaceFlinger、RenderThread 与 VSYNC 的节拍。",
    modules: [
      { name: "SurfaceFlinger", detail: "合成器主循环与 Layer 管理" },
      { name: "RenderThread", detail: "HWUI 与 GPU 绘制管线" },
      { name: "VSYNC 与调度", detail: "帧节拍与 Triple Buffering" },
      { name: "HWC 合成", detail: "硬件合成器与 GPU 回退" },
    ],
  },
  {
    id: "s5",
    no: "05",
    title: "运行时与内核",
    en: "ART & Kernel",
    hours: "约 18 学时",
    tone: "cyan",
    goal: "向下挖到 ART 虚拟机与 Linux 内核：dex 如何变成机器码，Binder 如何在内核里传递对象。",
    modules: [
      { name: "ART 虚拟机", detail: "dex2oat、JIT/AOT 与 GC 策略" },
      { name: "bionic 与 linker", detail: "Android 自己的 libc 与动态链接" },
      { name: "Binder 驱动", detail: "内核态的跨进程通信实现" },
      { name: "Android 内核特性", detail: "ashmem、ion/dma-heap 与 GKI" },
    ],
  },
  {
    id: "s6",
    no: "06",
    title: "定制与贡献",
    en: "Customize & Contribute",
    hours: "持续进行",
    tone: "amber",
    goal: "把知识变成作品：定制自己的系统镜像，理解 SELinux 边界，并向上游提交第一个 patch。",
    modules: [
      { name: "RRO 与 overlay", detail: "不改源码的资源定制" },
      { name: "SELinux 策略", detail: "neverallow 与 sepolicy 调试" },
      { name: "产品与设备树", detail: "device/ 目录的定制入口" },
      { name: "上游贡献", detail: "Gerrit 工作流与 CTS 验证" },
    ],
  },
];

/* ============ subsystems ============ */

export const SUBSYSTEMS: Subsystem[] = [
  {
    id: "boot",
    name: "启动系统",
    en: "Init & Boot",
    role: "用户态第一棒",
    desc: "内核之后的一切从这里开始：init 解析 init.rc、管理属性系统、孵化 Zygote，是整个用户态世界的根。",
    paths: ["system/core/init/", "system/core/rootdir/init.rc", "bootable/recovery/"],
    flow: ["boot.img", "kernel", "init (PID 1)", "zygote"],
    fact: "init 的 PID 永远是 1；它崩溃内核会直接 panic。",
  },
  {
    id: "binder",
    name: "Binder IPC",
    en: "Binder Driver",
    role: "系统的神经网络",
    desc: "Android 的跨进程通信基石：一次 ioctl 完成线程切换与对象传递，所有系统服务都通过它对外提供能力。",
    paths: ["frameworks/native/libs/binder/", "frameworks/native/cmds/servicemanager/", "kernel/drivers/android/binder.c"],
    flow: ["Client Proxy", "ioctl", "binder 驱动", "Server Stub"],
    fact: "Binder 传输是「一次拷贝」：发送方数据被直接映射进接收方地址空间。",
  },
  {
    id: "framework",
    name: "应用框架",
    en: "App Framework",
    role: "系统服务的大脑",
    desc: "AMS / WMS / PMS 等上百个系统服务运行在 system_server 里，应用通过 Binder 调用它们的 Java API。",
    paths: ["frameworks/base/services/", "frameworks/base/core/java/android/", "frameworks/base/core/java/com/android/internal/"],
    flow: ["App 调用 API", "Binder", "system_server", "AMS/WMS/PMS"],
    fact: "system_server 由 Zygote fork 而来，承载约 100+ 个系统服务。",
  },
  {
    id: "sf",
    name: "图形合成",
    en: "SurfaceFlinger",
    role: "屏幕的总调度",
    desc: "收集所有应用的图层，按 Z 序合成后交给显示器：VSYNC 是它的节拍器，HWC 是它的加速器。",
    paths: ["frameworks/native/services/surfaceflinger/", "frameworks/native/libs/gui/", "frameworks/native/libs/ui/"],
    flow: ["App Buffer", "SurfaceFlinger", "HWC/GPU 合成", "Display"],
    fact: "dumpsys SurfaceFlinger 能看见每一层 Layer 的尺寸、格式与刷新状态。",
  },
  {
    id: "art",
    name: "ART 运行时",
    en: "ART Runtime",
    role: "代码的执行引擎",
    desc: "安装时 dex2oat 预编译热点，运行时 JIT 补齐冷路径，配合 Profile 引导优化，GC 针对移动端深度定制。",
    paths: ["art/runtime/", "art/dex2oat/", "art/libdexfile/"],
    flow: [".dex", "dex2oat (AOT)", "OAT/JIT", "机器码执行"],
    fact: "ART 的 GC 能做到大部分阶段并发，停顿通常控制在毫秒级。",
  },
  {
    id: "hal",
    name: "HAL 与 Treble",
    en: "Hardware Abstraction",
    role: "框架与硬件的边界",
    desc: "Project Treble 把 HAL 隔离成独立进程，通过 HIDL/AIDL 与框架通信——系统升级不再强迫厂商重写驱动。",
    paths: ["hardware/interfaces/", "hardware/libhardware/", "vendor/<oem>/"],
    flow: ["Framework", "HIDL/AIDL", "HAL 进程", "Kernel Driver"],
    fact: "adb shell lshal 可以列出设备上所有已注册的 HAL 服务。",
  },
  {
    id: "kernel",
    name: "Linux 内核",
    en: "Kernel",
    role: "一切的地基",
    desc: "Android 跑在 Linux 内核之上：进程调度、内存管理、Binder/ashmem 等特有驱动都在这里实现。",
    paths: ["kernel/common/", "kernel/build.config", "common/drivers/android/"],
    flow: ["syscall", "内核服务", "驱动", "硬件"],
    fact: "GKI（Generic Kernel Image）让所有设备共享同一个内核二进制。",
  },
  {
    id: "soong",
    name: "构建系统",
    en: "Soong Build",
    role: "从源码到镜像",
    desc: "Soong 把 Android.bp 翻译成 ninja 图，配合遗留 Make 与 Kati，把十万级文件编译成可刷写的镜像。",
    paths: ["build/soong/", "build/make/", "build/envsetup.sh"],
    flow: ["Android.bp/mk", "Soong/Kati", "ninja", "out/*.img"],
    fact: "m -j$(nproc) 的并行度几乎线性影响编译时长，内存不足时先降 -j。",
  },
];

export function SubsystemIcon({ id, size = 22 }: { id: string; size?: number }) {
  const p: Record<string, React.ReactNode> = {
    boot: (
      <>
        <path d="M12 3v6" strokeWidth="2" strokeLinecap="round" />
        <path d="M6.6 6.8a7.5 7.5 0 1 0 10.8 0" strokeWidth="2" strokeLinecap="round" />
      </>
    ),
    binder: (
      <>
        <circle cx="5.5" cy="12" r="2.5" strokeWidth="2" />
        <circle cx="18.5" cy="12" r="2.5" strokeWidth="2" />
        <path d="M8 12h8M12 8v8" strokeWidth="2" strokeLinecap="round" />
      </>
    ),
    framework: (
      <>
        <path d="M12 3 3 8l9 5 9-5-9-5Z" strokeWidth="2" strokeLinejoin="round" />
        <path d="m3 13 9 5 9-5" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </>
    ),
    sf: (
      <>
        <rect x="3" y="4" width="18" height="13" rx="2" strokeWidth="2" />
        <path d="M9 21h6M12 17v4" strokeWidth="2" strokeLinecap="round" />
        <path d="m7 13 3-4 3 2.5L16.5 8" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </>
    ),
    art: (
      <>
        <circle cx="12" cy="12" r="3.2" strokeWidth="2" />
        <path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1" strokeWidth="2" strokeLinecap="round" />
      </>
    ),
    hal: (
      <>
        <path d="M9 7V4M15 7V4" strokeWidth="2" strokeLinecap="round" />
        <path d="M6 7h12v4a6 6 0 0 1-12 0V7Z" strokeWidth="2" strokeLinejoin="round" />
        <path d="M12 17v3" strokeWidth="2" strokeLinecap="round" />
      </>
    ),
    kernel: (
      <>
        <rect x="6" y="6" width="12" height="12" rx="2" strokeWidth="2" />
        <rect x="10" y="10" width="4" height="4" strokeWidth="1.6" />
        <path d="M9 3v3M15 3v3M9 18v3M15 18v3M3 9h3M3 15h3M18 9h3M18 15h3" strokeWidth="1.8" strokeLinecap="round" />
      </>
    ),
    soong: (
      <>
        <path d="M14 6.5 17.5 10 9 18.5H5.5V15L14 6.5Z" strokeWidth="2" strokeLinejoin="round" />
        <path d="m12.5 8 3.5 3.5" strokeWidth="2" />
        <path d="M15.5 4.5 19.5 8.5" strokeWidth="2" strokeLinecap="round" />
      </>
    ),
  };
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden>
      {p[id] ?? p.boot}
    </svg>
  );
}

/* ============ boot stages (player) ============ */

export const BOOT_STAGES = [
  {
    id: "rom",
    name: "Boot ROM",
    who: "SoC 固化代码",
    time: "≈ 毫秒",
    points: ["上电执行的第一行代码", "校验签名后跳转 Bootloader"],
  },
  {
    id: "bootloader",
    name: "Bootloader",
    who: "ABL / U-Boot",
    time: "≈ 数百毫秒",
    points: ["校验解锁状态", "加载 boot.img（kernel + ramdisk）"],
  },
  {
    id: "kernel",
    name: "Linux Kernel",
    who: "kernel/common",
    time: "≈ 1 秒",
    points: ["初始化硬件与驱动", "挂载 ramdisk，启动 init（PID 1）"],
  },
  {
    id: "init",
    name: "init",
    who: "system/core/init",
    time: "≈ 数百毫秒",
    points: ["解析 init.rc", "启动属性服务", "孵化 Zygote"],
  },
  {
    id: "zygote",
    name: "Zygote",
    who: "app_process",
    time: "≈ 1 秒",
    points: ["预加载类与资源", "fork 出 system_server"],
  },
  {
    id: "systemserver",
    name: "system_server",
    who: "frameworks/base/services",
    time: "≈ 数秒",
    points: ["启动 AMS / WMS / PMS 等 100+ 服务", "发出 ams_ready"],
  },
  {
    id: "launcher",
    name: "Launcher",
    who: "Launcher3",
    time: "终点",
    points: ["收到 BOOT_COMPLETED", "桌面出现，开机动画退出"],
  },
];

/* ============ quiz ============ */

export const QUIZ = [
  {
    q: "系统开机后，PID 为 1 的用户态进程是？",
    opts: ["init", "zygote", "system_server", "logd"],
    ans: 0,
    why: "内核启动完成后第一个 exec 的用户态程序就是 /system/bin/init，它的 PID 永远是 1。",
  },
  {
    q: "所有 Android 应用进程的「父进程」是？",
    opts: ["init", "Zygote", "system_server", "SurfaceFlinger"],
    ans: 1,
    why: "Zygote 预加载类与资源后，通过 fork 孵化出 system_server 和每一个应用进程。",
  },
  {
    q: "Binder 跨进程通信最终陷入的内核模块是？",
    opts: ["ashmem", "socket 驱动", "binder 驱动", "pipe"],
    ans: 2,
    why: "客户端通过 ioctl 进入 binder 驱动，驱动完成线程调度与内存映射，实现一次拷贝传输。",
  },
  {
    q: "lunch aosp_arm64-userdebug 中的 userdebug 指的是？",
    opts: ["产品名", "构建变体", "内核版本", "设备代号"],
    ans: 1,
    why: "lunch 选择的是「产品 × 变体」：user / userdebug / eng 是三种构建变体，userdebug 可 root 可调试。",
  },
  {
    q: "system_server 崩溃后会发生什么？",
    opts: ["仅重启该服务", "整机断电", "Zygote 自杀引发软重启", "无任何影响"],
    ans: 2,
    why: "system_server 是 Zygote 的直系子进程，它的死亡会让 Zygote 退出，init 随之重启整个 runtime——即「软重启」。",
  },
  {
    q: "负责 Activity 生命周期调度的系统服务是？",
    opts: ["PMS", "WMS", "AMS", "SurfaceFlinger"],
    ans: 2,
    why: "ActivityManagerService（AMS）管理四大组件的生命周期、进程优先级与 OOM 回收。",
  },
];

/* ============ glossary ============ */

export type GlossaryTerm = { term: string; en: string; cat: string; def: string };

export const GLOSSARY: GlossaryTerm[] = [
  { term: "init.rc", en: "init config", cat: "启动", def: "init 进程的配置语言：用 on 触发器、service 声明与 import 组织整个用户态的启动剧本。" },
  { term: "Zygote", en: "受精卵", cat: "启动", def: "预加载 Android 类与资源后，通过 fork 孵化 system_server 与所有应用进程，让应用冷启动免去重复加载。" },
  { term: "Binder", en: "binder ipc", cat: "通信", def: "Android 的跨进程通信机制：客户端拿到 Proxy，经一次 ioctl 由内核驱动把调用送达服务端。" },
  { term: "HAL", en: "Hardware Abstraction Layer", cat: "通信", def: "硬件抽象层：把厂商驱动封装成稳定接口，Treble 之后以独立进程 + HIDL/AIDL 与框架通信。" },
  { term: "system_server", en: "system server", cat: "框架", def: "由 Zygote fork 的核心进程，运行 AMS / WMS / PMS 等 100+ 个系统服务。" },
  { term: "AMS", en: "ActivityManagerService", cat: "框架", def: "四大组件的总调度：Activity 生命周期、进程优先级、OOM killer 策略都在这里裁决。" },
  { term: "SurfaceFlinger", en: "surface flinger", cat: "图形", def: "图形合成器：把各应用的 Buffer 按 Z 序合成，经 HWC 或 GPU 送到显示器。" },
  { term: "ART", en: "Android Runtime", cat: "运行时", def: "5.0 起的运行时：安装期 AOT、运行期 JIT、Profile 引导优化，配套并发 GC。" },
  { term: "dex2oat", en: "dex to oat", cat: "运行时", def: "ART 的编译器守护进程：把 dex 预编译成 oat，换取运行时的启动与执行速度。" },
  { term: "Soong", en: "build system", cat: "构建", def: "新一代构建系统：把 Android.bp 翻译成 ninja 构建图，逐步取代遗留 Make。" },
  { term: "Treble", en: "Project Treble", cat: "构建", def: "8.0 引入的架构：框架与 HAL 解耦，系统升级不再需要厂商重新适配驱动。" },
  { term: "SELinux", en: "Security-Enhanced Linux", cat: "构建", def: "强制访问控制：每个进程与文件都有安全上下文，策略不允许的访问直接被内核拒绝。" },
];

/* ============ resources & versions ============ */

export const RESOURCES = [
  {
    name: "Android Code Search",
    host: "cs.android.com",
    url: "https://cs.android.com",
    tag: "读码首选",
    desc: "跨分支全文检索 + 符号跳转，三秒定位任何类与调用链。",
  },
  {
    name: "source.android.com",
    host: "官方文档",
    url: "https://source.android.com/docs",
    tag: "体系文档",
    desc: "架构、启动、Treble、CTS 的权威说明，适合建立全局观。",
  },
  {
    name: "Git 网页仓库",
    host: "android.googlesource.com",
    url: "https://android.googlesource.com",
    tag: "查历史",
    desc: "按仓库浏览原始代码与完整提交历史，回答「为什么这么改」。",
  },
  {
    name: "AOSP 清华镜像",
    host: "mirrors.tuna.tsinghua.edu.cn",
    url: "https://mirrors.tuna.tsinghua.edu.cn/help/AOSP/",
    tag: "国内加速",
    desc: "repo init 时替换 -u 地址，同步速度提升一个数量级。",
  },
  {
    name: "Gerrit 代码评审",
    host: "android-review.googlesource.com",
    url: "https://android-review.googlesource.com",
    tag: "上游贡献",
    desc: "所有 AOSP 提交都在这里评审，看看别人如何修 bug。",
  },
  {
    name: "AIDEGen",
    host: "IDE 工程生成",
    url: "https://source.android.com/docs/setup/develop/ide",
    tag: "深挖工具",
    desc: "从构建产物生成 IDE 工程，把 frameworks 拖进 Android Studio 断点跟读。",
  },
];

export const VERSIONS = [
  ["Android 11", "Red Velvet Cake", "API 30", "2020", "权限一次性授权、会话气泡"],
  ["Android 12", "Snow Cone", "API 31", "2021", "Material You、系统级隐私指示器"],
  ["Android 13", "Tiramisu", "API 33", "2022", "细分媒体权限、主题化图标"],
  ["Android 14", "Upside Down Cake", "API 34", "2023", "前台服务类型、预测性返回手势"],
  ["Android 15", "Vanilla Ice Cream", "API 35", "2024", "边到边默认开启、部分屏幕共享"],
  ["Android 16", "Baklava", "API 36", "2025", "桌面窗口化、Live Updates"],
] as const;
