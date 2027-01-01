import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  Brain,
  Check,
  Clock3,
  Eye,
  Layers,
  ListPlus,
  NotebookPen,
  Play,
  RotateCcw,
  Sparkles,
  Square,
  Trash2,
  Trophy,
  X,
} from "lucide-react";
import { usePulsa } from "@/lib/store";
import { addDays, localDate, nextInterval, uid } from "@shared/pulsa";
import type { Flashcard, PulsaState } from "@shared/pulsa";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const GRADE_LABEL = ["Errei", "Difícil", "Bom", "Fácil"] as const;

function difficultyFrom(interval: number, reps: number): string {
  if (reps === 0) return "Novo";
  if (interval <= 1) return "Revisando";
  if (interval <= 7) return "Em fixação";
  if (interval <= 30) return "Consolidando";
  return "Dominado";
}

function fmtDatePt(dateStr: string) {
  const d = new Date(dateStr + "T12:00:00");
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "short" });
}

function mmss(totalSec: number) {
  const s = Math.max(0, Math.floor(totalSec));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

export default function Memoria() {
  const { state, update, addXp } = usePulsa();
  const cards: Flashcard[] = state.cards ?? [];
  const today = localDate();

  // Sessão normal
  const [sessionIds, setSessionIds] = useState<string[]>([]);
  const [sessionIndex, setSessionIndex] = useState(0);
  const [showBack, setShowBack] = useState(false);
  const [sessionDone, setSessionDone] = useState(0);
  const [sessionTotal, setSessionTotal] = useState(0);
  const [sessionCorrect, setSessionCorrect] = useState(0);
  const [sessionStarted, setSessionStarted] = useState(false);
  const retryQueueRef = useRef<string[]>([]);

  // Revisão rápida 5 min
  const [quickIds, setQuickIds] = useState<string[] | null>(null);
  const [quickIndex, setQuickIndex] = useState(0);
  const [quickShowBack, setQuickShowBack] = useState(false);
  const [quickRemaining, setQuickRemaining] = useState(300);
  const [quickRunning, setQuickRunning] = useState(false);
  const [quickSummary, setQuickSummary] = useState<{ reviewed: number; correct: number } | null>(null);
  const quickReviewedRef = useRef(0);
  const quickCorrectRef = useRef(0);

  // Formulários
  const [front, setFront] = useState("");
  const [back, setBack] = useState("");
  const [deck, setDeck] = useState("Geral");
  const [bulkText, setBulkText] = useState("");
  const [bulkDeck, setBulkDeck] = useState("Geral");
  const [filterDeck, setFilterDeck] = useState<string>("__all__");

  const dueCards = useMemo(
    () => cards.filter((c) => c.due <= today).sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : 0)),
    [cards, today]
  );

  const decks = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of cards) map.set(c.deck || "Geral", (map.get(c.deck || "Geral") ?? 0) + 1);
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [cards]);

  const stats = useMemo(() => {
    const totalReviews = cards.reduce((a, c) => a + (c.total || 0), 0);
    const correctReviews = cards.reduce((a, c) => a + (c.correct || 0), 0);
    const rate = totalReviews ? Math.round((correctReviews / totalReviews) * 100) : 0;
    const next7: { date: string; label: string; count: number }[] = [];
    for (let i = 0; i < 7; i++) {
      const d = addDays(today, i);
      next7.push({ date: d, label: fmtDatePt(d), count: cards.filter((c) => c.due === d).length });
    }
    const overdue = cards.filter((c) => c.due < today).length;
    return { totalReviews, correctReviews, rate, next7, overdue, dueToday: dueCards.length };
  }, [cards, today, dueCards.length]);

  // ---- Sessão normal ----
  const startSession = () => {
    if (dueCards.length === 0) {
      toast.info("Nada para revisar hoje.", { description: "Crie flashcards ou volte outro dia." });
      return;
    }
    retryQueueRef.current = [];
    setSessionIds(dueCards.map((c) => c.id));
    setSessionIndex(0);
    setSessionTotal(dueCards.length);
    setSessionDone(0);
    setSessionCorrect(0);
    setShowBack(false);
    setSessionStarted(true);
    toast.success(`Sessão iniciada: ${dueCards.length} card(s) para revisar.`);
  };

  const currentCard: Flashcard | undefined = useMemo(() => {
    if (!sessionStarted) return undefined;
    const id = sessionIds[sessionIndex];
    return cards.find((c) => c.id === id);
  }, [sessionStarted, sessionIds, sessionIndex, cards]);

  const applyGrade = (card: Flashcard, grade: number) => {
    const interval = nextInterval(card.interval || 0, grade);
    const due = grade === 0 ? addDays(today, 1) : addDays(today, interval);
    const updated: Flashcard = {
      ...card,
      interval,
      due,
      reps: (card.reps || 0) + 1,
      total: (card.total || 0) + 1,
      correct: (card.correct || 0) + (grade >= 2 ? 1 : 0),
      difficulty: difficultyFrom(interval, (card.reps || 0) + 1),
    };
    update((s: PulsaState) => ({
      ...s,
      cards: (s.cards ?? []).map((c) => (c.id === card.id ? updated : c)),
    }));
    if (grade === 2) addXp(5);
    if (grade === 3) addXp(8);
    return updated;
  };

  const gradeSessionCard = (grade: number) => {
    if (!currentCard) return;
    applyGrade(currentCard, grade);
    if (grade >= 2) setSessionCorrect((n) => n + 1);
    setSessionDone((n) => n + 1);
    setShowBack(false);

    if (grade === 0) {
      // Volta ao fim da fila da sessão (revisão imediata), sem contar como nova pendência
      retryQueueRef.current = [...retryQueueRef.current, currentCard.id];
      toast.info("Errou? Ele volta no fim desta sessão.", { description: "Próxima revisão amanhã." });
    } else {
      toast.success(`${GRADE_LABEL[grade]} — próximo em ${nextInterval(currentCard.interval || 0, grade)} dia(s).`);
    }

    // Avança: próxima da fila original ou das repetições
    const nextIdx = sessionIndex + 1;
    if (nextIdx < sessionIds.length) {
      setSessionIndex(nextIdx);
    } else if (retryQueueRef.current.length > 0) {
      const retryId = retryQueueRef.current[0];
      retryQueueRef.current = retryQueueRef.current.slice(1);
      // Mantém o card atual substituindo o slot atual pelos retries pendentes
      setSessionIds((prev) => {
        const copy = [...prev];
        copy[sessionIndex] = retryId;
        return copy;
      });
      // sessionIndex permanece; o card exibido passa a ser o retry
      setTimeout(() => setShowBack(false), 0);
    } else {
      setSessionStarted(false);
      setSessionIds([]);
      setSessionIndex(0);
    }
  };

  const finishSessionNow = () => {
    setSessionStarted(false);
    setSessionIds([]);
    setSessionIndex(0);
    setShowBack(false);
    retryQueueRef.current = [];
    toast.info("Sessão encerrada.", {
      description: `${sessionDone} revisado(s) • ${sessionCorrect} acerto(s).`,
    });
  };

  // ---- Revisão rápida 5 min: contagem e encerramento em effects separados ----
  useEffect(() => {
    if (!quickRunning || quickIds === null) return;
    const id = window.setInterval(() => setQuickRemaining((r) => Math.max(0, r - 1)), 1000);
    return () => window.clearInterval(id);
  }, [quickRunning, quickIds]);

  useEffect(() => {
    if (quickIds !== null && quickRemaining === 0) {
      setQuickRunning(false);
      setQuickSummary({ reviewed: quickReviewedRef.current, correct: quickCorrectRef.current });
      setQuickIds(null);
      setQuickIndex(0);
      setQuickShowBack(false);
      toast.success("Revisão rápida de 5 min concluída!", {
        description: `${quickReviewedRef.current} revisado(s) • ${quickCorrectRef.current} acerto(s).`,
      });
    }
  }, [quickRemaining, quickIds]);

  const startQuick = () => {
    if (dueCards.length === 0) {
      toast.info("Nada para revisar hoje.", { description: "Crie flashcards para começar." });
      return;
    }
    quickReviewedRef.current = 0;
    quickCorrectRef.current = 0;
    setQuickIds(dueCards.slice(0, 5).map((c) => c.id));
    setQuickIndex(0);
    setQuickShowBack(false);
    setQuickRemaining(300);
    setQuickSummary(null);
    setQuickRunning(true);
    toast.success("Revisão rápida iniciada: 5 min, até 5 cards.");
  };

  const stopQuick = (manual = true) => {
    setQuickRunning(false);
    setQuickSummary({ reviewed: quickReviewedRef.current, correct: quickCorrectRef.current });
    setQuickIds(null);
    setQuickIndex(0);
    setQuickShowBack(false);
    if (manual) {
      toast.info("Revisão rápida encerrada.", {
        description: `${quickReviewedRef.current} revisado(s) • ${quickCorrectRef.current} acerto(s).`,
      });
    }
  };

  const quickCard: Flashcard | undefined = useMemo(() => {
    if (!quickIds) return undefined;
    return cards.find((c) => c.id === quickIds[quickIndex]);
  }, [quickIds, quickIndex, cards]);

  const gradeQuickCard = (grade: number) => {
    if (!quickCard) return;
    applyGrade(quickCard, grade);
    quickReviewedRef.current += 1;
    if (grade >= 2) quickCorrectRef.current += 1;
    setQuickShowBack(false);
    if (quickIndex + 1 < (quickIds?.length ?? 0)) {
      setQuickIndex(quickIndex + 1);
    } else {
      // Terminou os cards antes do tempo: encerra com resumo
      setQuickRunning(false);
      setQuickSummary({ reviewed: quickReviewedRef.current, correct: quickCorrectRef.current });
      setQuickIds(null);
      setQuickIndex(0);
      toast.success("Revisão rápida concluída!", {
        description: `${quickReviewedRef.current} revisado(s) • ${quickCorrectRef.current} acerto(s).`,
      });
    }
  };

  // ---- Criação ----
  const createCard = () => {
    const f = front.trim();
    const b = back.trim();
    if (!f || !b) {
      toast.error("Preencha frente e verso do flashcard.");
      return;
    }
    const newCard: Flashcard = {
      id: uid(),
      front: f,
      back: b,
      deck: deck.trim() || "Geral",
      interval: 0,
      due: today,
      reps: 0,
      correct: 0,
      total: 0,
      difficulty: "Novo",
    };
    update((s: PulsaState) => ({ ...s, cards: [...(s.cards ?? []), newCard] }));
    setFront("");
    setBack("");
    toast.success("Flashcard criado e já entra na fila de hoje.");
  };

  const createFromNotes = () => {
    const deckName = bulkDeck.trim() || "Geral";
    const lines = bulkText.split(/\r?\n/);
    const valid: Flashcard[] = [];
    let ignored = 0;
    for (const line of lines) {
      if (!line.trim()) continue;
      const idx = line.indexOf(";");
      if (idx < 0) {
        ignored++;
        continue;
      }
      const f = line.slice(0, idx).trim();
      const b = line.slice(idx + 1).trim();
      if (!f || !b) {
        ignored++;
        continue;
      }
      valid.push({
        id: uid(),
        front: f,
        back: b,
        deck: deckName,
        interval: 0,
        due: today,
        reps: 0,
        correct: 0,
        total: 0,
        difficulty: "Novo",
      });
    }
    if (valid.length === 0) {
      toast.error("Nenhuma linha válida.", {
        description: "Use o formato frente;verso em cada linha.",
      });
      return;
    }
    update((s: PulsaState) => ({ ...s, cards: [...(s.cards ?? []), ...valid] }));
    setBulkText("");
    toast.success(`${valid.length} flashcard(s) criado(s) no baralho "${deckName}".`, {
      description: ignored ? `${ignored} linha(s) inválida(s) ignorada(s).` : "Todas as linhas eram válidas.",
    });
  };

  const deleteCard = (id: string) => {
    update((s: PulsaState) => ({ ...s, cards: (s.cards ?? []).filter((c) => c.id !== id) }));
    toast.success("Flashcard excluído.");
  };

  const filteredCards = useMemo(() => {
    const list = filterDeck === "__all__" ? cards : cards.filter((c) => (c.deck || "Geral") === filterDeck);
    return [...list].sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : 0));
  }, [cards, filterDeck]);

  const sessionPct = sessionTotal ? Math.round((sessionDone / Math.max(sessionTotal, sessionDone, 1)) * 100) : 0;
  const maxNext7 = Math.max(1, ...stats.next7.map((d) => d.count));

  const renderGradeButtons = (onGrade: (g: number) => void, card: Flashcard) => (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {([0, 1, 2, 3] as const).map((g) => {
        const iv = nextInterval(card.interval || 0, g);
        return (
          <Button
            key={g}
            type="button"
            variant={g === 0 ? "destructive" : g === 3 ? "default" : "outline"}
            className="h-auto flex-col py-3"
            onClick={() => onGrade(g)}
          >
            <span className="flex items-center gap-1 font-semibold">
              {g === 0 ? <X aria-hidden /> : g === 3 ? <Sparkles aria-hidden /> : g === 2 ? <Check aria-hidden /> : <Clock3 aria-hidden />}
              {GRADE_LABEL[g]}
            </span>
            <span className="mt-0.5 text-xs opacity-80">próxima: {g === 0 ? "amanhã + fim da fila" : `${iv}d`}</span>
            <span className="text-xs opacity-70">{g === 2 ? "+5 XP" : g === 3 ? "+8 XP" : g === 1 ? "reforço" : "repetir hoje"}</span>
          </Button>
        );
      })}
    </div>
  );

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 p-4 sm:p-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight sm:text-3xl">
            <Brain className="size-7 text-violet-500" aria-hidden />
            Memória
          </h1>
          <p className="mt-1 max-w-xl text-sm text-muted-foreground">
            Flashcards com revisão espaçada: revise o que vence hoje, avalie sua dificuldade e volte no
            intervalo certo para fixar.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge variant="secondary" className="h-8 px-3 text-sm">
            <Layers aria-hidden /> {cards.length} card(s)
          </Badge>
          <Badge variant="outline" className="h-8 px-3 text-sm">
            Devidos hoje: {stats.dueToday}
          </Badge>
          <Badge variant="outline" className="h-8 px-3 text-sm">
            <Trophy aria-hidden /> Acerto: {stats.rate}%
          </Badge>
        </div>
      </header>

      {/* Revisão rápida */}
      <Card className="border-violet-500/30">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Clock3 className="size-5" aria-hidden /> Revisão rápida — 5 minutos
              </CardTitle>
              <CardDescription>Até 5 cards devidos, com cronômetro regressivo. Ao zerar, encerramos com resumo.</CardDescription>
            </div>
            {quickIds && (
              <span className="rounded-lg bg-muted px-3 py-2 font-mono text-2xl font-bold tabular-nums" role="timer" aria-label={`Tempo restante ${mmss(quickRemaining)}`}>
                {mmss(quickRemaining)}
              </span>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {!quickIds && !quickSummary && (
            <div className="flex flex-wrap items-center gap-3">
              <Button type="button" onClick={startQuick} disabled={dueCards.length === 0}>
                <Play aria-hidden /> Iniciar revisão rápida
              </Button>
              <span className="text-sm text-muted-foreground">
                {dueCards.length === 0 ? "Nenhum card devido hoje." : `Usará ${Math.min(5, dueCards.length)} de ${dueCards.length} card(s) devidos.`}
              </span>
            </div>
          )}

          {quickSummary && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-muted/40 p-4">
              <div>
                <p className="font-semibold">Resumo da revisão rápida</p>
                <p className="text-sm text-muted-foreground">
                  {quickSummary.reviewed} revisado(s) • {quickSummary.correct} acerto(s)
                  {quickSummary.reviewed ? ` • ${Math.round((quickSummary.correct / quickSummary.reviewed) * 100)}% de acerto` : ""}
                </p>
              </div>
              <div className="flex gap-2">
                <Button type="button" size="sm" onClick={startQuick} disabled={dueCards.length === 0}>
                  <RotateCcw aria-hidden /> De novo
                </Button>
                <Button type="button" size="sm" variant="outline" onClick={() => setQuickSummary(null)}>
                  Fechar resumo
                </Button>
              </div>
            </div>
          )}

          {quickIds && quickCard && (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-sm text-muted-foreground">
                <span>
                  Card {quickIndex + 1} de {quickIds.length} • Baralho: {quickCard.deck || "Geral"}
                </span>
                <Button type="button" size="sm" variant="outline" onClick={() => stopQuick(true)}>
                  <Square aria-hidden /> Encerrar
                </Button>
              </div>
              <Progress value={Math.round(((quickIndex + 1) / Math.max(1, quickIds.length)) * 100)} />
              <div className="min-h-44 rounded-xl border bg-background p-6 text-center">
                <p className="text-xs font-semibold tracking-widest text-muted-foreground uppercase">
                  {quickShowBack ? "Resposta" : "Pergunta"}
                </p>
                <p className="mt-3 text-xl leading-relaxed font-medium whitespace-pre-wrap sm:text-2xl">
                  {quickShowBack ? quickCard.back : quickCard.front}
                </p>
                <p className="mt-4 text-xs text-muted-foreground">
                  Intervalo atual: {quickCard.interval || 0}d • Dificuldade: {quickCard.difficulty || difficultyFrom(quickCard.interval || 0, quickCard.reps || 0)} • Reps: {quickCard.reps || 0}
                </p>
              </div>
              {!quickShowBack ? (
                <Button type="button" className="w-full" size="lg" onClick={() => setQuickShowBack(true)}>
                  <Eye aria-hidden /> Mostrar resposta
                </Button>
              ) : (
                renderGradeButtons(gradeQuickCard, quickCard)
              )}
            </div>
          )}

          {quickIds && !quickCard && (
            <p className="text-sm text-muted-foreground">Carregando cards…</p>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          {/* Fila do dia / sessão */}
          <Card>
            <CardHeader>
              <CardTitle>Fila de hoje</CardTitle>
              <CardDescription>
                Cards com vencimento até hoje, em ordem de vencimento. Bom vale +5 XP, Fácil +8 XP.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {!sessionStarted ? (
                <div className="space-y-3">
                  {dueCards.length === 0 ? (
                    <div className="rounded-lg border border-dashed p-6 text-center">
                      <Brain className="mx-auto mb-2 size-8 text-muted-foreground" aria-hidden />
                      <p className="font-medium">Nada devido hoje. 🎉</p>
                      <p className="mt-1 text-sm text-muted-foreground">
                        Crie flashcards abaixo — eles já entram para hoje. Os demais voltam conforme o intervalo.
                      </p>
                    </div>
                  ) : (
                    <>
                      <p className="text-sm">
                        <strong>{dueCards.length}</strong> card(s) para revisar
                        {stats.overdue > 0 ? ` (${stats.overdue} atrasado(s))` : ""}.
                      </p>
                      <Button type="button" size="lg" onClick={startSession}>
                        <Play aria-hidden /> Começar revisão
                      </Button>
                    </>
                  )}
                  {sessionTotal > 0 && sessionDone > 0 && (
                    <p className="text-sm text-muted-foreground">
                      Última sessão: {sessionDone} revisado(s) • {sessionCorrect} acerto(s).
                    </p>
                  )}
                </div>
              ) : currentCard ? (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
                    <span>
                      Card {Math.min(sessionIndex + 1, sessionIds.length)} de {sessionIds.length} • {sessionDone} concluído(s)
                      {retryQueueRef.current.length > 0 ? ` • ${retryQueueRef.current.length} para repetir` : ""}
                    </span>
                    <Button type="button" size="sm" variant="ghost" onClick={finishSessionNow}>
                      Encerrar sessão
                    </Button>
                  </div>
                  <Progress value={sessionPct} aria-label="Progresso da sessão" />
                  <div className="min-h-52 rounded-xl border bg-background p-6 text-center sm:p-8">
                    <div className="mb-3 flex flex-wrap items-center justify-center gap-2">
                      <Badge variant="secondary">{currentCard.deck || "Geral"}</Badge>
                      <Badge variant="outline">Intervalo: {currentCard.interval || 0}d</Badge>
                      <Badge variant="outline">
                        Dificuldade: {currentCard.difficulty || difficultyFrom(currentCard.interval || 0, currentCard.reps || 0)}
                      </Badge>
                    </div>
                    <p className="text-xs font-semibold tracking-widest text-muted-foreground uppercase">
                      {showBack ? "Resposta" : "Pergunta"}
                    </p>
                    <p className="mt-3 text-2xl leading-relaxed font-medium whitespace-pre-wrap sm:text-3xl">
                      {showBack ? currentCard.back : currentCard.front}
                    </p>
                    <p className="mt-4 text-xs text-muted-foreground">
                      Vence: {fmtDatePt(currentCard.due)} • Reps: {currentCard.reps || 0} • Acertos: {currentCard.correct || 0}/{currentCard.total || 0}
                    </p>
                  </div>
                  {!showBack ? (
                    <Button type="button" className="w-full" size="lg" onClick={() => setShowBack(true)}>
                      <Eye aria-hidden /> Mostrar resposta
                    </Button>
                  ) : (
                    renderGradeButtons(gradeSessionCard, currentCard)
                  )}
                </div>
              ) : (
                <div className="rounded-lg border bg-muted/40 p-4 text-center">
                  <p className="font-semibold">Sessão concluída! 🎉</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {sessionDone} revisado(s) • {sessionCorrect} acerto(s)
                    {sessionDone ? ` • ${Math.round((sessionCorrect / sessionDone) * 100)}% nesta sessão` : ""}
                  </p>
                  <Button type="button" className="mt-3" onClick={startSession} disabled={dueCards.length === 0}>
                    Revisar mais
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Criar card */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ListPlus className="size-5" aria-hidden /> Criar flashcard
              </CardTitle>
              <CardDescription>O card novo já vence hoje.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-1">
                <Label htmlFor="card-front">Frente (pergunta)</Label>
                <Textarea id="card-front" value={front} onChange={(e) => setFront(e.target.value)} placeholder="Ex.: O que é um closure em JavaScript?" rows={3} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="card-back">Verso (resposta)</Label>
                <Textarea id="card-back" value={back} onChange={(e) => setBack(e.target.value)} placeholder="Ex.: Uma função que captura variáveis do escopo onde foi criada…" rows={3} />
              </div>
              <div className="flex flex-wrap items-end gap-2">
                <div className="min-w-44 flex-1 space-y-1">
                  <Label htmlFor="card-deck">Baralho</Label>
                  <Input id="card-deck" value={deck} onChange={(e) => setDeck(e.target.value)} placeholder="Geral" list="decks-list-memoria" />
                  <datalist id="decks-list-memoria">
                    {decks.map(([name]) => (
                      <option key={name} value={name} />
                    ))}
                  </datalist>
                </div>
                <Button type="button" onClick={createCard}>
                  <ListPlus aria-hidden /> Criar card
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Criar a partir de notas */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <NotebookPen className="size-5" aria-hidden /> Criar a partir de notas
              </CardTitle>
              <CardDescription>
                Uma linha por card, no formato <code className="rounded bg-muted px-1">frente;verso</code>. Linhas inválidas são ignoradas.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <Textarea
                value={bulkText}
                onChange={(e) => setBulkText(e.target.value)}
                placeholder={"O que é REST?;Um estilo arquitetural para APIs sobre HTTP\nHook useEffect faz o quê?;Gerencia efeitos colaterais no React"}
                rows={6}
                aria-label="Notas no formato frente;verso"
              />
              <div className="flex flex-wrap items-end gap-2">
                <div className="min-w-44 flex-1 space-y-1">
                  <Label htmlFor="bulk-deck">Baralho de destino</Label>
                  <Input id="bulk-deck" value={bulkDeck} onChange={(e) => setBulkDeck(e.target.value)} placeholder="Geral" list="decks-list-memoria" />
                </div>
                <Button type="button" variant="secondary" onClick={createFromNotes}>
                  <Sparkles aria-hidden /> Criar cards das notas
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Estatísticas</CardTitle>
              <CardDescription>Visão geral da sua memória.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-lg border p-3">
                  <p className="text-xs text-muted-foreground">Total</p>
                  <p className="text-xl font-bold">{cards.length}</p>
                </div>
                <div className="rounded-lg border p-3">
                  <p className="text-xs text-muted-foreground">Devidos hoje</p>
                  <p className="text-xl font-bold">{stats.dueToday}</p>
                </div>
                <div className="rounded-lg border p-3">
                  <p className="text-xs text-muted-foreground">Acerto geral</p>
                  <p className="text-xl font-bold">{stats.rate}%</p>
                </div>
              </div>
              <p className="text-sm text-muted-foreground">
                {stats.correctReviews} acerto(s) em {stats.totalReviews} revisão(ões)
                {stats.overdue > 0 ? ` • ${stats.overdue} atrasado(s)` : ""}.
              </p>
              <div>
                <p className="mb-2 text-sm font-semibold">Próximos 7 dias</p>
                <ul className="space-y-2">
                  {stats.next7.map((d) => (
                    <li key={d.date} className="flex items-center gap-2 text-sm">
                      <span className="w-16 shrink-0 capitalize">{d.label}</span>
                      <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full bg-violet-500 transition-all"
                          style={{ width: `${Math.round((d.count / maxNext7) * 100)}%` }}
                        />
                      </div>
                      <span className="w-8 shrink-0 text-right font-mono">{d.count}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Layers className="size-5" aria-hidden /> Baralhos
              </CardTitle>
              <CardDescription>Contagem de cards por baralho.</CardDescription>
            </CardHeader>
            <CardContent>
              {decks.length === 0 ? (
                <p className="text-sm text-muted-foreground">Nenhum baralho ainda. Crie seu primeiro flashcard.</p>
              ) : (
                <ul className="space-y-2">
                  {decks.map(([name, count]) => (
                    <li key={name}>
                      <button
                        type="button"
                        className="flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left text-sm transition-colors hover:bg-muted/60"
                        onClick={() => setFilterDeck((prev) => (prev === name ? "__all__" : name))}
                        aria-pressed={filterDeck === name}
                      >
                        <span className="truncate font-medium">{name}</span>
                        <Badge variant={filterDeck === name ? "default" : "secondary"}>{count}</Badge>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Todos os cards */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle>Todos os cards</CardTitle>
              <CardDescription>
                {filteredCards.length} card(s)
                {filterDeck !== "__all__" ? ` no baralho "${filterDeck}"` : ""}. Clique num baralho acima para filtrar.
              </CardDescription>
            </div>
            <Select value={filterDeck} onValueChange={setFilterDeck}>
              <SelectTrigger className="w-52" aria-label="Filtrar por baralho">
                <SelectValue placeholder="Todos os baralhos" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__all__">Todos os baralhos</SelectItem>
                {decks.map(([name]) => (
                  <SelectItem key={name} value={name}>
                    {name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          {filteredCards.length === 0 ? (
            <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
              Nenhum card aqui ainda. Crie um flashcard ou importe das suas notas.
            </p>
          ) : (
            <ul className="divide-y">
              {filteredCards.map((c) => (
                <li key={c.id} className="flex items-start justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{c.front}</p>
                    <p className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">{c.back}</p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      <Badge variant="secondary">{c.deck || "Geral"}</Badge>
                      <Badge variant="outline">vence {fmtDatePt(c.due)}</Badge>
                      <Badge variant="outline">intervalo {c.interval || 0}d</Badge>
                      <Badge variant="outline">{c.difficulty || difficultyFrom(c.interval || 0, c.reps || 0)}</Badge>
                      <Badge variant="outline">
                        {c.correct || 0}/{c.total || 0} acertos
                      </Badge>
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="shrink-0 text-muted-foreground hover:text-destructive"
                    onClick={() => deleteCard(c.id)}
                    aria-label={`Excluir card: ${c.front.slice(0, 40)}`}
                  >
                    <Trash2 aria-hidden />
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
