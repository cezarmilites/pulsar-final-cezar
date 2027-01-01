import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { usePulsa } from "@/lib/store";
import { computeRanking, localDate, STREAK_MILESTONES, streakCalc, levelFromXp, fmtMinutes, type PulsaState } from "@shared/pulsa";
import { motion } from "framer-motion";
import { Crown, Flame, Medal, Trophy } from "lucide-react";
import { useMemo } from "react";
import { Link } from "wouter";

function fmtVal(unit: string, v: number) {
  if (unit === "min") return fmtMinutes(v);
  return `${v} ${unit}`;
}

export default function Ranking() {
  const { state } = usePulsa();
  const s = state as PulsaState;
  const today = localDate();
  const entries = useMemo(() => computeRanking(s, today), [s, today]);
  const level = levelFromXp(s.xp ?? 0);
  const streak = streakCalc(s.checkins ?? [], new Date(today + "T12:00:00"));
  const sorted = useMemo(() => [...entries].sort((a, b) => b.pct - a.pct), [entries]);
  const medals = ["🥇", "🥈", "🥉"];

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 p-4 sm:p-6">
      <motion.header initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-300">Sua qualificação, em tempo real</p>
        <h1 className="mt-1 flex items-center gap-3 font-display text-3xl font-bold text-white">
          <Trophy className="h-8 w-8 text-amber-300" aria-hidden="true" /> Ranking Pulsar
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-slate-400">
          Quanto você já registrou de verdade: pulsos, sequência, estudo, aulas, memória, hidratação, contas e metas.
          Tudo sai dos seus dados — nada inventado.
        </p>
      </motion.header>

      <section className="grid gap-4 lg:grid-cols-3">
        <Card className="pulsar-glow border-amber-300/30 bg-gradient-to-br from-amber-400/[0.12] via-[#17122e]/90 to-violet-500/[0.10]">
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1 text-amber-200"><Crown className="size-4" /> Nível atual</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            <p className="text-4xl font-bold text-white">Nv. {level.level} <span className="text-base font-normal text-slate-400">· {s.xp ?? 0} XP</span></p>
            <Progress value={level.pct} />
            <p className="text-xs text-slate-400">{level.into} / {level.span} XP neste nível — faltam {level.next - (s.xp ?? 0)} XP para o {level.level + 1}</p>
          </CardContent>
        </Card>
        <Card className="border-white/10 bg-[#12101f]/80">
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1 text-orange-300"><Flame className="size-4" /> Sequência de pulsos</CardDescription>
          </CardHeader>
          <CardContent className="space-y-1">
            <p className="text-4xl font-bold text-white">{streak} <span className="text-base font-normal text-slate-400">dias seguidos</span></p>
            <p className="text-xs text-slate-400">{(s.checkins ?? []).length} pulsos registrados no total · desafio de 100 dias ativo</p>
          </CardContent>
        </Card>
        <Card className="border-white/10 bg-[#12101f]/80">
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1 text-violet-300"><Medal className="size-4" /> Próximo marco</CardDescription>
          </CardHeader>
          <CardContent className="space-y-1">
            {(() => {
              const next = STREAK_MILESTONES.find((m) => streak < m.days);
              if (!next) return <p className="text-xl font-bold text-emerald-300">100 dias conquistados! 🏆</p>;
              return (
                <>
                  <p className="text-xl font-bold text-white">{next.label} — faltam {next.days - streak} dias</p>
                  <p className="text-xs text-slate-400">{next.reward}</p>
                  <Progress value={Math.min(100, Math.round((streak / next.days) * 100))} />
                </>
              );
            })()}
          </CardContent>
        </Card>
      </section>

      <Card className="border-white/10 bg-[#12101f]/80 backdrop-blur">
        <CardHeader>
          <CardTitle className="text-white">Classificação dos seus números</CardTitle>
          <CardDescription>Ordenado pelo seu progresso real em cada área. O pódio é seu.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {sorted.map((e, i) => (
            <motion.div
              key={e.id}
              initial={{ opacity: 0, x: -24 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.07, type: "spring", stiffness: 120, damping: 16 }}
              className={`flex flex-wrap items-center gap-3 rounded-2xl border p-3 ${i === 0 ? "border-amber-300/40 bg-amber-400/[0.08]" : "border-white/10 bg-white/[0.03]"}`}
            >
              <span className="flex w-10 items-center justify-center text-2xl" aria-hidden="true">{medals[i] ?? <span className="text-sm font-bold text-slate-400">{i + 1}º</span>}</span>
              <span className="text-2xl" aria-hidden="true">{e.emoji}</span>
              <div className="min-w-[10rem] flex-1">
                <p className="font-medium text-white">{e.label}</p>
                <p className="text-xs text-slate-400">{e.detail}</p>
                <Progress value={e.pct} className="mt-1.5" />
              </div>
              <p className="font-mono text-lg font-bold text-white">{fmtVal(e.unit, e.value)}</p>
              <span className="w-12 text-right text-sm font-semibold text-emerald-300">{e.pct}%</span>
            </motion.div>
          ))}
        </CardContent>
      </Card>

      <Card className="border-white/10 bg-[#12101f]/80">
        <CardHeader>
          <CardTitle className="text-white">Recompensas da sequência</CardTitle>
          <CardDescription>Marcos de dias seguidos de pulso — estilo ranking do Pulsar 1.0, turbinado.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {STREAK_MILESTONES.map((m, i) => {
            const got = streak >= m.days;
            return (
              <motion.div
                key={m.days}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: i * 0.08, type: "spring", stiffness: 140 }}
                whileHover={{ scale: 1.04, rotate: -1 }}
                className={`rounded-2xl border p-4 text-center ${got ? "border-emerald-300/50 bg-emerald-400/10" : "border-white/10 bg-white/[0.03]"}`}
              >
                <p className="text-3xl" aria-hidden="true">{got ? "🏆" : "🔒"}</p>
                <p className="mt-1 font-bold text-white">{m.label}</p>
                <p className="text-xs text-slate-400">{m.reward}</p>
                <p className={`mt-2 text-[11px] font-semibold uppercase tracking-wider ${got ? "text-emerald-300" : "text-slate-500"}`}>
                  {got ? "Conquistado!" : `Faltam ${m.days - streak} dias`}
                </p>
              </motion.div>
            );
          })}
        </CardContent>
      </Card>

      <p className="text-center text-sm text-slate-400">
        Quer subir no ranking?{" "}
        <Link href="/" className="font-semibold text-emerald-300 hover:underline">Registrar o pulso de hoje</Link>{" "}
        ou <Link href="/foco" className="font-semibold text-violet-300 hover:underline">estudar um pouco</Link>.
      </p>
    </div>
  );
}
