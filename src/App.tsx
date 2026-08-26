import { useEffect } from "react";
import { useHashRoute } from "./lib";
import { Ambient, Footer, Nav, ScrollProgress } from "./components/Chrome";
import { Hero } from "./components/Hero";
import { Path } from "./components/Path";
import { Modules } from "./components/Modules";
import { BootEnv } from "./components/BootEnv";
import { Specials } from "./components/Specials";
import { ProgressQuiz } from "./components/ProgressQuiz";
import { GlossaryResources } from "./components/GlossaryResources";
import { RepoPage } from "./components/RepoPage";
import { FlaggingPage } from "./components/FlaggingPage";
import { ArchitecturePage } from "./components/ArchitecturePage";

export default function App() {
  const route = useHashRoute();

  /* 路由切换时回顶；从专题页带锚点回首页时滚动到位 */
  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: "auto" });
    if (route === "home") {
      const h = window.location.hash;
      if (h && !h.startsWith("#/")) {
        const id = h.slice(1);
        const t = window.setTimeout(() => {
          document.getElementById(id)?.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
        }, 90);
        return () => window.clearTimeout(t);
      }
    }
  }, [route]);

  if (route === "repo") {
    return (
      <>
        <ScrollProgress />
        <RepoPage />
        <Footer />
      </>
    );
  }

  if (route === "flagging") {
    return (
      <>
        <ScrollProgress />
        <FlaggingPage />
        <Footer />
      </>
    );
  }

  if (route === "architecture") {
    return (
      <>
        <ScrollProgress />
        <ArchitecturePage />
        <Footer />
      </>
    );
  }

  return (
    <div className="relative min-h-screen bg-abyss text-ink font-body">
      <Ambient />
      <ScrollProgress />
      <Nav />
      <main className="relative">
        <Hero />
        <Path />
        <Modules />
        <BootEnv />
        <Specials />
        <ProgressQuiz />
        <GlossaryResources />
      </main>
      <Footer />
    </div>
  );
}
