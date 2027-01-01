import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  Bell,
  BellRing,
  BookOpen,
  CalendarDays,
  Coffee,
  History,
  Infinity as InfinityIcon,
  Minus,
  PenLine,
  Play,
  Pause,
  Plus,
  RotateCcw,
  Timer,
  Trophy,
} from "lucide-react";
import { usePulsa } from "@/lib/store";
import { addDays, fmtClock, fmtMinutes, localDate, remainingSeconds } from "@shared/pulsa";
import type { PulsaState, TimerState } from "@shared/pulsa";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

type Mode = "foco" | "pausa" | "livre";

const MODE_LABEL: Record<Mode, string> = {
  foco: "Foco",
  pausa: "Pausa",
  livre: "Livre",
};

function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n));
}

function formatDatePt(dateStr: string) {
  const d = new Date(dateStr + "T12:00:00");
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "short", weekday: "short" });
}

export default function Foco() {
  const { state, update, addXp } = usePulsa();
  const timer: TimerState = state.timer;
  const courses = state.courses ?? [];
  const study = state.study ?? [];

  const [now, setNow] = useState(() => Date.now());
  const [editMin, setEditMin] = useState("");
  const [editSec, setEditSec] = useState("");
  const [permState, setPermState] = useState<string>(
    typeof Notification !== "undefined" ? Notification.permission : "unsupported"
  );

  // Modo livre: contador crescente local (não usa o timer regressivo do store)
  const [livreSec, setLivreSec] = useState(0);
  const [livreRunning, setLivreRunning] = useState(false);
  const livreRegisteredRef = useRef(false);

  // Abas principais (como na referência): Cronômetro | Pomodoro | Manual
  type FocoTab = "cronometro" | "pomodoro" | "manual";
  const [tab, setTab] = useState<FocoTab>(timer.mode === "livre" ? "cronometro" : "pomodoro");
  const [studyLabel, setStudyLabel] = useState("");
  const [manualMin, setManualMin] = useState("");

  // Ritmo do Pomodoro (25/5, 50/10 ou ajuste manual), salvo no aparelho
  const [rhythm, setRhythm] = useState<{ focusMin: number; breakMin: number }>(() => {
    try {
      const r = JSON.parse(localStorage.getItem("pulsa2-rhythm") || "null");
      if (r && Number(r.focusMin) > 0 && Number(r.breakMin) > 0) return { focusMin: Number(r.focusMin), breakMin: Number(r.breakMin) };
    } catch { /* usa o padrão */ }
    return { focusMin: 25, breakMin: 5 };
  });
  const rhythmRef = useRef(rhythm);
  rhythmRef.current = rhythm;
  const [customFocus, setCustomFocus] = useState(String(rhythm.focusMin));
  const [customBreak, setCustomBreak] = useState(String(rhythm.breakMin));
  const [showAdjust, setShowAdjust] = useState(false);

  // Guarda de conclusão: registra apenas 1x por ciclo (endAt/totalSec/mode)
  const handledRef = useRef<string>("");
  const prevRemainingRef = useRef<number>(remainingSeconds(timer));

  // Tick local 250ms para relógio e anel suaves
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, []);

  // Tick do modo livre
  useEffect(() => {
    if (!livreRunning) return;
    const id = window.setInterval(() => setLivreSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [livreRunning]);

  const remaining = timer.mode === "livre" ? livreSec : remainingSeconds(timer, now);
  const totalForRing = timer.mode === "livre" ? Math.max(3600, livreSec) : Math.max(1, timer.totalSec);
  const progress = timer.mode === "livre" ? 0 : clamp(1 - remaining / totalForRing, 0, 1);

  // Sincroniza inputs de edição quando o timer está parado e muda externamente
  useEffect(() => {
    if (!timer.running && timer.mode !== "livre") {
      const base = remainingSeconds(timer);
      setEditMin(String(Math.floor(base / 60)));
      setEditSec(String(base % 60));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timer.mode, timer.totalSec, timer.running]);

  const notifyFinish = (title: string, body: string) => {
    try {
      if (typeof Notification !== "undefined" && Notification.permission === "granted") {
        new Notification(title, { body });
      }
    } catch {
      /* notificação opcional */
    }
  };

  const registerStudy = (minutes: number, courseId: string) => {
    if (!Number.isFinite(minutes) || minutes <= 0) return;
    const rounded = Math.round(minutes * 100) / 100;
    update((s: PulsaState) => ({
      ...s,
      study: [...(s.study ?? []), { date: localDate(), minutes: rounded, courseId: courseId || "" }],
    }));
  };

  // Detecta término: remaining anterior > 0 e atual 0 enquanto running
  useEffect(() => {
    const prev = prevRemainingRef.current;
    const curr = remainingSeconds(timer, now);
    if (timer.mode !== "livre" && timer.running && prev > 0 && curr === 0) {
      const key = `${timer.mode}|${timer.totalSec}|${timer.endAt ?? ""}`;
      if (handledRef.current !== key) {
        handledRef.current = key;
        const finishedMode = timer.mode;
        const finishedTotal = timer.totalSec;
        const finishedCourse = timer.courseId || "";

        if (finishedMode === "foco") {
          const minutes = Math.round((finishedTotal / 60) * 100) / 100;
          // Um único update: registra o estudo e já troca para a pausa (sem perder dados entre updates)
          update((s: PulsaState) => ({
            ...s,
            study: minutes > 0 ? [...(s.study ?? []), { date: localDate(), minutes, courseId: finishedCourse }] : (s.study ?? []),
            timer: {
              mode: "pausa",
              totalSec: rhythmRef.current.breakMin * 60,
              seconds: rhythmRef.current.breakMin * 60,
              endAt: null,
              running: false,
              courseId: finishedCourse,
            },
          }));
          addXp(20);
          toast.success("Sessão de foco concluída! +20 XP", {
            description: `${fmtMinutes(finishedTotal / 60)} de estudo registrados. Hora de uma pausa.`,
          });
          notifyFinish("Pulsa — Foco concluído", `${fmtMinutes(finishedTotal / 60)} de estudo. Que tal uma pausa?`);
        } else {
          toast.success("Pausa concluída! Hora de voltar ao foco.");
          notifyFinish("Pulsa — Pausa concluída", "Hora de voltar ao foco.");
          update((s: PulsaState) => ({
            ...s,
            timer: {
              mode: "foco",
              totalSec: rhythmRef.current.focusMin * 60,
              seconds: rhythmRef.current.focusMin * 60,
              endAt: null,
              running: false,
              courseId: finishedCourse,
            },
          }));
        }
      }
    }
    prevRemainingRef.current = curr;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [now, timer.mode, timer.running, timer.endAt, timer.totalSec]);

  const setTimer = (patch: Partial<typeof timer>) => {
    update((s: PulsaState) => ({ ...s, timer: { ...s.timer, ...patch } }));
  };

  const handleStartPause = () => {
    if (timer.mode === "livre") {
      if (livreRunning) {
        // Parar registra os minutos
        setLivreRunning(false);
        const minutes = livreSec / 60;
        if (minutes >= 1 && !livreRegisteredRef.current) {
          livreRegisteredRef.current = true;
          registerStudy(minutes, timer.courseId || "");
          addXp(20);
          toast.success("Sessão livre registrada!", {
            description: `${fmtMinutes(minutes)} de estudo • +20 XP`,
          });
          notifyFinish("Pulsa — Sessão livre registrada", `${fmtMinutes(minutes)} de estudo registrados.`);
        } else if (minutes >= 1) {
          toast.success("Cronômetro livre parado.", { description: `${fmtClock(livreSec)} registrados.` });
        } else {
          toast.info("Sessão livre parada.", { description: "Estude por pelo menos 1 minuto para registrar." });
        }
      } else {
        livreRegisteredRef.current = false;
        setLivreRunning(true);
        toast.success("Cronômetro livre iniciado.");
      }
      return;
    }

    if (timer.running) {
      const frozen = remainingSeconds(timer, Date.now());
      setTimer({ running: false, seconds: frozen, endAt: null });
      prevRemainingRef.current = frozen;
      toast.info("Timer pausado.");
    } else {
      const secs = Math.max(0, Math.floor(timer.seconds || timer.totalSec || 0));
      if (secs <= 0) {
        toast.error("Defina um tempo maior que zero para iniciar.");
        return;
      }
      handledRef.current = "";
      const endAt = Date.now() + secs * 1000;
      setTimer({ running: true, seconds: secs, endAt });
      prevRemainingRef.current = secs;
      toast.success(timer.mode === "foco" ? "Foco iniciado. Bons estudos!" : "Pausa iniciada.");
    }
  };

  const handleReset = () => {
    if (timer.mode === "livre") {
      setLivreSec(0);
      setLivreRunning(false);
      livreRegisteredRef.current = false;
      toast.info("Cronômetro livre reiniciado.");
      return;
    }
    handledRef.current = "";
    setTimer({ running: false, seconds: timer.totalSec, endAt: null });
    prevRemainingRef.current = timer.totalSec;
    toast.info("Timer reiniciado.");
  };

  const adjust = (deltaSec: number) => {
    if (timer.mode === "livre") {
      toast.info("Ajuste de tempo não se aplica ao modo livre.");
      return;
    }
    const currentRemaining = remainingSeconds(timer, Date.now());
    const nextRemaining = clamp(currentRemaining + deltaSec, 0, 12 * 3600);
    const nextTotal = clamp(timer.totalSec + deltaSec, nextRemaining, 12 * 3600);
    // Se zerar/remover tudo, mantém total coerente
    const total = deltaSec < 0 && nextRemaining === 0 ? Math.max(0, timer.totalSec + deltaSec) : nextTotal;
    if (timer.running) {
      setTimer({
        seconds: nextRemaining,
        totalSec: Math.max(total, nextRemaining),
        endAt: Date.now() + nextRemaining * 1000,
      });
      prevRemainingRef.current = nextRemaining;
    } else {
      setTimer({ seconds: nextRemaining, totalSec: Math.max(total, nextRemaining), endAt: null });
    }
  };

  const applyEdit = () => {
    if (timer.mode === "livre") return;
    const m = clamp(Math.floor(Number(editMin) || 0), 0, 720);
    const s = clamp(Math.floor(Number(editSec) || 0), 0, 59);
    const total = m * 60 + s;
    if (total <= 0) {
      toast.error("Informe pelo menos 1 segundo.");
      return;
    }
    handledRef.current = "";
    setTimer({ running: false, seconds: total, totalSec: total, endAt: null });
    prevRemainingRef.current = total;
    toast.success(`Tempo definido: ${fmtClock(total)}`);
  };

  const applyPreset = (focusMin: number, breakMin: number) => {
    setTab("pomodoro");
    setRhythm({ focusMin, breakMin });
    try { localStorage.setItem("pulsa2-rhythm", JSON.stringify({ focusMin, breakMin })); } catch { /* opcional */ }
    if (timer.mode === "livre") setLivreRunning(false);
    handledRef.current = "";
    setTimer({
      mode: "foco",
      totalSec: focusMin * 60,
      seconds: focusMin * 60,
      endAt: null,
      running: false,
    });
    prevRemainingRef.current = focusMin * 60;
    toast.success(`Preset ${focusMin}/${breakMin} aplicado: ${focusMin} min de foco + ${breakMin} min de pausa.`);
  };

  const switchMode = (mode: Mode) => {
    if (mode === "livre") {
      setTimer({ mode: "livre", running: false, endAt: null });
      toast.info("Modo livre: cronômetro crescente. Inicie e pare para registrar o estudo.");
      return;
    }
    setLivreRunning(false);
    const total = mode === "foco" ? 1500 : 300;
    handledRef.current = "";
    setTimer({ mode, totalSec: total, seconds: total, endAt: null, running: false });
    prevRemainingRef.current = total;
  };

  const switchTab = (next: FocoTab) => {
    setTab(next);
    if (next === "cronometro") switchMode("livre");
    else if (next === "pomodoro" && timer.mode === "livre") switchMode("foco");
    else if (next === "manual") setLivreRunning(false);
  };

  const registerManual = () => {
    const minutes = Number(manualMin.replace(",", "."));
    if (!Number.isFinite(minutes) || minutes < 1) {
      toast.error("Informe pelo menos 1 minuto de estudo.");
      return;
    }
    registerStudy(minutes, timer.courseId || "");
    addXp(20);
    toast.success(`Estudo manual registrado: ${fmtMinutes(minutes)}. +20 XP`);
    setManualMin("");
  };

  const handleCourse = (courseId: string) => {
    setTimer({ courseId: courseId === "__none__" ? "" : courseId });
  };

  const requestNotifications = async () => {
    if (typeof Notification === "undefined") {
      toast.error("Notificações não são suportadas neste navegador.");
      return;
    }
    try {
      const result = await Notification.requestPermission();
      setPermState(result);
      if (result === "granted") toast.success("Notificações ativadas! Avisaremos ao terminar.");
      else if (result === "denied") toast.error("Notificações bloqueadas pelo navegador.");
      else toast.info("Permissão de notificações não concedida.");
    } catch {
      toast.error("Não foi possível pedir permissão de notificações.");
    }
  };

  const today = localDate();
  const weekStart = addDays(today, -6);
  const totals = useMemo(() => {
    let todayMin = 0;
    let weekMin = 0;
    for (const r of study) {
      if (r.date === today) todayMin += r.minutes || 0;
      if (r.date >= weekStart && r.date <= today) weekMin += r.minutes || 0;
    }
    return { todayMin, weekMin };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [study, today, weekStart]);

  const recentStudy = useMemo(() => {
    return [...study].slice(-30).reverse();
  }, [study]);

  const courseName = (id: string) => {
    if (!id) return "Sem curso";
    return courses.find((c) => c.id === id)?.name ?? "Curso removido";
  };

  // Agrupamento por data para o histórico
  const grouped = useMemo(() => {
    const map = new Map<string, typeof recentStudy>();
    for (const r of recentStudy) {
      const arr = map.get(r.date) ?? [];
      arr.push(r);
      map.set(r.date, arr);
    }
    return [...map.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1));
  }, [recentStudy]);

  const radius = 104;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - progress);
  const isRunning = timer.mode === "livre" ? livreRunning : timer.running;
  const displayTime = timer.mode === "livre" ? fmtClock(livreSec) : fmtClock(remaining);

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 p-4 sm:p-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight sm:text-3xl">
            <Timer className="size-7 text-violet-500" aria-hidden />
            Foco
          </h1>
          <p className="mt-1 max-w-xl text-sm text-muted-foreground">
            Três jeitos de estudar: Cronômetro (tempo livre), Pomodoro (ritmo com pausas) e Manual
            (registrar minutos direto) — com histórico e vínculo ao curso.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" onClick={requestNotifications}>
            {permState === "granted" ? <BellRing aria-hidden /> : <Bell aria-hidden />}
            {permState === "granted" ? "Notificações ativadas" : "Ativar notificações"}
          </Button>
          <Badge variant="secondary" className="h-8 px-3 text-sm">
            <Trophy aria-hidden /> Hoje: {fmtMinutes(totals.todayMin)}
          </Badge>
          <Badge variant="outline" className="h-8 px-3 text-sm">
            Semana: {fmtMinutes(totals.weekMin)}
          </Badge>
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <CardTitle>Relógio</CardTitle>
                <CardDescription>
                  {tab === "manual"
                    ? "Sem timer: conte quantos minutos você estudou e registre direto no histórico."
                    : tab === "cronometro"
                      ? "Cronômetro crescente: inicie, estude e pare para registrar os minutos."
                      : "Ao terminar o foco, registramos o estudo e preparamos a pausa automaticamente."}
                </CardDescription>
              </div>
              <div className="flex gap-1 rounded-full border border-white/10 bg-white/[0.04] p-1" role="tablist" aria-label="Modo de estudo">
                {([
                  { id: "cronometro" as FocoTab, label: "Cronômetro", icon: InfinityIcon },
                  { id: "pomodoro" as FocoTab, label: "Pomodoro", icon: Timer },
                  { id: "manual" as FocoTab, label: "Manual", icon: PenLine },
                ]).map((tb) => {
                  const TIcon = tb.icon;
                  const active = tab === tb.id;
                  return (
                    <Button
                      key={tb.id}
                      type="button"
                      size="sm"
                      role="tab"
                      aria-selected={active}
                      variant={active ? "default" : "ghost"}
                      onClick={() => switchTab(tb.id)}
                      className={`rounded-full ${active ? "bg-emerald-400 font-semibold text-[#07130c] hover:bg-emerald-300" : ""}`}
                    >
                      <TIcon aria-hidden /> {tb.label}
                    </Button>
                  );
                })}
              </div>
            </div>
          </CardHeader>

          <CardContent className="space-y-6">
            {tab === "manual" && (
              <div className="mx-auto max-w-md space-y-4 rounded-2xl border border-emerald-300/25 bg-emerald-400/[0.06] p-5 text-center">
                <PenLine className="mx-auto size-8 text-emerald-300" aria-hidden />
                <p className="font-semibold text-white">Quanto tempo você estudou?</p>
                <div className="flex items-center justify-center gap-2">
                  <Input
                    type="number"
                    min={1}
                    inputMode="numeric"
                    placeholder="Minutos"
                    aria-label="Minutos estudados manualmente"
                    value={manualMin}
                    onChange={(e) => setManualMin(e.target.value)}
                    className="w-36 text-center font-mono text-lg"
                  />
                  <span className="text-sm text-slate-400">min</span>
                </div>
                <div className="flex flex-wrap justify-center gap-1.5">
                  {[15, 25, 30, 50, 60, 90].map((m) => (
                    <button key={m} type="button" onClick={() => setManualMin(String(m))}
                      className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${manualMin === String(m) ? "bg-emerald-400 text-[#07130c]" : "bg-white/[0.06] text-slate-300 hover:bg-white/10"}`}>
                      {m} min
                    </button>
                  ))}
                </div>
                <Button type="button" onClick={registerManual} className="bg-emerald-400 font-semibold text-[#07130c] hover:bg-emerald-300">
                  Registrar estudo manual (+20 XP)
                </Button>
                <p className="text-xs text-slate-500">Vai para o histórico do curso selecionado ao lado.</p>
              </div>
            )}

            {tab !== "manual" && (
              <div className="mx-auto max-w-md space-y-1.5">
                <Label htmlFor="foco-label">O que você está estudando?</Label>
                <Input id="foco-label" placeholder="Ex.: React — useEffect, aula 3..." value={studyLabel} onChange={(e) => setStudyLabel(e.target.value)} />
              </div>
            )}

            <div className={`flex-col items-center ${tab === "manual" ? "hidden" : "flex"}`}>
              <div className="relative" role="timer" aria-label={`${MODE_LABEL[timer.mode]}: ${displayTime}`}>
                <svg width="260" height="260" viewBox="0 0 260 260" className="size-60 sm:size-64" aria-hidden>
                  <circle cx="130" cy="130" r={radius} fill="none" strokeWidth="10" className="stroke-muted" />
                  <circle
                    cx="130"
                    cy="130"
                    r={radius}
                    fill="none"
                    strokeWidth="10"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={timer.mode === "livre" ? circumference : dashOffset}
                    transform="rotate(-90 130 130)"
                    className={timer.mode === "pausa" ? "stroke-cyan-500 transition-all duration-300" : "stroke-violet-500 transition-all duration-300"}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="font-mono text-5xl font-bold tabular-nums tracking-tight sm:text-6xl">
                    {displayTime}
                  </span>
                  <span className="mt-2 text-sm font-medium text-muted-foreground">
                    {MODE_LABEL[timer.mode]} {isRunning ? "• em andamento" : "• parado"}
                  </span>
                  {studyLabel.trim() && (
                    <span className="mt-1 max-w-[12rem] truncate text-xs text-cyan-300">{studyLabel.trim()}</span>
                  )}
                  {timer.mode !== "livre" && tab !== "manual" && (
                    <span className="mt-1 text-xs text-muted-foreground">
                      de {fmtClock(timer.totalSec)} • {Math.round(progress * 100)}%
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className={`flex-wrap items-center justify-center gap-2 ${tab === "manual" ? "hidden" : "flex"}`}>
              <Button type="button" size="lg" onClick={handleStartPause} className="min-w-36">
                {isRunning ? <Pause aria-hidden /> : <Play aria-hidden />}
                {isRunning ? "Pausar / Parar" : timer.mode === "livre" ? "Iniciar" : remaining < timer.totalSec && timer.seconds > 0 ? "Retomar" : "Iniciar"}
              </Button>
              <Button type="button" size="lg" variant="outline" onClick={handleReset}>
                <RotateCcw aria-hidden /> Reiniciar
              </Button>
            </div>

            {timer.mode !== "livre" && tab !== "manual" && (
              <>
                <div className="flex flex-wrap items-center justify-center gap-2" aria-label="Ajustar tempo">
                  <Button type="button" variant="outline" size="sm" onClick={() => adjust(-300)}>
                    <Minus aria-hidden />5 min
                  </Button>
                  <Button type="button" variant="outline" size="sm" onClick={() => adjust(-60)}>
                    <Minus aria-hidden />1 min
                  </Button>
                  <Button type="button" variant="outline" size="sm" onClick={() => adjust(60)}>
                    <Plus aria-hidden />1 min
                  </Button>
                  <Button type="button" variant="outline" size="sm" onClick={() => adjust(300)}>
                    <Plus aria-hidden />5 min
                  </Button>
                </div>

                <div className="mx-auto grid max-w-md grid-cols-[1fr_auto_auto_1fr] items-end gap-2">
                  <div className="space-y-1">
                    <Label htmlFor="foco-min">Minutos</Label>
                    <Input
                      id="foco-min"
                      type="number"
                      min={0}
                      max={720}
                      inputMode="numeric"
                      value={editMin}
                      onChange={(e) => setEditMin(e.target.value)}
                      disabled={timer.running}
                    />
                  </div>
                  <span className="pb-2 text-lg font-bold">:</span>
                  <div className="space-y-1">
                    <Label htmlFor="foco-sec">Segundos</Label>
                    <Input
                      id="foco-sec"
                      type="number"
                      min={0}
                      max={59}
                      inputMode="numeric"
                      value={editSec}
                      onChange={(e) => setEditSec(e.target.value)}
                      disabled={timer.running}
                    />
                  </div>
                  <Button type="button" onClick={applyEdit} disabled={timer.running} className="mb-0.5">
                    Aplicar
                  </Button>
                  <p className="col-span-4 text-center text-xs text-muted-foreground">
                    Editar só funciona com o timer parado. Aplicar define o tempo total.
                  </p>
                </div>
              </>
            )}

            {timer.mode === "livre" && tab !== "manual" && (
              <p className="mx-auto max-w-md rounded-lg border bg-muted/40 p-3 text-center text-sm text-muted-foreground">
                <strong className="text-foreground">Modo livre:</strong> o tempo cresce a partir de 00:00:00.
                Ao parar, os minutos são registrados no histórico do curso selecionado (+20 XP), uma única vez
                por sessão. Reiniciar zera sem registrar.
              </p>
            )}

            {tab === "pomodoro" && (
              <div className="mx-auto max-w-md space-y-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                <p className="text-center text-sm font-semibold text-white">Ritmo do Pomodoro</p>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <Button type="button" variant="secondary" onClick={() => applyPreset(25, 5)}
                    className={rhythm.focusMin === 25 && rhythm.breakMin === 5 ? "ring-2 ring-emerald-300" : ""}>
                    25 / 5
                  </Button>
                  <Button type="button" variant="secondary" onClick={() => applyPreset(50, 10)}
                    className={rhythm.focusMin === 50 && rhythm.breakMin === 10 ? "ring-2 ring-emerald-300" : ""}>
                    50 / 10
                  </Button>
                  <Button type="button" variant={showAdjust ? "default" : "outline"} onClick={() => setShowAdjust((v) => !v)}>
                    Ajustar
                  </Button>
                </div>
                {showAdjust && (
                  <div className="flex items-end justify-center gap-2">
                    <div className="space-y-1">
                      <Label htmlFor="foco-custom-focus">Foco (min)</Label>
                      <Input id="foco-custom-focus" type="number" min={1} max={240} value={customFocus} onChange={(e) => setCustomFocus(e.target.value)} className="w-24" />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="foco-custom-break">Pausa (min)</Label>
                      <Input id="foco-custom-break" type="number" min={1} max={60} value={customBreak} onChange={(e) => setCustomBreak(e.target.value)} className="w-24" />
                    </div>
                    <Button type="button" onClick={() => {
                      const fm = clamp(Math.floor(Number(customFocus) || 0), 1, 240);
                      const bm = clamp(Math.floor(Number(customBreak) || 0), 1, 60);
                      applyPreset(fm, bm);
                      toast.success(`Ritmo ajustado: ${fm}/${bm}.`);
                    }}>Aplicar ritmo</Button>
                  </div>
                )}
                <div>
                  <div className="flex gap-1.5" aria-hidden="true">
                    {[0, 1, 2, 3].map((i) => (
                      <span key={i} className={`h-2.5 flex-1 rounded-full ${i < Math.min(4, study.filter((r) => r.date === today).length) ? "bg-emerald-400" : "bg-white/10"}`} />
                    ))}
                  </div>
                  <p className="mt-2 text-center text-xs text-slate-400">
                    4 blocos de {rhythm.focusMin} minutos com intervalos de {rhythm.breakMin} — ciclo de aproximadamente{" "}
                    {fmtMinutes(4 * rhythm.focusMin + 3 * rhythm.breakMin)}. Hoje: {Math.min(4, study.filter((r) => r.date === today).length)} de 4 blocos.
                  </p>
                </div>
                <p className="text-center text-xs text-slate-500">
                  Ciclo: foco termina → pausa parada • pausa termina → foco de {rhythm.focusMin} min parado
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BookOpen className="size-5" aria-hidden /> Curso vinculado
              </CardTitle>
              <CardDescription>O estudo concluído é registrado neste curso.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <Select value={timer.courseId || "__none__"} onValueChange={handleCourse}>
                <SelectTrigger className="w-full" aria-label="Curso vinculado">
                  <SelectValue placeholder="Sem curso" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">Sem curso</SelectItem>
                  {courses.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {courses.length === 0 && (
                <p className="text-sm text-muted-foreground">Nenhum curso cadastrado ainda. Você pode estudar sem vínculo.</p>
              )}
              <div className="grid grid-cols-2 gap-3 pt-1 text-center">
                <div className="rounded-lg border p-3">
                  <p className="text-xs text-muted-foreground">Hoje</p>
                  <p className="font-mono text-xl font-bold">{fmtMinutes(totals.todayMin)}</p>
                </div>
                <div className="rounded-lg border p-3">
                  <p className="text-xs text-muted-foreground">Últimos 7 dias</p>
                  <p className="font-mono text-xl font-bold">{fmtMinutes(totals.weekMin)}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <History className="size-5" aria-hidden /> Histórico de estudo
              </CardTitle>
              <CardDescription>Últimos registros, agrupados por dia.</CardDescription>
            </CardHeader>
            <CardContent>
              {grouped.length === 0 ? (
                <div className="rounded-lg border border-dashed p-6 text-center">
                  <CalendarDays className="mx-auto mb-2 size-8 text-muted-foreground" aria-hidden />
                  <p className="text-sm font-medium">Nenhuma sessão registrada ainda.</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Conclua um foco ou pare o modo livre para ver o histórico aqui.
                  </p>
                </div>
              ) : (
                <div className="max-h-[420px] space-y-4 overflow-y-auto pr-1">
                  {grouped.map(([date, items]) => {
                    const dayTotal = items.reduce((a, r) => a + (r.minutes || 0), 0);
                    return (
                      <div key={date}>
                        <div className="mb-1 flex items-center justify-between">
                          <p className="text-sm font-semibold capitalize">{formatDatePt(date)}</p>
                          <Badge variant="secondary">{fmtMinutes(dayTotal)}</Badge>
                        </div>
                        <ul className="space-y-1">
                          {items.map((r, i) => (
                            <li
                              key={`${r.date}-${r.courseId}-${i}-${r.minutes}`}
                              className="flex items-center justify-between rounded-md border px-3 py-2 text-sm"
                            >
                              <span className="truncate">{courseName(r.courseId)}</span>
                              <span className="ml-2 shrink-0 font-mono font-medium">{fmtMinutes(r.minutes)}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <p className="text-center text-xs text-muted-foreground">
        Sessões concluídas valem +20 XP e são registradas uma única vez por ciclo.
      </p>
    </div>
  );
}
