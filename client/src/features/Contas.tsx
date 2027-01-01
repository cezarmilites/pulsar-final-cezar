import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { usePulsa } from "@/lib/store";
import { localDate, summarizeBills, summarizeFinance, dreamProgress, uid, type BillItem } from "@shared/pulsa";
import { motion } from "framer-motion";
import { AlertTriangle, CalendarClock, Check, PiggyBank, Pencil, Plus, Sparkles, Target, Trash2, TrendingUp, Wallet, X } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

const BRL = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const EMOJIS = ["🧾", "💡", "📶", "🏠", "🚗", "🛒", "🎓", "💳", "🏥", "🎮", "✈️", "🐾"];
const CATEGORIES = ["Moradia", "Contas da casa", "Transporte", "Alimentação", "Estudos", "Saúde", "Lazer", "Sonho", "Meta", "Outros"];
const STATUSES: { value: BillItem["status"]; label: string }[] = [
  { value: "pendente", label: "Pendente" },
  { value: "pago", label: "Pago" },
  { value: "atrasado", label: "Atrasado" },
];
const KINDS: { value: NonNullable<BillItem["kind"]>; label: string }[] = [
  { value: "conta", label: "Conta" },
  { value: "sonho", label: "Sonho" },
  { value: "meta", label: "Meta" },
];

const emptyForm = { name: "", amount: "", due: localDate(), status: "pendente" as BillItem["status"], category: "Outros", recurring: false, emoji: "🧾", notes: "", kind: "conta" as NonNullable<BillItem["kind"]>, target: "", saved: "" };

function fmtDate(d: string) {
  if (!d) return "sem data";
  return new Date(d + "T12:00:00").toLocaleDateString("pt-BR", { day: "2-digit", month: "short" });
}

export default function Contas() {
  const { state, update, addXp } = usePulsa();
  const today = localDate();
  const allBills = state.bills ?? [];
  const bills = useMemo(() => [...allBills.filter((b) => (b.kind ?? "conta") === "conta")].sort((a, b) => (a.due || "9999").localeCompare(b.due || "9999")), [allBills]);
  const dreams = useMemo(() => allBills.filter((b) => (b.kind ?? "conta") !== "conta"), [allBills]);
  const sum = useMemo(() => summarizeBills(bills, today), [bills, today]);
  const fin = useMemo(() => summarizeFinance(allBills, state.finance, today), [allBills, state.finance, today]);
  const [incomeInput, setIncomeInput] = useState("");
  const [goalInput, setGoalInput] = useState("");

  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);

  const save = () => {
    const amount = Number(form.amount.replace(",", "."));
    const isDream = form.kind !== "conta";
    const target = Number(form.target.replace(",", ".")) || 0;
    const saved = Number(form.saved.replace(",", ".")) || 0;
    if (!form.name.trim()) {
      toast.error("Coloque o nome.");
      return;
    }
    if (!isDream && (!Number.isFinite(amount) || amount <= 0)) {
      toast.error("Coloque um valor maior que zero para a conta.");
      return;
    }
    const data = {
      name: form.name.trim(),
      amount: isDream ? 0 : amount,
      due: form.due,
      status: form.status,
      category: form.category,
      recurring: form.recurring,
      emoji: form.emoji,
      notes: form.notes.trim(),
      kind: form.kind,
      target: isDream ? target : 0,
      saved: isDream ? saved : 0,
    };
    if (editingId) {
      update((s) => ({ ...s, bills: (s.bills ?? []).map((b) => (b.id === editingId ? { ...b, ...data } : b)) }));
      toast.success(isDream ? "Sonho/meta atualizado." : "Conta atualizada.");
    } else {
      update((s) => ({ ...s, bills: [...(s.bills ?? []), { id: uid(), ...data }] }));
      toast.success(isDream ? "Sonho/meta adicionado ao mural!" : "Conta adicionada.");
    }
    setForm(emptyForm);
    setEditingId(null);
  };

  const setStatus = (bill: BillItem, status: BillItem["status"]) => {
    update((s) => ({ ...s, bills: (s.bills ?? []).map((b) => (b.id === bill.id ? { ...b, status } : b)) }));
    if (status === "pago" && bill.status !== "pago") {
      addXp(5);
      toast.success(`"${bill.name}" paga. +5 XP`);
    } else {
      toast.success("Status atualizado.");
    }
  };

  const saveFinance = () => {
    const income = Number((incomeInput || String(fin.monthlyIncome)).replace(",", "."));
    const goal = Number((goalInput || String(fin.incomeGoal)).replace(",", "."));
    if (!Number.isFinite(income) || income < 0 || !Number.isFinite(goal) || goal <= 0) {
      toast.error("Confira a renda e a meta de renda.");
      return;
    }
    update((s) => ({ ...s, finance: { incomeGoal: goal, monthlyIncome: income } }));
    toast.success("Renda atualizada. Seu mural recalculou na hora!");
  };

  const bumpSaved = (dream: BillItem, delta: number) => {
    const next = Math.max(0, (Number(dream.saved) || 0) + delta);
    update((s) => ({ ...s, bills: (s.bills ?? []).map((b) => (b.id === dream.id ? { ...b, saved: next } : b)) }));
    if (delta > 0) { addXp(3); toast.success(`+${BRL.format(delta)} no sonho "${dream.name}". +3 XP`); }
  };

  const remove = (id: string) => {
    update((s) => ({ ...s, bills: (s.bills ?? []).filter((b) => b.id !== id) }));
    toast.success("Item removido.");
  };

  const startEdit = (bill: BillItem) => {
    setEditingId(bill.id);
    setForm({
      name: bill.name, amount: bill.amount ? String(bill.amount) : "", due: bill.due || localDate(), status: bill.status,
      category: bill.category, recurring: bill.recurring, emoji: bill.emoji, notes: bill.notes,
      kind: (bill.kind ?? "conta") as NonNullable<BillItem["kind"]>, target: bill.target ? String(bill.target) : "", saved: bill.saved ? String(bill.saved) : "",
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const statusStyle = (b: BillItem) => {
    if (b.status === "pago") return "border-emerald-400/30 bg-emerald-400/[0.07]";
    if (b.status === "atrasado" || b.due < today) return "border-rose-400/40 bg-rose-400/[0.08]";
    return "border-white/10 bg-white/[0.03]";
  };

  return (
    <div className="space-y-6">
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-300">Mural dos Sonhos 2027–2030 · seu dinheiro sob comando</p>
        <h1 className="mt-1 font-display text-3xl font-bold text-white">Contas</h1>
        <p className="mt-1 max-w-xl text-sm text-slate-400">
          Adaptado à sua planilha: renda alvo, faculdade, sonhos e metas — com as contas do dia a dia no mesmo painel. Pagar conta rende +5 XP, guardar pro sonho rende +3 XP.
        </p>
      </motion.div>

      <motion.section initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08 }} className="rounded-3xl border border-violet-300/25 bg-gradient-to-br from-violet-500/[0.16] via-[#17122e]/90 to-emerald-400/[0.10] p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-violet-200"><Sparkles className="h-4 w-4" /> Liberdade financeira</p>
            <p className="mt-1 font-display text-xl font-bold text-white">Alvo de renda: {BRL.format(fin.incomeGoal)}/mês</p>
            <p className="max-w-lg text-sm text-slate-400">Para sustentar a faculdade de R$ 780 sem estrangular o orçamento — e construir reserva antes de assumir novos custos.</p>
          </div>
          <div className="text-right">
            <p className="text-3xl font-bold text-white">{BRL.format(fin.monthlyIncome)}</p>
            <p className="text-xs text-slate-400">renda este mês · {fin.incomePct}% do alvo</p>
          </div>
        </div>
        <div className="mt-4 h-3 overflow-hidden rounded-full bg-white/10">
          <motion.div className="h-full rounded-full bg-gradient-to-r from-violet-400 via-fuchsia-400 to-emerald-300" animate={{ width: `${fin.incomePct}%` }} transition={{ type: "spring", stiffness: 60, damping: 18 }} />
        </div>
        <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm">
          <span className="text-slate-300">Faltam <strong className="text-white">{BRL.format(fin.incomeGap)}</strong> para o alvo</span>
          <span className="text-slate-300">Sobra após contas pendentes: <strong className={fin.freeAfterBills >= 0 ? "text-emerald-300" : "text-rose-300"}>{BRL.format(fin.freeAfterBills)}</strong></span>
          <span className="text-slate-300">Sonhos: <strong className="text-white">{BRL.format(fin.dreamsSaved)}</strong> de {BRL.format(fin.dreamsTotal)} ({fin.dreamsPct}%)</span>
        </div>
        <div className="mt-4 flex flex-wrap items-end gap-2">
          <div className="space-y-1">
            <Label htmlFor="fin-income">Sua renda este mês (R$)</Label>
            <Input id="fin-income" type="number" min="0" step="0.01" inputMode="decimal" placeholder={String(fin.monthlyIncome)} value={incomeInput} onChange={(e) => setIncomeInput(e.target.value)} className="w-44" />
          </div>
          <div className="space-y-1">
            <Label htmlFor="fin-goal">Meta de renda (R$)</Label>
            <Input id="fin-goal" type="number" min="0" step="0.01" inputMode="decimal" placeholder={String(fin.incomeGoal)} value={goalInput} onChange={(e) => setGoalInput(e.target.value)} className="w-44" />
          </div>
          <Button type="button" onClick={saveFinance} className="bg-emerald-400 font-semibold text-[#07130c] hover:bg-emerald-300"><TrendingUp className="mr-1 h-4 w-4" /> Atualizar renda</Button>
        </div>
      </motion.section>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="border-white/10 bg-[#12101f]/80">
          <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm text-slate-300"><Wallet className="h-4 w-4 text-violet-300" /> A pagar</CardTitle></CardHeader>
          <CardContent><p className="text-2xl font-bold text-white">{BRL.format(sum.pendenteTotal)}</p><p className="text-xs text-slate-500">contas pendentes e atrasadas</p></CardContent>
        </Card>
        <Card className="border-rose-400/30 bg-rose-400/[0.06]">
          <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm text-rose-200"><AlertTriangle className="h-4 w-4" /> Atrasadas</CardTitle></CardHeader>
          <CardContent><p className="text-2xl font-bold text-rose-200">{BRL.format(sum.atrasadoTotal)}</p><p className="text-xs text-rose-300/70">{sum.atrasadas} {sum.atrasadas === 1 ? "conta vencida" : "contas vencidas"}</p></CardContent>
        </Card>
        <Card className="border-emerald-400/30 bg-emerald-400/[0.06]">
          <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm text-emerald-200"><Check className="h-4 w-4" /> Pago no mês</CardTitle></CardHeader>
          <CardContent><p className="text-2xl font-bold text-emerald-200">{BRL.format(sum.pagoMesTotal)}</p><p className="text-xs text-emerald-300/70">vencimento neste mês</p></CardContent>
        </Card>
        <Card className="border-white/10 bg-[#12101f]/80">
          <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm text-slate-300"><CalendarClock className="h-4 w-4 text-cyan-300" /> Próximo vencimento</CardTitle></CardHeader>
          <CardContent>
            {sum.proxima ? (
              <><p className="truncate text-xl font-bold text-white">{sum.proxima.emoji} {sum.proxima.name}</p><p className="text-xs text-slate-400">{BRL.format(sum.proxima.amount)} · {fmtDate(sum.proxima.due)}</p></>
            ) : (
              <p className="text-sm text-slate-400">Nada pendente. 🎉</p>
            )}
          </CardContent>
        </Card>
      </div>

      <section className="space-y-3">
        <h2 className="flex items-center gap-2 font-display text-xl font-bold text-white"><Target className="h-5 w-5 text-fuchsia-300" /> Mural dos Sonhos & Metas</h2>
        {dreams.length === 0 && (
          <div className="rounded-2xl border border-dashed border-white/15 p-5 text-center text-sm text-slate-400">Nenhum sonho ainda. Adicione no formulário com o tipo “Sonho” ou “Meta”.</div>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          {dreams.map((d, idx) => {
            const pct = dreamProgress(d);
            return (
              <motion.div key={d.id} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: idx * 0.07 }} whileHover={{ y: -3 }} className="rounded-3xl border border-fuchsia-300/20 bg-gradient-to-br from-fuchsia-400/[0.08] to-violet-500/[0.06] p-4">
                <div className="flex items-start gap-3">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/[0.08] text-2xl" aria-hidden="true">{d.emoji}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-white">{d.name}</p>
                    <p className="text-xs uppercase tracking-wider text-fuchsia-300">{d.kind === "meta" ? "Meta" : "Sonho"} · {d.category}</p>
                    {d.notes && <p className="mt-1 text-xs leading-relaxed text-slate-400">{d.notes}</p>}
                  </div>
                  <Button type="button" size="icon" variant="ghost" onClick={() => startEdit(d)} aria-label={`Editar ${d.name}`} className="text-slate-300 hover:text-white"><Pencil className="h-4 w-4" /></Button>
                  <Button type="button" size="icon" variant="ghost" onClick={() => remove(d.id)} aria-label={`Excluir ${d.name}`} className="text-slate-400 hover:text-rose-300"><Trash2 className="h-4 w-4" /></Button>
                </div>
                <div className="mt-3 flex items-end justify-between gap-2">
                  <p className="text-sm text-slate-300"><strong className="text-white">{BRL.format(Number(d.saved) || 0)}</strong> guardados de {BRL.format(Number(d.target) || 0)}</p>
                  <span className="font-mono text-sm font-bold text-emerald-300">{pct}%</span>
                </div>
                <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-white/10">
                  <motion.div className="h-full rounded-full bg-gradient-to-r from-fuchsia-400 to-emerald-300" animate={{ width: `${pct}%` }} transition={{ type: "spring", stiffness: 70, damping: 18 }} />
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {[10, 50, 100, 200].map((v) => (
                    <Button key={v} type="button" size="sm" variant="outline" onClick={() => bumpSaved(d, v)} className="border-emerald-300/30 text-emerald-200 hover:bg-emerald-400/10">+R$ {v}</Button>
                  ))}
                  <Button type="button" size="sm" variant="ghost" onClick={() => bumpSaved(d, -10)} aria-label={`Tirar 10 reais de ${d.name}`} className="text-slate-400">−10</Button>
                </div>
              </motion.div>
            );
          })}
        </div>
        <p className="rounded-2xl border border-white/10 bg-white/[0.03] p-3 text-xs leading-relaxed text-slate-400">
          <PiggyBank className="mr-1 inline h-4 w-4 text-emerald-300" aria-hidden="true" />
          “Dinheiro compra opções; disciplina compra liberdade.” Cada +R$ que você guarda aqui aproxima o sonho — e rende +3 XP.
        </p>
      </section>

      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <Card className="border-white/10 bg-[#12101f]/80 backdrop-blur">
          <CardHeader><CardTitle className="text-white">Suas contas</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {bills.length === 0 && (
              <div className="rounded-xl border border-dashed border-white/15 p-6 text-center text-sm text-slate-400">
                Nenhuma conta ainda. Adicione a primeira no formulário — nome, valor e vencimento.
              </div>
            )}
            {bills.map((bill, idx) => (
              <motion.div
                key={bill.id}
                initial={{ opacity: 0, x: -16 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: idx * 0.05 }}
                className={`flex flex-wrap items-center gap-3 rounded-2xl border p-3 ${statusStyle(bill)}`}
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/[0.07] text-xl" aria-hidden="true">{bill.emoji}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-white">{bill.name} {bill.recurring && <span className="ml-1 rounded-full bg-violet-400/20 px-1.5 py-0.5 text-[10px] font-semibold text-violet-200">todo mês</span>}</p>
                  <p className="text-xs text-slate-400">{bill.category} · vence {fmtDate(bill.due)}{bill.due < today && bill.status !== "pago" ? " · vencida" : ""}</p>
                  {bill.notes && <p className="truncate text-xs text-slate-500">{bill.notes}</p>}
                </div>
                <p className="font-mono font-bold text-white">{BRL.format(bill.amount)}</p>
                <Select value={bill.status} onValueChange={(v) => setStatus(bill, v as BillItem["status"])}>
                  <SelectTrigger className="w-[8.5rem]" aria-label={`Status de ${bill.name}`}><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {STATUSES.map((st) => <SelectItem key={st.value} value={st.value}>{st.label}</SelectItem>)}
                  </SelectContent>
                </Select>
                <Button type="button" size="icon" variant="ghost" onClick={() => startEdit(bill)} aria-label={`Editar ${bill.name}`} className="text-slate-300 hover:text-white"><Pencil className="h-4 w-4" /></Button>
                <Button type="button" size="icon" variant="ghost" onClick={() => remove(bill.id)} aria-label={`Excluir ${bill.name}`} className="text-slate-400 hover:text-rose-300"><Trash2 className="h-4 w-4" /></Button>
              </motion.div>
            ))}
          </CardContent>
        </Card>

        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.12 }}>
          <Card className="border-white/10 bg-[#12101f]/80 backdrop-blur">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-white">
                {editingId ? <Pencil className="h-5 w-5 text-violet-300" /> : <Plus className="h-5 w-5 text-emerald-300" />}
                {editingId ? "Editar item" : "Novo item"}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <Label>Tipo</Label>
                <div className="flex gap-1.5" role="radiogroup" aria-label="Tipo do item">
                  {KINDS.map((k) => (
                    <button key={k.value} type="button" role="radio" aria-checked={form.kind === k.value} onClick={() => setForm({ ...form, kind: k.value })}
                      className={`flex-1 rounded-full px-3 py-2 text-sm font-medium transition active:scale-95 ${form.kind === k.value ? "bg-emerald-400 text-[#07130c]" : "bg-white/[0.06] text-slate-200 hover:bg-white/10"}`}>
                      {k.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ct-name">Nome</Label>
                <Input id="ct-name" placeholder={form.kind === "conta" ? "Ex.: Faculdade, aluguel, internet..." : "Ex.: Viajar para a Espanha, reserva..."} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </div>
              {form.kind === "conta" ? (
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="ct-amount">Valor (R$)</Label>
                    <Input id="ct-amount" type="number" min="0" step="0.01" inputMode="decimal" placeholder="0,00" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="ct-due">Vencimento</Label>
                    <Input id="ct-due" type="date" value={form.due} onChange={(e) => setForm({ ...form, due: e.target.value })} />
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="ct-target">Objetivo (R$)</Label>
                    <Input id="ct-target" type="number" min="0" step="0.01" inputMode="decimal" placeholder="0,00" value={form.target} onChange={(e) => setForm({ ...form, target: e.target.value })} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="ct-saved">Já guardado (R$)</Label>
                    <Input id="ct-saved" type="number" min="0" step="0.01" inputMode="decimal" placeholder="0,00" value={form.saved} onChange={(e) => setForm({ ...form, saved: e.target.value })} />
                  </div>
                </div>
              )}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Status</Label>
                  <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v as BillItem["status"] })}>
                    <SelectTrigger className="w-full" aria-label="Status da conta"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {STATUSES.map((st) => <SelectItem key={st.value} value={st.value}>{st.label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Categoria</Label>
                  <Select value={form.category} onValueChange={(v) => setForm({ ...form, category: v })}>
                    <SelectTrigger className="w-full" aria-label="Categoria da conta"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {CATEGORIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>Emoji da conta</Label>
                <div className="flex flex-wrap gap-1.5">
                  {EMOJIS.map((e) => (
                    <button key={e} type="button" onClick={() => setForm({ ...form, emoji: e })} aria-label={`Emoji ${e}`}
                      className={`flex h-10 w-10 items-center justify-center rounded-full text-lg transition ${form.emoji === e ? "bg-emerald-400" : "bg-white/[0.06] hover:bg-white/10"}`}>{e}</button>
                  ))}
                </div>
              </div>
              {form.kind === "conta" && (
                <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-300">
                  <input type="checkbox" checked={form.recurring} onChange={(e) => setForm({ ...form, recurring: e.target.checked })} className="h-4 w-4 accent-emerald-400" />
                  Repete todo mês
                </label>
              )}
              <div className="space-y-1.5">
                <Label htmlFor="ct-notes">Observação (opcional)</Label>
                <Input id="ct-notes" placeholder="Detalhe ou lembrete..." value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
              </div>
              <div className="flex gap-2">
                <Button type="button" onClick={save} className="flex-1 bg-emerald-400 font-semibold text-[#07130c] hover:bg-emerald-300">
                  {editingId ? "Salvar alterações" : form.kind === "conta" ? "Adicionar conta" : "Adicionar ao mural"}
                </Button>
                {editingId && (
                  <Button type="button" variant="outline" onClick={() => { setEditingId(null); setForm(emptyForm); }}>
                    <X className="mr-1 h-4 w-4" /> Cancelar
                  </Button>
                )}
              </div>
              <p className="rounded-xl bg-violet-400/10 p-3 text-xs leading-relaxed text-violet-200">
                Adaptado à sua planilha “Mural dos Sonhos 2027–2030”: renda alvo de R$ 1.570, faculdade de R$ 780 e seus sonhos com progresso guardado.
              </p>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </div>
  );
}
