import { Ambient, Footer, Nav, ScrollProgress } from "./components/Chrome";
import { Hero } from "./components/Hero";
import { Path } from "./components/Path";
import { Modules } from "./components/Modules";
import { BootEnv } from "./components/BootEnv";
import { ProgressQuiz } from "./components/ProgressQuiz";
import { GlossaryResources } from "./components/GlossaryResources";

export default function App() {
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
        <ProgressQuiz />
        <GlossaryResources />
      </main>
      <Footer />
    </div>
  );
}
