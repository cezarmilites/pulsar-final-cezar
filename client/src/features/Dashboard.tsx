import { HeroStars, PulsarIllustration } from "@/components/PulsarBrand";
import { useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "wouter";
import { toast } from "sonner";
import {
  Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import {
  CalendarDays, CheckCircle2, Clock3, Droplets, Flame, GraduationCap,
  Layers, ListTodo, Play, Rocket, Satellite, Search, Star, Target,
  Timer, Trophy, Zap,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { usePulsa } from "@/lib/store";
import {
  ACHIEVEMENTS, MOODS, STREAK_MILESTONES, addDays, fmtClock, fmtMinutes, levelFromXp, localDate,
  remainingSeconds, streakCalc, uid,
  type Course, type PulsaState,
} from "@shared/pulsa";

function playPulseSound() {
  try {
    const Ctx = window.AudioContext || (window as any).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const notes = [523.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      const start = ctx.currentTime + i * 0.09;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.18, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.22);
      osc.connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.25);
    });
    window.setTimeout(() => void ctx.close().catch(() => {}), 800);
  } catch {
    // som é opcional: o pulso vale mesmo sem áudio
  }
}

const ACH_ICONS: Record<string, typeof Flame> = {
  satellite: Satellite, flame: Flame, zap: Zap, star: Star, timer: Timer,
  layers: Layers, rocket: Rocket, droplet: Droplets, trophy: Trophy,
};

function courseProgress(c: Course) {
  const lessons = c.modules.flatMap((m) => m.lessons);
  const done = lessons.filter((l) => l.done).length;
  return { total: lessons.length, done, pct: lessons.length ? Math.round((done / lessons.length) * 100) : 0 };
}

function greeting() {
  const h = new Date().getHours();
  if (h >= 5 && h < 12) return "Bom dia";
  if (h >= 12 && h < 18) return "Boa tarde";
  return "Boa noite";
}

export default function Dashboard() {
  const { state, update, addXp } = usePulsa() as any;
  const [, setLocation] = useLocation();
  const s = state as PulsaState;
  const today = localDate();
  const [now, setNow] = useState(Date.now());
  const [query, setQuery] = useState("");

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const level = levelFromXp(s.xp ?? 0);
  const streak = streakCalc(s.checkins ?? []);
  const checkedToday = (s.checkins ?? []).includes(today);

  const studyByDate = useMemo(() => {
    const map: Record<string, number> = {};
    for (const e of s.study ?? []) map[e.date] = (map[e.date] ?? 0) + e.minutes;
    return map;
  }, [s.study]);

  const minutesToday = studyByDate[today] ?? 0;
  const minutesWeek = useMemo(() => {
    let sum = 0;
    for (let i = 0; i < 7; i++) sum += studyByDate[addDays(today, -i)] ?? 0;
    return sum;
  }, [studyByDate, today]);

  const annualHours = (s.study ?? []).reduce((a, e) => a + e.minutes, 0) / 60;
  const annualGoal = s.profile?.annualHoursGoal || 0;
  const annualPct = annualGoal ? Math.min(100, Math.round((annualHours / annualGoal) * 100)) : 0;

  const currentCourse = useMemo(() => {
    const studying = (s.courses ?? []).filter((c) => c.status === "estudando");
    if (!studying.length) return null;
    return studying
      .map((c) => ({ course: c, prog: courseProgress(c) }))
      .sort((a, b) => b.prog.pct - a.prog.pct)[0];
  }, [s.courses]);

  const nextLive = useMemo(() => {
    const nowDate = new Date();
    const upcoming = (s.events ?? [])
      .filter((e) => e.type === "aula ao vivo")
      .map((e) => ({ e, dt: new Date(`${e.date}T${e.time || "00:00"}:00`) }))
      .filter((x) => x.dt >= nowDate)
      .sort((a, b) => a.dt.getTime() - b.dt.getTime());
    return upcoming[0] ?? null;
  }, [s.events]);

  const nextLiveLabel = useMemo(() => {
    if (!nextLive) return "";
    const { e, dt } = nextLive;
    const time = e.time || "00:00";
    if (e.date === today) return `hoje às ${time}`;
    if (e.date === addDays(today, 1)) return `amanhã às ${time}`;
    return `${dt.toLocaleDateString("pt-BR", { day: "2-digit", month: "short" })} às ${time}`;
  }, [nextLive, today]);

  const pendingTasks = useMemo(() => {
    return (s.tasks ?? [])
      .filter((t) => t.column !== "Concluído")
      .slice()
      .sort((a, b) => (a.due || "9999").localeCompare(b.due || "9999"))
      .slice(0, 5);
  }, [s.tasks]);

  const topGoals = useMemo(() => {
    return (s.goals ?? [])
      .map((g) => ({ g, pct: g.target ? Math.min(100, Math.round((g.current / g.target) * 100)) : 0 }))
      .sort((a, b) => b.pct - a.pct)
      .slice(0, 3);
  }, [s.goals]);

  const chartData = useMemo(() => {
    return Array.from({ length: 14 }, (_, i) => {
      const date = addDays(today, i - 13);
      const d = new Date(date + "T12:00:00");
      return {
        date,
        label: d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }),
        minutos: studyByDate[date] ?? 0,
      };
    });
  }, [studyByDate, today]);

  const challengeDays = useMemo(() => {
    const set = new Set<string>();
    for (const e of s.study ?? []) if (e.date >= s.challengeStart) set.add(e.date);
    for (const d of s.checkins ?? []) if (d >= s.challengeStart) set.add(d);
    return set.size;
  }, [s.study, s.checkins, s.challengeStart]);

  const unlocked = useMemo(() => {
    const cardsReps = (s.cards ?? []).reduce((a, c) => a + (c.reps ?? 0), 0);
    const waterDays = new Set<string>([
      ...(s.waterHistory ?? []).map((h) => h.date),
      ...Object.entries(s.water ?? {}).filter(([, ml]) => ml > 0).map(([d]) => d),
    ]).size;
    const anyCourse100 = (s.courses ?? []).some((c) => {
      const p = courseProgress(c);
      return p.total > 0 && p.pct === 100;
    });
    const map: Record<string, boolean> = {
      "first-checkin": (s.checkins ?? []).length >= 1,
      streak7: streak >= 7,
      streak30: streak >= 30,
      xp1000: (s.xp ?? 0) >= 1000,
      xp5000: (s.xp ?? 0) >= 5000,
      pomodoro10: false,
      cards50: cardsReps >= 50,
      course1: anyCourse100,
      water7: waterDays >= 7,
      challenge100: challengeDays >= 100,
    };
    return map;
  }, [s, streak, challengeDays]);

  const consistency = useMemo(() => {
    const checkinSet = new Set(s.checkins ?? []);
    const start = addDays(today, -83);
    const cells: { date: string; checkin: boolean; minutes: number }[] = [];
    for (let i = 0; i < 84; i++) {
      const date = addDays(start, i);
      cells.push({ date, checkin: checkinSet.has(date), minutes: studyByDate[date] ?? 0 });
    }
    return cells;
  }, [s.checkins, studyByDate, today]);

  const waterToday = s.water?.[today] ?? 0;
  const waterGoal = s.profile?.waterGoal || 0;
  const waterPct = waterGoal ? Math.min(100, Math.round((waterToday / waterGoal) * 100)) : 0;
  const remaining = remainingSeconds(s.timer ?? { running: false, endAt: null, seconds: 1500 }, now);

  function doCheckin() {
    if (checkedToday) return;
    playPulseSound();
    update((prev: PulsaState) => ({
      ...prev,
      checkins: prev.checkins.includes(today) ? prev.checkins : [...prev.checkins, today],
    }));
    addXp(20);
    const hit = STREAK_MILESTONES.find((m) => streak + 1 === m.days);
    if (hit) toast.success(`Marco de ${hit.days} dias! ${hit.reward}`, { duration: 5000 });
    else toast.success("Pulso registrado! +20 XP");
  }

  function undoCheckin() {
    update((prev: PulsaState) => ({
      ...prev,
      checkins: prev.checkins.filter((d) => d !== today),
      xp: Math.max(0, (prev.xp || 0) - 20),
    }));
    toast.info("Pulso de hoje removido.");
  }

  function setMood(value: string) {
    update((prev: PulsaState) => ({
      ...prev,
      moods: { ...(prev.moods ?? {}), [today]: value },
    }));
    const m = MOODS.find((x) => x.value === value);
    toast.success(`Hoje você está: ${m?.emoji ?? ""} ${m?.label ?? value}`);
  }

  function quickPomodoro() {
    const total = 25 * 60;
    update((prev: PulsaState) => ({
      ...prev,
      timer: { mode: "foco", totalSec: total, seconds: total, endAt: Date.now() + total * 1000, running: true, courseId: prev.timer?.courseId ?? "" },
    }));
    setLocation("/foco");
  }

  function drink250() {
    const ml = 250;
    const ts = Date.now();
    update((prev: PulsaState) => ({
      ...prev,
      water: { ...prev.water, [today]: (prev.water?.[today] ?? 0) + ml },
      waterHistory: [...(prev.waterHistory ?? []), { id: uid(), date: today, ml, ts }],
      lastWaterUndo: ts,
    }));
    addXp(2);
    toast.success("+250 ml registrados. +2 XP");
  }

  const q = query.trim().toLowerCase();
  const searchResults = useMemo(() => {
    if (!q) return null;
    const has = (text: string) => text.toLowerCase().includes(q);
    return {
      cursos: (s.courses ?? []).filter((c) => has(`${c.name} ${c.institution} ${c.language}`)).slice(0, 3),
      tarefas: (s.tasks ?? []).filter((t) => has(`${t.title} ${t.desc}`)).slice(0, 3),
      cards: (s.cards ?? []).filter((c) => has(`${c.front} ${c.back} ${c.deck}`)).slice(0, 3),
      projetos: (s.projects ?? []).filter((p) => has(`${p.name} ${p.desc} ${(p.tech ?? []).join(" ")}`)).slice(0, 3),
      notas: (s.notes ?? []).filter((n) => has(`${n.title} ${n.content}`)).slice(0, 3),
      eventos: (s.events ?? []).filter((e) => has(`${e.title} ${e.notes} ${e.type}`)).slice(0, 3),
    };
  }, [q, s]);

  const hasResults = searchResults && Object.values(searchResults).some((arr) => arr.length > 0);

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 p-4 sm:p-6">
      <header className="cosmic-hero">
        <div className="cosmic-hero-grid" aria-hidden="true" />
        <HeroStars />
        <div className="cosmic-hero-copy">
          <p className="cosmic-eyebrow"><span /> Central de estudos</p>
          <p className="mt-4 text-sm text-violet-200/80">{greeting()},</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-white sm:text-4xl">{s.profile?.name || "Cezar"}</h1>
          <p className="mt-2 max-w-md text-sm leading-relaxed text-slate-300">Seu espaço de estudos, foco e evolução. Continue de onde parou.</p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Link href="/foco" className="cosmic-action"><Play className="size-4" /> Abrir foco</Link>
            <Link href="/cursos" className="cosmic-action cosmic-action-secondary"><GraduationCap className="size-4" /> Meus cursos</Link>
          </div>
        </div>
        <div className="cosmic-hero-art"><PulsarIllustration /></div>
      </header>

      <section className="flex flex-wrap items-center gap-4 rounded-3xl border border-violet-300/20 bg-gradient-to-r from-violet-500/[0.14] via-[#17122e]/80 to-emerald-400/[0.08] p-4 sm:p-5">
        <button
          type="button"
          onClick={doCheckin}
          disabled={checkedToday}
          aria-label={checkedToday ? "Pulso de hoje já registrado" : "Registrar pulso de hoje"}
          className={`relative flex h-24 w-24 shrink-0 flex-col items-center justify-center rounded-full border text-center transition active:scale-95 ${checkedToday ? "cursor-default border-emerald-300/60 bg-emerald-400/15" : "border-violet-300/50 bg-violet-400/15 hover:bg-violet-400/25"}`}
        >
          {!checkedToday && <span aria-hidden="true" className="absolute inset-0 rounded-full border border-violet-200/50" style={{ animation: "pulsar-pulse-ring 2.4s ease-out infinite" }} />}
          <span className="font-display text-2xl font-bold leading-none text-white">{checkedToday ? "✓" : "+1"}</span>
          <span className="mt-1 px-2 text-[9px] font-semibold uppercase leading-tight tracking-wider text-slate-300">{checkedToday ? "Pulso de hoje" : "Toque para entrar"}</span>
        </button>
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-emerald-300">Hábito de hoje · Estudo</p>
          <h2 className="mt-0.5 font-display text-xl font-bold text-white">{checkedToday ? "Pulso registrado. Até amanhã." : "Um pulso. Um dia."}</h2>
          <p className="mt-1 max-w-md text-sm text-slate-400">
            {checkedToday
              ? "Você já registrou seu pulso de hoje (+20 XP). Amanhã é só tocar de novo — sem culpa, sem pressa."
              : "Toque para registrar seu pulso de hoje. Um por dia, no seu ritmo — e ganhe +20 XP."}
          </p>
        </div>
        <div className="ml-auto flex flex-col items-start gap-2 sm:items-end">
          <span className="hidden items-center gap-2 text-sm text-slate-300 sm:flex">
            <CheckCircle2 className={`size-5 ${checkedToday ? "text-emerald-300" : "text-slate-500"}`} />
            <span>{streak} {streak === 1 ? "dia" : "dias"} em órbita</span>
          </span>
          {checkedToday && (
            <Button type="button" size="sm" variant="outline" onClick={undoCheckin} aria-label="Excluir o pulso de hoje" className="border-rose-300/30 text-rose-200 hover:bg-rose-400/10">
              Excluir pulso de hoje
            </Button>
          )}
        </div>
      </section>


      <section className="grid gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle className="text-base">Como você está hoje?</CardTitle>
            <CardDescription>Seu humor de hoje, guardado com o seu pulso.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Como você está hoje">
              {MOODS.map((m) => {
                const active = (s.moods ?? {})[today] === m.value;
                return (
                  <button
                    key={m.value}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setMood(m.value)}
                    className={`flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-medium transition active:scale-95 ${active ? "bg-emerald-400 text-[#07130c]" : "bg-white/[0.06] text-slate-200 hover:bg-white/10"}`}
                  >
                    <span aria-hidden="true">{m.emoji}</span> {m.label}
                  </button>
                );
              })}
            </div>
            {(s.moods ?? {})[today] && (
              <p className="mt-3 text-sm text-slate-400">
                Registrado: {MOODS.find((m) => m.value === (s.moods ?? {})[today])?.emoji}{" "}
                {MOODS.find((m) => m.value === (s.moods ?? {})[today])?.label} — toque outro para mudar.
              </p>
            )}
          </CardContent>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Recompensas da sequência</CardTitle>
            <CardDescription>Marcos de dias seguidos, estilo ranking do Pulsar 1.0.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {STREAK_MILESTONES.map((m) => {
              const got = streak >= m.days;
              return (
                <div key={m.days} className={`flex items-center gap-3 rounded-xl border px-3 py-2 ${got ? "border-emerald-300/40 bg-emerald-400/10" : "border-white/10 bg-white/[0.03]"}`}>
                  <span className="text-lg" aria-hidden="true">{got ? "🏆" : "🔒"}</span>
                  <div className="min-w-0">
                    <p className="font-semibold text-white">{m.label} {got ? "— conquistado!" : ""}</p>
                    <p className="truncate text-xs text-slate-400">{m.reward}</p>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </section>

      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar em cursos, tarefas, flashcards, projetos, notas e agenda…"
          className="pl-9"
          aria-label="Busca global"
        />
        {q && (
          <Card className="absolute inset-x-0 top-full z-30 mt-2 py-3 shadow-lg">
            <CardContent className="space-y-3 px-4 text-sm">
              {!hasResults && <p className="text-muted-foreground">Nada encontrado para “{query}”.</p>}
              {searchResults?.cursos.map((c) => (
                <Link key={c.id} href="/cursos" className="block hover:underline">🎓 Curso: {c.name}</Link>
              ))}
              {searchResults?.tarefas.map((t) => (
                <Link key={t.id} href="/kanban" className="block hover:underline">☑ Tarefa: {t.title}</Link>
              ))}
              {searchResults?.cards.map((c) => (
                <Link key={c.id} href="/foco" className="block hover:underline">🃏 Flashcard: {c.front}</Link>
              ))}
              {searchResults?.projetos.map((p) => (
                <Link key={p.id} href="/biblioteca" className="block hover:underline">🚀 Projeto: {p.name}</Link>
              ))}
              {searchResults?.notas.map((n) => (
                <Link key={n.id} href="/biblioteca" className="block hover:underline">📝 Nota: {n.title}</Link>
              ))}
              {searchResults?.eventos.map((e) => (
                <Link key={e.id} href="/agenda" className="block hover:underline">📅 Evento: {e.title} ({e.date})</Link>
              ))}
            </CardContent>
          </Card>
        )}
      </div>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2"><CardDescription className="flex items-center gap-1"><Zap className="size-4" /> XP total · Nível {level.level}</CardDescription></CardHeader>
          <CardContent className="space-y-2">
            <p className="text-3xl font-bold">{s.xp ?? 0} <span className="text-sm font-normal text-muted-foreground">XP</span></p>
            <Progress value={level.pct} />
            <p className="text-xs text-muted-foreground">{level.into} / {level.span} XP para o nível {level.level + 1} (faltam {level.next - (s.xp ?? 0)})</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardDescription className="flex items-center gap-1"><Flame className="size-4 text-orange-500" /> Sequência</CardDescription></CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">{streak} <span className="text-sm font-normal text-muted-foreground">dias</span></p>
            <p className="text-xs text-muted-foreground">{checkedToday ? "Check-in de hoje registrado ✓" : "Faça o check-in para manter a chama acesa"}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardDescription className="flex items-center gap-1"><Clock3 className="size-4" /> Tempo de estudo</CardDescription></CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">{fmtMinutes(minutesToday)}</p>
            <p className="text-xs text-muted-foreground">hoje · {fmtMinutes(minutesWeek)} nos últimos 7 dias</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardDescription className="flex items-center gap-1"><Target className="size-4" /> Meta anual</CardDescription></CardHeader>
          <CardContent className="space-y-2">
            <p className="text-3xl font-bold">{annualHours.toFixed(1)}h <span className="text-sm font-normal text-muted-foreground">/ {annualGoal}h</span></p>
            <Progress value={annualPct} />
            <p className="text-xs text-muted-foreground">{annualPct}% da meta anual de horas</p>
          </CardContent>
        </Card>
      </section>

      <section className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2 text-base"><GraduationCap className="size-5" /> Curso atual</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            {currentCourse ? (
              <>
                <p className="font-medium">{currentCourse.course.name}</p>
                <p className="text-muted-foreground">{currentCourse.course.institution} · {currentCourse.prog.done}/{currentCourse.prog.total} aulas</p>
                <Progress value={currentCourse.prog.pct} />
                <Link href="/cursos" className="text-primary hover:underline">Continuar estudando →</Link>
              </>
            ) : (
              <p className="text-muted-foreground">Nenhum curso “estudando” no momento. <Link href="/cursos" className="text-primary hover:underline">Ver cursos</Link></p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2 text-base"><CalendarDays className="size-5" /> Próxima aula ao vivo</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            {nextLive ? (
              <>
                <p className="font-medium">{nextLive.e.title}</p>
                <p className="text-muted-foreground">{nextLiveLabel}</p>
                <Link href="/agenda" className="text-primary hover:underline">Abrir agenda →</Link>
              </>
            ) : (
              <p className="text-muted-foreground">Nenhuma aula ao vivo futura na agenda.</p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2 text-base"><Timer className="size-5" /> Pomodoro</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            <p className="font-mono text-3xl font-bold tabular-nums">{fmtClock(remaining)}</p>
            <p className="text-xs text-muted-foreground">{s.timer?.running ? "Timer rodando" : "Timer parado"} · modo {s.timer?.mode ?? "foco"}</p>
            <Button onClick={quickPomodoro} className="gap-2"><Play className="size-4" /> Iniciar rápido 25 min</Button>
          </CardContent>
        </Card>
      </section>

      <section className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2 text-base"><Droplets className="size-5 text-cyan-500" /> Hidratação de hoje</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p className="text-2xl font-bold">{waterToday} ml <span className="text-sm font-normal text-muted-foreground">/ {waterGoal} ml</span></p>
            <Progress value={waterPct} />
            <div className="flex flex-wrap gap-2 pt-1">
              <Button size="sm" onClick={drink250}>+250 ml</Button>
              <Button size="sm" variant="outline" asChild><Link href="/vida">Detalhes</Link></Button>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2 text-base"><ListTodo className="size-5" /> Tarefas pendentes</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            {pendingTasks.length === 0 && <p className="text-muted-foreground">Nada pendente. 🎉</p>}
            {pendingTasks.map((t) => (
              <div key={t.id} className="flex items-center justify-between gap-2">
                <span className="truncate">{t.title}</span>
                <Badge variant="secondary">{t.due ? new Date(t.due + "T12:00:00").toLocaleDateString("pt-BR", { day: "2-digit", month: "short" }) : t.column}</Badge>
              </div>
            ))}
            <Link href="/kanban" className="text-primary hover:underline">Abrir Kanban →</Link>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2 text-base"><Target className="size-5" /> Metas em destaque</CardTitle></CardHeader>
          <CardContent className="space-y-3 text-sm">
            {topGoals.length === 0 && <p className="text-muted-foreground">Nenhuma meta criada ainda.</p>}
            {topGoals.map(({ g, pct }) => (
              <div key={g.id} className="space-y-1">
                <div className="flex justify-between gap-2"><span className="truncate font-medium">{g.title}</span><span className="text-muted-foreground">{pct}%</span></div>
                <Progress value={pct} />
              </div>
            ))}
            <Link href="/vida" className="text-primary hover:underline">Ver metas →</Link>
          </CardContent>
        </Card>
      </section>

      <section className="grid gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader><CardTitle className="text-base">Minutos de estudo — últimos 14 dias</CardTitle></CardHeader>
          <CardContent>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(v: any) => [`${v} min`, "Estudo"]} labelFormatter={(_l, payload: any) => payload?.[0]?.payload?.date ?? ""} />
                  <Bar dataKey="minutos" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Desafio de 100 dias</CardTitle>
            <CardDescription>Desde {s.challengeStart ? new Date(s.challengeStart + "T12:00:00").toLocaleDateString("pt-BR") : "—"}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p className="text-2xl font-bold">{challengeDays} <span className="text-sm font-normal text-muted-foreground">/ 100 dias estudados</span></p>
            <Progress value={Math.min(100, challengeDays)} />
            <p className="text-muted-foreground">Dias com estudo ou check-in contam para o desafio.</p>
          </CardContent>
        </Card>
      </section>

      <section className="grid gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader><CardTitle className="text-base">Consistência — últimas 12 semanas</CardTitle></CardHeader>
          <CardContent>
            <div className="grid grid-flow-col grid-rows-7 gap-1.5" role="img" aria-label="Calendário de consistência das últimas 12 semanas">
              {consistency.map((c) => (
                <div
                  key={c.date}
                  title={`${c.date} — ${c.checkin ? "check-in ✓" : "sem check-in"} · ${c.minutes} min de estudo`}
                  className="aspect-square w-full rounded-[4px]"
                  style={{
                    backgroundColor: c.checkin ? "#8b5cf6" : c.minutes > 0 ? "#c4b5fd" : undefined,
                    opacity: c.checkin ? 1 : c.minutes > 0 ? 0.9 : undefined,
                  }}
                >
                  {!c.checkin && c.minutes === 0 && <div className="size-full rounded-[4px] bg-muted" />}
                </div>
              ))}
            </div>
            <p className="mt-2 text-xs text-muted-foreground">Roxo = check-in · Lilás = estudou sem check-in · Passe o mouse para ver o dia.</p>
          </CardContent>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle className="text-base">Conquistas</CardTitle></CardHeader>
          <CardContent className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3">
            {ACHIEVEMENTS.map((a) => {
              const Icon = ACH_ICONS[a.icon] ?? Star;
              const isUnlocked = !!unlocked[a.id];
              return (
                <div key={a.id} className={`space-y-1 rounded-lg border p-3 text-center ${isUnlocked ? "" : "opacity-40 grayscale"}`} title={a.desc}>
                  <Icon className="mx-auto size-6 text-violet-500" />
                  <p className="font-medium leading-tight">{a.name}</p>
                  <p className="text-[11px] leading-tight text-muted-foreground">{isUnlocked ? "Desbloqueada ✓" : a.desc}</p>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
