import { CosmicScene } from "@/components/CosmicScene";
import { PulsarMark } from "@/components/PulsarBrand";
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

function Sidebar() {
  const [location] = useLocation();
  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-white/10 bg-white/[0.03] backdrop-blur-xl lg:flex">
      <Link href="/" className="flex items-center gap-3 px-5 py-5" aria-label="Pulsar 2.0 — Início">
        <PulsarMark />
        <span className="font-orbitron text-lg font-bold tracking-[0.18em] text-white">
          Pulsar <span className="brand-version">2.0</span>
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
      <PulsarMark size={34} />
      <span className="font-orbitron text-base font-bold tracking-[0.18em] text-white">
        Pulsar <span className="brand-version">2.0</span>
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
  const { state } = usePulsa();
  return (
    <div className={`cosmic-app min-h-screen font-sans text-slate-100 ${state.reducedMotion ? "cosmic-reduced" : ""}`}>
      <CosmicScene reducedMotion={Boolean(state.reducedMotion)} />
      <Sidebar />
      <MobileHeader />
      <div className="relative z-10 lg:pl-64">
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
