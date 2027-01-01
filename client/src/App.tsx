import ErrorBoundary from "@/components/ErrorBoundary";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import Agenda from "@/features/Agenda";
import Biblioteca from "@/features/Biblioteca";
import Configuracoes from "@/features/Configuracoes";
import Cursos from "@/features/Cursos";
import Dashboard from "@/features/Dashboard";
import Fluxogramas from "@/features/Fluxogramas";
import Foco from "@/features/Foco";
import Kanban from "@/features/Kanban";
import Memoria from "@/features/Memoria";
import Rotina from "@/features/Rotina";
import Ranking from "@/features/Ranking";
import Contas from "@/features/Contas";
import Compras from "@/features/Compras";
import Vida from "@/features/Vida";
import { PulsaProvider, usePulsa } from "@/lib/store";
import { fmtClock, remainingSeconds } from "@shared/pulsa";
import {
  ArrowRight,
  BookOpen,
  Brain,
  CalendarDays,
  Columns3,
  HeartPulse,
  Clock3,
  Home,
  ShoppingBag,
  Wallet,
  LayoutDashboard,
  Library,
  Pause,
  Play,
  Settings,
  Timer,
  Trophy,
  Workflow,
} from "lucide-react";
import { useEffect, useRef, useState, type ComponentType } from "react";
import { Link, Route, Switch, useLocation } from "wouter";
import { toast } from "sonner";
import { ThemeProvider } from "./contexts/ThemeContext";
import NotFound from "./pages/NotFound";

const NAV_ITEMS: { path: string; label: string; icon: ComponentType<{ className?: string }> }[] = [
  { path: "/", label: "Início", icon: LayoutDashboard },
  { path: "/ranking", label: "Ranking", icon: Trophy },
  { path: "/cursos", label: "Cursos", icon: BookOpen },
  { path: "/kanban", label: "Kanban", icon: Columns3 },
  { path: "/fluxogramas", label: "Fluxogramas", icon: Workflow },
  { path: "/foco", label: "Foco", icon: Timer },
  { path: "/memoria", label: "Memória", icon: Brain },
  { path: "/rotina", label: "Rotina", icon: Clock3 },
  { path: "/vida", label: "Vida", icon: HeartPulse },
  { path: "/contas", label: "Contas", icon: Wallet },
  { path: "/compras", label: "Compras", icon: ShoppingBag },
  { path: "/agenda", label: "Agenda", icon: CalendarDays },
  { path: "/biblioteca", label: "Biblioteca", icon: Library },
  { path: "/configuracoes", label: "Configurações", icon: Settings },
];

function LogoOrbital({ size = 40 }: { size?: number }) {
  return (
    <span
      className="relative flex shrink-0 items-center justify-center rounded-full"
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <span className="absolute inset-0 rounded-full bg-violet-400/25" style={{ animation: "pulsar-pulse-ring 2.6s ease-out infinite" }} />
      <span className="pulsar-wiggle absolute inset-0 rounded-full shadow-[0_0_22px_rgba(139,92,246,0.55)]" />
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" className="relative">
        <defs>
          <linearGradient id="pulsar-dragon-body" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
            <stop stopColor="#a78bfa" />
            <stop offset="0.55" stopColor="#8b5cf6" />
            <stop offset="1" stopColor="#6d28d9" />
          </linearGradient>
          <linearGradient id="pulsar-dragon-wing" x1="0" y1="0" x2="0" y2="64" gradientUnits="userSpaceOnUse">
            <stop stopColor="#67e8f9" />
            <stop offset="1" stopColor="#0e7490" />
          </linearGradient>
        </defs>
        <circle cx="32" cy="32" r="30" fill="#0b0721" stroke="#8b5cf6" strokeWidth="2" />
        <g className="pulsar-flap">
          <path d="M30 30C20 14 9 10 4 12c4 7 6 13 5 20 6-3 13-4 21-2Z" fill="url(#pulsar-dragon-wing)" opacity="0.95" />
          <path d="M34 30c10-16 21-20 26-18-4 7-6 13-5 20-6-3-13-4-21-2Z" fill="url(#pulsar-dragon-wing)" opacity="0.95" />
        </g>
        <path d="M32 12c7 3 11 9 11 17 0 9-5 16-11 21-6-5-11-12-11-21 0-8 4-14 11-17Z" fill="url(#pulsar-dragon-body)" />
        <path d="M32 12c2-4 5-6 9-6-1 4-3 7-6 9Z" fill="#fbbf24" />
        <path d="M32 12c-2-4-5-6-9-6 1 4 3 7 6 9Z" fill="#fbbf24" />
        <path d="M32 16l-3 8h6l-3-8Z" fill="#34d399" />
        <path d="M27 25l-3 6h7l-3-6Z" fill="#34d399" />
        <path d="M37 25l-3 6h7l-3-6Z" fill="#34d399" />
        <circle cx="27.5" cy="31" r="2.4" fill="#fff" />
        <circle cx="36.5" cy="31" r="2.4" fill="#fff" />
        <circle cx="27.5" cy="31" r="1.2" fill="#1e1b4b" />
        <circle cx="36.5" cy="31" r="1.2" fill="#1e1b4b" />
        <path d="M25 39c2 3 4.5 4.5 7 4.5s5-1.5 7-4.5" stroke="#fff" strokeWidth="2" strokeLinecap="round" fill="none" />
        <path d="M29 42l2 4 2-4Z" fill="#f8fafc" />
        <path className="pulsar-flame" d="M32 48c3 2 4 4.5 3 7-1 2-3 3-3 3s-2-1-3-3c-1-2.5 0-5 3-7Z" fill="#fb923c" />
        <path className="pulsar-tail" d="M21 40c-5 3-8 7-8 11 3 0 6-1 9-3" stroke="#8b5cf6" strokeWidth="3" strokeLinecap="round" fill="none" />
      </svg>
    </span>
  );
}

interface Star {
  x: number;
  y: number;
  r: number;
  speed: number;
  phase: number;
  hue: number;
}

function Starfield() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { state } = usePulsa();
  const reducedMotion = state.reducedMotion;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let stars: Star[] = [];
    let raf = 0;
    let running = true;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.min(190, Math.floor((window.innerWidth * window.innerHeight) / 9000));
      stars = Array.from({ length: count }, () => ({
        x: Math.random() * window.innerWidth,
        y: Math.random() * window.innerHeight,
        r: Math.random() * 1.4 + 0.3,
        speed: Math.random() * 0.25 + 0.04,
        phase: Math.random() * Math.PI * 2,
        hue: [190, 265, 315, 0][Math.floor(Math.random() * 4)],
      }));
    };

    const drawStatic = () => {
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      for (const s of stars) {
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fillStyle =
          s.hue === 0 ? "rgba(255,255,255,0.8)" : `hsla(${s.hue}, 90%, 78%, 0.75)`;
        ctx.fill();
      }
    };

    const tick = (t: number) => {
      if (!running) return;
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      for (const s of stars) {
        s.y -= s.speed;
        if (s.y < -2) {
          s.y = window.innerHeight + 2;
          s.x = Math.random() * window.innerWidth;
        }
        const tw = 0.55 + 0.45 * Math.sin(t / 900 + s.phase);
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fillStyle =
          s.hue === 0
            ? `rgba(255,255,255,${0.75 * tw})`
            : `hsla(${s.hue}, 90%, 78%, ${0.7 * tw})`;
        ctx.fill();
      }
      raf = requestAnimationFrame(tick);
    };

    resize();
    if (reducedMotion || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      drawStatic();
    } else {
      raf = requestAnimationFrame(tick);
    }

    window.addEventListener("resize", resize);
    return () => {
      running = false;
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, [reducedMotion]);

  return <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 h-full w-full" />;
}

function NebulaBackground() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-20 overflow-hidden bg-[#080716]">
      <div className="absolute -left-40 -top-40 h-[34rem] w-[34rem] rounded-full bg-violet-500/[0.13] blur-3xl" />
      <div className="absolute right-[-8rem] top-1/3 h-[28rem] w-[28rem] rounded-full bg-emerald-400/[0.07] blur-3xl" />
      <div className="absolute bottom-[-10rem] left-1/3 h-[30rem] w-[30rem] rounded-full bg-indigo-500/[0.10] blur-3xl" />
    </div>
  );
}


function FloatingDecor() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-[5] overflow-hidden">
      {/* planetas flutuantes com anel */}
      <div className="pulsar-float absolute right-[7%] top-[10%] hidden md:block">
        <div className="relative h-16 w-16 rounded-full bg-gradient-to-br from-violet-300/60 via-violet-500/40 to-indigo-700/50 blur-[1px]" />
        <div className="pulsar-spin-slow absolute left-1/2 top-1/2 h-24 w-24 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-dashed border-cyan-200/25" />
      </div>
      <div className="pulsar-float absolute left-[5%] top-[56%] hidden h-9 w-9 rounded-full bg-gradient-to-br from-emerald-200/70 to-teal-500/35 shadow-[0_0_24px_rgba(52,211,153,0.35)] md:block" style={{ animationDelay: "-2.5s" }} />
      <div className="pulsar-float absolute bottom-[14%] right-[16%] hidden h-11 w-11 rounded-full bg-gradient-to-br from-fuchsia-300/50 to-purple-600/35 lg:block" style={{ animationDelay: "-4s" }} />
      <div className="pulsar-float absolute left-[38%] top-[8%] hidden h-6 w-6 rounded-full bg-gradient-to-br from-amber-200/70 to-orange-400/30 lg:block" style={{ animationDelay: "-1.5s" }} />
      {/* estrelas cadentes */}
      <div className="pulsar-shoot absolute right-[6%] top-[6%] h-[3px] w-40 rounded-full bg-gradient-to-l from-white via-cyan-200/70 to-transparent opacity-0" />
      <div className="pulsar-shoot absolute right-[30%] top-[18%] h-[2px] w-28 rounded-full bg-gradient-to-l from-white via-violet-200/70 to-transparent opacity-0" style={{ animationDelay: "-4.5s" }} />
      <div className="pulsar-drift absolute top-[22%] h-1.5 w-1.5 rounded-full bg-emerald-200 shadow-[0_0_12px_4px_rgba(110,231,183,0.8)]" />
      <div className="pulsar-drift absolute top-[64%] h-1 w-1 rounded-full bg-violet-200 shadow-[0_0_10px_3px_rgba(196,181,253,0.8)]" style={{ animationDelay: "-13s", animationDuration: "34s" }} />
      {/* dragãozinho atravessando a tela */}
      <div className="pulsar-fly absolute left-0 top-[16%] hidden md:block">
        <svg className="pulsar-dragon-fly" width="72" height="72" viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <defs>
            <linearGradient id="fly-body" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
              <stop stopColor="#a78bfa" /><stop offset="1" stopColor="#6d28d9" />
            </linearGradient>
            <linearGradient id="fly-wing" x1="0" y1="0" x2="0" y2="64" gradientUnits="userSpaceOnUse">
              <stop stopColor="#67e8f9" /><stop offset="1" stopColor="#0e7490" />
            </linearGradient>
          </defs>
          <path d="M30 30C20 14 9 10 4 12c4 7 6 13 5 20 6-3 13-4 21-2Z" fill="url(#fly-wing)" opacity="0.9" />
          <path d="M34 30c10-16 21-20 26-18-4 7-6 13-5 20-6-3-13-4-21-2Z" fill="url(#fly-wing)" opacity="0.9" />
          <path d="M32 12c7 3 11 9 11 17 0 9-5 16-11 21-6-5-11-12-11-21 0-8 4-14 11-17Z" fill="url(#fly-body)" />
          <circle cx="27.5" cy="31" r="2.4" fill="#fff" /><circle cx="36.5" cy="31" r="2.4" fill="#fff" />
          <circle cx="27.5" cy="31" r="1.2" fill="#1e1b4b" /><circle cx="36.5" cy="31" r="1.2" fill="#1e1b4b" />
          <path d="M25 39c2 3 4.5 4.5 7 4.5s5-1.5 7-4.5" stroke="#fff" strokeWidth="2" strokeLinecap="round" fill="none" />
          <path d="M32 48c3 2 4 4.5 3 7-1 2-3 3-3 3s-2-1-3-3c-1-2.5 0-5 3-7Z" fill="#fb923c" />
        </svg>
      </div>
    </div>
  );
}

function Sidebar() {
  const [location] = useLocation();
  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-white/10 bg-white/[0.03] backdrop-blur-xl lg:flex">
      <Link href="/" className="flex items-center gap-3 px-5 py-5" aria-label="Pulsar — Início">
        <LogoOrbital />
        <span className="font-orbitron text-lg font-bold tracking-[0.18em] text-white">
          Pulsar
        </span>
      </Link>
      <nav aria-label="Navegação principal" className="flex-1 space-y-1 overflow-y-auto px-3 pb-4">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = item.path === "/" ? location === "/" : location.startsWith(item.path);
          return (
            <Link
              key={item.path}
              href={item.path}
              aria-current={active ? "page" : undefined}
              className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                active
                  ? "bg-violet-500/20 text-white shadow-[inset_0_0_0_1px_rgba(167,139,250,0.35)]"
                  : "text-slate-300 hover:bg-white/5 hover:text-white"
              }`}
            >
              <Icon className={`h-5 w-5 ${active ? "text-cyan-300" : "text-slate-400"}`} />
              {item.label}
            </Link>
          );
        })}
      </nav>
      <p className="px-5 pb-5 text-xs leading-relaxed text-slate-500">
        Sua central pessoal de estudos de programação.
      </p>
    </aside>
  );
}

function MobileHeader() {
  return (
    <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-white/10 bg-[#080716]/85 px-4 py-3 backdrop-blur-xl lg:hidden">
      <LogoOrbital size={34} />
      <span className="font-orbitron text-base font-bold tracking-[0.18em] text-white">
        Pulsar
      </span>
    </header>
  );
}

function MobileNav() {
  const [location] = useLocation();
  return (
    <nav
      aria-label="Navegação principal"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-white/10 bg-[#0a0718]/92 backdrop-blur-xl lg:hidden"
    >
      <div className="flex gap-1 overflow-x-auto px-2 py-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = item.path === "/" ? location === "/" : location.startsWith(item.path);
          return (
            <Link
              key={item.path}
              href={item.path}
              aria-current={active ? "page" : undefined}
              className={`flex min-w-[4.25rem] flex-col items-center gap-1 rounded-xl px-2 py-1.5 text-[0.65rem] font-medium ${
                active ? "bg-violet-500/20 text-white" : "text-slate-400"
              }`}
            >
              <Icon className={`h-5 w-5 ${active ? "text-cyan-300" : ""}`} />
              {item.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

function FloatingTimer() {
  const { state, update } = usePulsa();
  const [, setNow] = useState(Date.now());
  const prevRemainingRef = useRef<number | null>(null);
  const timer = state.timer;
  const remaining = remainingSeconds(timer);

  useEffect(() => {
    if (!timer.running) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [timer.running]);

  // Detecta a transição para zero: notifica (se permitido) e avisa com toast.
  useEffect(() => {
    const prev = prevRemainingRef.current;
    if (prev !== null && prev > 0 && remaining === 0 && (timer.running || timer.endAt)) {
      toast.success("Tempo esgotado! Sessão concluída.");
      try {
        if ("Notification" in window && Notification.permission === "granted") {
          new Notification("Pulsar — tempo esgotado", {
            body: "Sua sessão de foco terminou. Que tal uma pausa?",
          });
        }
      } catch {
        // notificação indisponível: o toast já avisou
      }
    }
    prevRemainingRef.current = remaining;
  }, [remaining, timer.running, timer.endAt]);

  const toggle = () => {
    update((s) => {
      if (s.timer.running) {
        s.timer.seconds = remainingSeconds(s.timer);
        s.timer.running = false;
        s.timer.endAt = null;
      } else {
        s.timer.running = true;
        s.timer.endAt = Date.now() + s.timer.seconds * 1000;
      }
    });
  };

  const visible = (timer.running || timer.seconds > 0) && remaining > 0;
  if (!visible) return null;

  const Icon = timer.running ? Pause : Play;
  return (
    <div className="fixed bottom-20 right-3 z-40 flex items-center gap-2 rounded-full border border-violet-400/40 bg-[#120b2a]/95 py-2 pl-4 pr-2 shadow-[0_0_28px_rgba(139,92,246,0.45)] backdrop-blur lg:bottom-6 lg:right-6">
      <span className="font-mono text-base font-bold tabular-nums text-white">{fmtClock(remaining)}</span>
      <button
        type="button"
        onClick={toggle}
        aria-label={timer.running ? "Pausar timer" : "Retomar timer"}
        className="flex h-9 w-9 items-center justify-center rounded-full bg-violet-600 text-white transition hover:bg-violet-500"
      >
        <Icon className="h-4 w-4" />
      </button>
      <Link
        href="/foco"
        aria-label="Ir para o Foco"
        className="flex h-9 w-9 items-center justify-center rounded-full bg-cyan-500/20 text-cyan-200 transition hover:bg-cyan-500/30"
      >
        <ArrowRight className="h-4 w-4" />
      </Link>
    </div>
  );
}

function SaveIndicator() {
  const { saveStatus } = usePulsa();
  const label =
    saveStatus === "salvo" ? "Salvo" : saveStatus === "salvando" ? "Salvando…" : "Sem conexão — salvo no aparelho";
  const dot =
    saveStatus === "salvo"
      ? "bg-emerald-400"
      : saveStatus === "salvando"
        ? "bg-amber-300 animate-pulse"
        : "bg-rose-400";
  return (
    <div className="flex items-center gap-2 text-xs text-slate-400" role="status">
      <span className={`h-2 w-2 rounded-full ${dot}`} aria-hidden="true" />
      {label}
    </div>
  );
}

function Shell() {
  return (
    <div className="min-h-screen font-sans text-slate-100">
      <NebulaBackground />
      <Starfield />
      <FloatingDecor />
      <Sidebar />
      <MobileHeader />
      <div className="lg:pl-64">
        <div className="mx-auto w-full max-w-7xl px-4 pb-28 pt-5 sm:px-6 lg:px-8 lg:pb-16">
          <div className="mb-4 flex items-center justify-between gap-3">
            <span className="hidden items-center gap-2 text-sm text-slate-400 lg:flex">
              <Home className="h-4 w-4 text-violet-300" />
              Central de estudos
            </span>
            <SaveIndicator />
          </div>
          <main>
            <Switch>
              <Route path="/" component={Dashboard} />
              <Route path="/ranking" component={Ranking} />
              <Route path="/cursos" component={Cursos} />
              <Route path="/kanban" component={Kanban} />
              <Route path="/fluxogramas" component={Fluxogramas} />
              <Route path="/foco" component={Foco} />
              <Route path="/memoria" component={Memoria} />
              <Route path="/rotina" component={Rotina} />
              <Route path="/vida" component={Vida} />
              <Route path="/contas" component={Contas} />
              <Route path="/compras" component={Compras} />
              <Route path="/agenda" component={Agenda} />
              <Route path="/biblioteca" component={Biblioteca} />
              <Route path="/configuracoes" component={Configuracoes} />
              <Route path="/404" component={NotFound} />
              <Route component={NotFound} />
            </Switch>
          </main>
        </div>
      </div>
      <MobileNav />
      <FloatingTimer />
    </div>
  );
}

function App() {
  useEffect(() => {
    if ("serviceWorker" in navigator) {
      window.addEventListener("load", () => {
        navigator.serviceWorker.register("/sw.js").catch(() => {
          // PWA opcional: sem SW o app continua funcionando online.
        });
      });
    }
  }, []);

  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="dark">
        <TooltipProvider>
          <PulsaProvider>
            <Toaster richColors position="top-center" />
            <Shell />
          </PulsaProvider>
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
