// Pulsar — lógica pura de domínio (testável, sem React/DOM)
export const uid = () =>
  globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2) + Date.now().toString(36);

export function localDate(value: Date = new Date()): string {
  return [value.getFullYear(), String(value.getMonth() + 1).padStart(2, "0"), String(value.getDate()).padStart(2, "0")].join("-");
}
export function addDays(dateStr: string, days: number): string {
  const d = new Date(dateStr + "T12:00:00"); d.setDate(d.getDate() + days); return localDate(d);
}
export function streakCalc(dates: string[], today = new Date()): number {
  const set = new Set(dates); const d = new Date(today); let n = 0;
  if (!set.has(localDate(d))) d.setDate(d.getDate() - 1);
  while (set.has(localDate(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
/** Nível a partir do XP: cada nível exige 100 * nível XP no total acumulado (curva triangular). */
export function levelFromXp(xp: number) {
  const total = Math.max(0, Math.floor(xp));
  let level = 1, floor = 0, next = 100;
  while (total >= next) { floor = next; level++; next += level * 100; }
  const span = next - floor;
  return { level, floor, next, into: total - floor, span, pct: span ? Math.round(((total - floor) / span) * 100) : 0 };
}
export interface EnergyInput { age: number; height: number; weight: number; sex: "male" | "female"; activity: number; deficit?: number }
export function energyEstimate(i: EnergyInput) {
  const a = Number(i.age), h = Number(i.height), w = Number(i.weight), f = Number(i.activity);
  if (![a, h, w, f].every(Number.isFinite) || a < 18 || a > 100 || h < 100 || h > 250 || w < 30 || w > 350 || f < 1.2 || f > 1.9) return null;
  const basal = Math.round(10 * w + 6.25 * h - 5 * a + (i.sex === "male" ? 5 : -161)); // Mifflin–St Jeor
  const daily = Math.round(basal * f);
  const def = Number(i.deficit) || 0;
  const target = def > 0 && def <= 500 && daily - def >= basal ? daily - def : null;
  return { basal, daily, target };
}
export function waterEstimate(weight: number, mlPerKg = 30) {
  const w = Number(weight), r = Number(mlPerKg);
  if (!Number.isFinite(w + r) || w < 30 || w > 350 || r < 20 || r > 40) return null;
  return Math.round((w * r) / 50) * 50;
}
/** Revisão espaçada simplificada. grade: 0=errei, 1=difícil, 2=bom, 3=fácil. Retorna intervalo em dias. */
export function nextInterval(current: number, grade: number): number {
  if (grade <= 0) return 1;
  if (grade === 1) return Math.max(1, Math.round(current * 0.6) || 1);
  if (grade === 2) return Math.min(90, Math.max(1, (current || 1) * 2));
  return Math.min(120, Math.max(2, (current || 1) * 3));
}
export function remainingSeconds(timer: { running: boolean; endAt: number | null; seconds: number }, now = Date.now()): number {
  if (timer.running && timer.endAt) return Math.max(0, Math.ceil((timer.endAt - now) / 1000));
  return Math.max(0, timer.seconds);
}
export function fmtClock(totalSec: number) {
  const s = Math.max(0, Math.floor(totalSec));
  return `${String(Math.floor(s / 3600)).padStart(2, "0")}:${String(Math.floor((s % 3600) / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}
export function fmtMinutes(min: number) {
  if (min < 60) return `${Math.round(min)} min`;
  const h = Math.floor(min / 60), m = Math.round(min % 60);
  return m ? `${h}h ${String(m).padStart(2, "0")}min` : `${h}h`;
}

// ---------- Tipos do estado ----------
export interface Lesson { id: string; title: string; done: boolean }
export interface CourseModule { id: string; title: string; lessons: Lesson[] }
export interface Course {
  id: string; name: string; institution: string; language: string; level: string; url: string;
  status: "estudando" | "pausado" | "concluído" | "quero estudar"; color: string; summary: string;
  modules: CourseModule[]; codeExamples: { id: string; title: string; code: string }[];
  glossary: { term: string; def: string }[]; errors: { title: string; fix: string }[];
}
export interface TaskItem {
  id: string; title: string; desc: string; column: string; priority: "baixa" | "média" | "alta";
  due: string; tags: string[]; courseId: string; checklist: { id: string; text: string; done: boolean }[];
}
export interface FlowNode { id: string; type: "inicio" | "processo" | "decisao" | "fim"; x: number; y: number; text: string; color: string }
export interface FlowEdge { id: string; from: string; to: string; label: string }
export interface Flashcard {
  id: string; front: string; back: string; deck: string; interval: number; due: string;
  reps: number; correct: number; total: number; difficulty: string;
}
export interface AgendaEvent {
  id: string; title: string; type: "aula ao vivo" | "prova" | "entrega" | "workshop" | "estudo" | "outro";
  date: string; time: string; reminderMin: number; courseId: string; notes: string;
}
export interface Goal {
  id: string; title: string; kind: "diária" | "semanal" | "mensal" | "anual"; target: number; unit: string; current: number;
  steps: { id: string; text: string; done: boolean }[];
}
export interface ProjectItem {
  id: string; name: string; desc: string; tech: string[]; demo: string; github: string; learnings: string; status: string;
}
export interface NoteItem {
  id: string; title: string; kind: "nota" | "exercício" | "cheat sheet" | "bug" | "dica"; content: string; code: string; tip: string; solution: string;
}
export interface TimerState {
  mode: "foco" | "pausa" | "livre"; totalSec: number; seconds: number; endAt: number | null; running: boolean; courseId: string;
}
export interface RoutineItem {
  id: string; time: string; title: string; notes: string;
  category: "acordar" | "refeição" | "estudo" | "treino" | "trabalho" | "descanso" | "dormir" | "outro";
  durationMin: number; doneDates: string[];
}
export interface BillItem {
  id: string; name: string; amount: number; due: string;
  status: "pendente" | "pago" | "atrasado"; category: string; recurring: boolean; notes: string; emoji: string;
  kind?: "conta" | "sonho" | "meta";
  target?: number;
  saved?: number;
}
export interface WishItem {
  id: string; name: string; price: number;
  state: "tenho" | "quero comprar" | "pensando" | "comprado";
  emoji: string; color: string; link: string; notes: string; createdAt: string;
}
export interface PulsaState {
  v: number; updatedAt: number; xp: number;
  profile: { name: string; age: number; height: number; weight: number; sex: "male" | "female"; activity: number; deficit: number; waterMlPerKg: number; waterGoal: number; annualHoursGoal: number };
  checkins: string[];
  courses: Course[]; tasks: TaskItem[]; flowNodes: FlowNode[]; flowEdges: FlowEdge[];
  cards: Flashcard[]; events: AgendaEvent[]; goals: Goal[]; projects: ProjectItem[]; notes: NoteItem[];
  water: Record<string, number>; waterHistory: { id: string; date: string; ml: number; ts: number }[];
  study: { date: string; minutes: number; courseId: string }[];
  timer: TimerState; challengeStart: string; reducedMotion: boolean; lastWaterUndo: number | null;
  routine?: RoutineItem[];
  moods?: Record<string, string>;
  bills?: BillItem[];
  wishes?: WishItem[];
  finance?: { incomeGoal: number; monthlyIncome: number };
  muralSeeded?: boolean;
}
export const KANBAN_COLUMNS = ["Ideias", "A fazer", "Estudando", "Em prática", "Revisar", "Concluído"];
export const ACHIEVEMENTS = [
  { id: "first-checkin", name: "Primeiro sinal", desc: "Faça seu primeiro check-in diário", icon: "satellite" },
  { id: "streak7", name: "Órbita de 7 dias", desc: "Sequência de 7 dias de estudo", icon: "flame" },
  { id: "streak30", name: "Órbita de 30 dias", desc: "Sequência de 30 dias de estudo", icon: "flame" },
  { id: "xp1000", name: "Mil pontos de luz", desc: "Alcance 1.000 XP", icon: "zap" },
  { id: "xp5000", name: "Estrela em ascensão", desc: "Alcance 5.000 XP", icon: "star" },
  { id: "pomodoro10", name: "Foco profundo", desc: "Complete 10 sessões de foco", icon: "timer" },
  { id: "cards50", name: "Memória em órbita", desc: "Revise 50 flashcards", icon: "layers" },
  { id: "course1", name: "Módulo dominado", desc: "Conclua todas as aulas de um curso", icon: "rocket" },
  { id: "water7", name: "Maré calma", desc: "Registre água em 7 dias diferentes", icon: "droplet" },
  { id: "challenge100", name: "100 dias de órbita", desc: "Estude em 100 dias no desafio", icon: "trophy" },
];

export const STREAK_MILESTONES = [
  { days: 7, label: "7 dias", reward: "Brasa inicial — você pegou o ritmo!" },
  { days: 30, label: "30 dias", reward: "Órbita completa — um mês de pulso!" },
  { days: 50, label: "50 dias", reward: "Meio caminho do 100 — constância rara!" },
  { days: 100, label: "100 dias", reward: "Lenda Pulsar — 100 dias seguidos de pulso!" },
];
export const MOODS = [
  { value: "empolgado", label: "Empolgado", emoji: "🔥" },
  { value: "bem", label: "Bem", emoji: "😊" },
  { value: "normal", label: "Normal", emoji: "😐" },
  { value: "cansado", label: "Cansado", emoji: "🥱" },
  { value: "difícil", label: "Dia difícil", emoji: "🌧️" },
];

export const FINANCE_DEFAULTS = { incomeGoal: 1570, monthlyIncome: 0 };

export const DREAMS_SEED: Omit<BillItem, "id">[] = [
  { name: "Reserva de liberdade", amount: 0, due: "", status: "pendente", category: "Sonho", recurring: false, notes: "Construir reserva antes de assumir novos custos.", emoji: "🏦", kind: "sonho", target: 1000, saved: 0 },
  { name: "Sair da dependência financeira", amount: 0, due: "", status: "pendente", category: "Sonho", recurring: false, notes: "Meta central do Mural dos Sonhos 2027–2030.", emoji: "🕊️", kind: "sonho", target: 1570, saved: 0 },
  { name: "Viajar pelo mundo", amount: 0, due: "", status: "pendente", category: "Sonho", recurring: false, notes: "Espanha, Alemanha ou Curitiba como bases possíveis.", emoji: "✈️", kind: "sonho", target: 5000, saved: 0 },
  { name: "Entrar na Engenharia de Software", amount: 0, due: "", status: "pendente", category: "Meta", recurring: false, notes: "Stack Pulsar: HTML/CSS → JS → Git/GitHub → Backend → PHP/Java/TS/Python → Banco de Dados → Arquitetura → Projetos reais.", emoji: "🎓", kind: "meta", target: 780, saved: 0 },
];

export function dreamProgress(b: BillItem): number {
  const t = Number(b.target) || 0;
  if (!t) return 0;
  return Math.min(100, Math.max(0, Math.round(((Number(b.saved) || 0) / t) * 100)));
}

export interface FinanceSummary {
  incomeGoal: number;
  monthlyIncome: number;
  incomePct: number;
  incomeGap: number;
  freeAfterBills: number;
  dreamsTotal: number;
  dreamsSaved: number;
  dreamsPct: number;
}

export function summarizeFinance(
  bills: BillItem[],
  fin?: { incomeGoal?: number; monthlyIncome?: number } | null,
  today = "",
): FinanceSummary {
  const incomeGoal = Number(fin?.incomeGoal) > 0 ? Number(fin!.incomeGoal) : FINANCE_DEFAULTS.incomeGoal;
  const monthlyIncome = Math.max(0, Number(fin?.monthlyIncome) || 0);
  const incomePct = incomeGoal ? Math.min(100, Math.round((monthlyIncome / incomeGoal) * 100)) : 0;
  const incomeGap = Math.max(0, incomeGoal - monthlyIncome);
  const billsSum = summarizeBills((bills ?? []).filter((b) => (b.kind ?? "conta") === "conta"), today || "9999-12-31");
  const freeAfterBills = monthlyIncome - billsSum.pendenteTotal;
  let dreamsTotal = 0;
  let dreamsSaved = 0;
  for (const b of bills ?? []) {
    const k = b.kind ?? "conta";
    if (k === "sonho" || k === "meta") {
      dreamsTotal += Number(b.target) || 0;
      dreamsSaved += Number(b.saved) || 0;
    }
  }
  const dreamsPct = dreamsTotal ? Math.min(100, Math.round((dreamsSaved / dreamsTotal) * 100)) : 0;
  return { incomeGoal, monthlyIncome, incomePct, incomeGap, freeAfterBills, dreamsTotal, dreamsSaved, dreamsPct };
}

export interface RankingEntry {
  id: string;
  label: string;
  emoji: string;
  value: number;
  unit: string;
  pct: number;
  detail: string;
}

export function computeRanking(st: PulsaState, today: string): RankingEntry[] {
  const xp = Math.max(0, Number(st.xp) || 0);
  const lvl = levelFromXp(xp);
  const streak = streakCalc(st.checkins ?? [], new Date(today + "T12:00:00"));
  const checkins = (st.checkins ?? []).length;
  const studyMin = (st.study ?? []).reduce((a, e) => a + (Number(e.minutes) || 0), 0);
  const studyDays = new Set((st.study ?? []).map((e) => e.date)).size;
  const cardsReps = (st.cards ?? []).reduce((a, c) => a + (c.reps ?? 0), 0);
  const lessonsDone = (st.courses ?? []).reduce(
    (a, c) => a + c.modules.reduce((m, mod) => m + mod.lessons.filter((l) => l.done).length, 0),
    0,
  );
  const waterDays = new Set([
    ...(st.waterHistory ?? []).map((h) => h.date),
    ...Object.entries(st.water ?? {}).filter(([, ml]) => ml > 0).map(([d]) => d),
  ]).size;
  const billsPaid = (st.bills ?? []).filter((b) => b.status === "pago").length;
  const goalsPct = (st.goals ?? []).reduce((a, g) => a + (g.target ? Math.min(100, (g.current / g.target) * 100) : 0), 0);
  const goalsAvg = (st.goals ?? []).length ? Math.round(goalsPct / (st.goals ?? []).length) : 0;
  const challengeSet = new Set<string>();
  for (const e of st.study ?? []) if (!st.challengeStart || e.date >= st.challengeStart) challengeSet.add(e.date);
  for (const d of st.checkins ?? []) if (!st.challengeStart || d >= st.challengeStart) challengeSet.add(d);
  return [
    { id: "xp", label: "XP total", emoji: "⚡", value: xp, unit: "XP", pct: lvl.pct, detail: `Nível ${lvl.level}` },
    { id: "streak", label: "Sequência de pulsos", emoji: "🔥", value: streak, unit: "dias", pct: Math.min(100, streak * 2), detail: `${checkins} pulsos no total` },
    { id: "study", label: "Minutos de estudo", emoji: "📚", value: studyMin, unit: "min", pct: Math.min(100, Math.round(studyMin / 60)), detail: `${studyDays} dias estudados` },
    { id: "lessons", label: "Aulas concluídas", emoji: "🎓", value: lessonsDone, unit: "aulas", pct: Math.min(100, lessonsDone * 4), detail: "em todos os cursos" },
    { id: "cards", label: "Revisões de flashcards", emoji: "🧠", value: cardsReps, unit: "revisões", pct: Math.min(100, Math.round(cardsReps / 2)), detail: "memória em órbita" },
    { id: "water", label: "Dias de hidratação", emoji: "💧", value: waterDays, unit: "dias", pct: Math.min(100, waterDays * 10), detail: "registro de água" },
    { id: "challenge", label: "Desafio de 100 dias", emoji: "🏆", value: challengeSet.size, unit: "dias", pct: Math.min(100, challengeSet.size), detail: "dias com pulso ou estudo" },
    { id: "goals", label: "Progresso das metas", emoji: "🎯", value: goalsAvg, unit: "%", pct: goalsAvg, detail: `${(st.goals ?? []).length} metas acompanhadas` },
    { id: "bills", label: "Contas pagas", emoji: "💸", value: billsPaid, unit: "pagas", pct: Math.min(100, billsPaid * 20), detail: "no campo Contas" },
  ];
}

export interface BillSummary {
  pendenteTotal: number;
  atrasadoTotal: number;
  atrasadas: number;
  pagoMesTotal: number;
  proxima: BillItem | null;
}

export function summarizeBills(bills: BillItem[], today: string): BillSummary {
  const month = today.slice(0, 7);
  let pendenteTotal = 0;
  let atrasadoTotal = 0;
  let atrasadas = 0;
  let pagoMesTotal = 0;
  let proxima: BillItem | null = null;
  for (const b of bills ?? []) {
    const amount = Number(b.amount) || 0;
    if (b.status === "pago") {
      if ((b.due || "").startsWith(month)) pagoMesTotal += amount;
      continue;
    }
    pendenteTotal += amount;
    if ((b.due || "") < today) {
      atrasadoTotal += amount;
      atrasadas += 1;
    } else if (!proxima || b.due < proxima.due) {
      proxima = b;
    }
  }
  return { pendenteTotal, atrasadoTotal, atrasadas, pagoMesTotal, proxima };
}

export interface WishSummary {
  tenho: number;
  queroComprar: number;
  pensando: number;
  comprado: number;
  totalQueroComprar: number;
}

export function summarizeWishes(wishes: WishItem[]): WishSummary {
  const out: WishSummary = { tenho: 0, queroComprar: 0, pensando: 0, comprado: 0, totalQueroComprar: 0 };
  for (const w of wishes ?? []) {
    if (w.state === "tenho") out.tenho += 1;
    else if (w.state === "quero comprar") {
      out.queroComprar += 1;
      out.totalQueroComprar += Number(w.price) || 0;
    } else if (w.state === "pensando") out.pensando += 1;
    else if (w.state === "comprado") out.comprado += 1;
  }
  return out;
}

// Remove os dados retroativos de demonstração do seed (o Cezar começou hoje).
// Só age quando detecta o padrão exato do seed: estudo de 25/45/70 min, ou
// xp 250 com minutos retroativos. Fora isso, devolve o estado intacto — por
// isso pode rodar em toda abertura, inclusive sobre o que vem do servidor.
export function cleanDemoData(st: PulsaState, today: string): PulsaState {
  const study = st.study ?? [];
  const checkins = st.checkins ?? [];
  const mins = study.map((e) => Number(e.minutes) || 0).sort((a, b) => a - b);
  const isSeedStudy =
    mins.length === 3 && mins[0] === 25 && mins[1] === 45 && mins[2] === 70;
  const demoMinutes = study
    .filter((e) => e.date < today)
    .reduce((a, e) => a + (Number(e.minutes) || 0), 0);
  const onlyDemoCheckins =
    checkins.length > 0 && checkins.every((d) => d <= today);
  const isXpSeed = st.xp === 250 && demoMinutes > 0 && onlyDemoCheckins;

  if (isSeedStudy) {
    return {
      ...st,
      checkins: [],
      study: [],
      water: {},
      waterHistory: [],
      xp: 0,
      challengeStart: today,
    };
  }
  if (!isXpSeed) return st;

  const keptCheckins = checkins.filter((d) => d >= today);
  const water: Record<string, number> = {};
  for (const [d, ml] of Object.entries(st.water ?? {})) {
    if (d >= today) water[d] = ml;
  }
  const challengeStart =
    st.challengeStart && st.challengeStart >= today
      ? st.challengeStart
      : keptCheckins[0] ?? today;
  return {
    ...st,
    checkins: keptCheckins,
    study: study.filter((e) => e.date >= today),
    water,
    waterHistory: (st.waterHistory ?? []).filter((h) => h.date >= today),
    challengeStart,
  };
}
