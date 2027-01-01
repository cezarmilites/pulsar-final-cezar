import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Droplets, HeartPulse, Minus, Plus, Target, Trash2, Undo2 } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { usePulsa } from "@/lib/store";
import {
  addDays, energyEstimate, localDate, uid, waterEstimate,
  type Goal, type PulsaState,
} from "@shared/pulsa";

const ACTIVITIES = [
  { v: "1.2", label: "1,2 — Sedentário (quase sem exercício)" },
  { v: "1.375", label: "1,375 — Leve (1–3 dias/semana)" },
  { v: "1.55", label: "1,55 — Moderado (3–5 dias/semana)" },
  { v: "1.725", label: "1,725 — Intenso (6–7 dias/semana)" },
  { v: "1.9", label: "1,9 — Muito intenso (atleta / trabalho físico)" },
];

function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      {children}
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}

export default function Vida() {
  const { state, update, addXp } = usePulsa() as any;
  const s = state as PulsaState;
  const today = localDate();

  // --- Perfil / energia ---
  const [form, setForm] = useState(() => ({ ...s.profile }));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const estimate = useMemo(
    () => energyEstimate({ age: Number(form.age), height: Number(form.height), weight: Number(form.weight), sex: form.sex, activity: Number(form.activity), deficit: Number(form.deficit) || 0 }),
    [form]
  );

  function saveProfile() {
    const e: Record<string, string> = {};
    if (!form.name?.trim()) e.name = "Informe seu nome.";
    const age = Number(form.age), height = Number(form.height), weight = Number(form.weight);
    const deficit = Number(form.deficit) || 0;
    if (!Number.isFinite(age) || age < 18 || age > 100) e.age = "Idade entre 18 e 100 anos.";
    if (!Number.isFinite(height) || height < 100 || height > 250) e.height = "Altura entre 100 e 250 cm.";
    if (!Number.isFinite(weight) || weight < 30 || weight > 350) e.weight = "Peso entre 30 e 350 kg.";
    if (deficit < 0 || deficit > 500) e.deficit = "Déficit entre 0 e 500 kcal (opcional).";
    setErrors(e);
    if (Object.keys(e).length) { toast.error("Confira os campos destacados."); return; }
    update((prev: PulsaState) => ({
      ...prev,
      profile: { ...prev.profile, name: form.name.trim(), age, height, weight, sex: form.sex, activity: Number(form.activity), deficit },
    }));
    toast.success("Perfil salvo.");
  }

  // --- Hidratação ---
  const waterToday = s.water?.[today] ?? 0;
  const waterGoal = s.profile?.waterGoal || 0;
  const waterPct = waterGoal ? Math.min(100, Math.round((waterToday / waterGoal) * 100)) : 0;
  const suggestion = waterEstimate(Number(s.profile?.weight), Number(s.profile?.waterMlPerKg || 30));
  const [customMl, setCustomMl] = useState("");
  const [removeMl, setRemoveMl] = useState("");

  const historyToday = (s.waterHistory ?? []).filter((h) => h.date === today).slice().sort((a, b) => a.ts - b.ts);
  const last7 = useMemo(() => Array.from({ length: 7 }, (_, i) => {
    const date = addDays(today, i - 6);
    return { date, ml: s.water?.[date] ?? 0, label: new Date(date + "T12:00:00").toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit" }) };
  }), [s.water, today]);

  function registerWater(ml: number) {
    if (!Number.isFinite(ml) || ml <= 0) { toast.error("Informe uma quantidade válida em ml."); return; }
    const ts = Date.now();
    update((prev: PulsaState) => ({
      ...prev,
      water: { ...prev.water, [today]: (prev.water?.[today] ?? 0) + ml },
      waterHistory: [...(prev.waterHistory ?? []), { id: uid(), date: today, ml, ts }],
      lastWaterUndo: ts,
    }));
    addXp(2);
    toast.success(`+${ml} ml registrados. +2 XP`);
  }

  function removeWater(ml: number) {
    if (!Number.isFinite(ml) || ml <= 0) { toast.error("Informe quanto retirar em ml."); return; }
    const current = s.water?.[today] ?? 0;
    const removed = Math.min(ml, current);
    update((prev: PulsaState) => ({
      ...prev,
      water: { ...prev.water, [today]: Math.max(0, current - removed) },
    }));
    toast.success(`${removed} ml retirados.`);
  }

  function undoWater() {
    const ts = s.lastWaterUndo;
    if (!ts) { toast.error("Nada para desfazer."); return; }
    const entry = (s.waterHistory ?? []).find((h) => h.ts === ts);
    if (!entry) { toast.error("O último registro não foi encontrado."); return; }
    update((prev: PulsaState) => {
      const history = (prev.waterHistory ?? []).filter((h) => h.ts !== ts);
      const dayKey = entry.date;
      return {
        ...prev,
        waterHistory: history,
        water: { ...prev.water, [dayKey]: Math.max(0, (prev.water?.[dayKey] ?? 0) - entry.ml) },
        lastWaterUndo: null,
      };
    });
    toast.success("Último registro desfeito.");
  }

  function removeHistoryItem(id: string) {
    const entry = (s.waterHistory ?? []).find((h) => h.id === id);
    if (!entry) return;
    update((prev: PulsaState) => ({
      ...prev,
      waterHistory: (prev.waterHistory ?? []).filter((h) => h.id !== id),
      water: { ...prev.water, [entry.date]: Math.max(0, (prev.water?.[entry.date] ?? 0) - entry.ml) },
    }));
    toast.success("Registro removido.");
  }

  function saveWaterSettings(mlPerKg: number, goal: number) {
    update((prev: PulsaState) => ({ ...prev, profile: { ...prev.profile, waterMlPerKg: mlPerKg, waterGoal: goal } }));
  }

  // --- Metas ---
  const [goalForm, setGoalForm] = useState({ title: "", kind: "semanal" as Goal["kind"], target: "", unit: "", current: "" });
  const [editingGoalId, setEditingGoalId] = useState<string | null>(null);
  const [stepText, setStepText] = useState<Record<string, string>>({});

  function saveGoal() {
    const title = goalForm.title.trim();
    const target = Number(goalForm.target);
    if (!title) { toast.error("Dê um título à meta."); return; }
    if (!Number.isFinite(target) || target <= 0) { toast.error("Meta numérica deve ser maior que zero."); return; }
    if (editingGoalId) {
      update((prev: PulsaState) => ({
        ...prev,
        goals: prev.goals.map((g) => g.id === editingGoalId ? { ...g, title, kind: goalForm.kind, target, unit: goalForm.unit.trim(), current: Number(goalForm.current) || 0 } : g),
      }));
      toast.success("Meta atualizada.");
    } else {
      const goal: Goal = { id: uid(), title, kind: goalForm.kind, target, unit: goalForm.unit.trim(), current: Number(goalForm.current) || 0, steps: [] };
      update((prev: PulsaState) => ({ ...prev, goals: [...prev.goals, goal] }));
      toast.success("Meta criada.");
    }
    setGoalForm({ title: "", kind: "semanal", target: "", unit: "", current: "" });
    setEditingGoalId(null);
  }

  function patchGoal(id: string, patch: Partial<Goal>) {
    update((prev: PulsaState) => ({ ...prev, goals: prev.goals.map((g) => g.id === id ? { ...g, ...patch } : g) }));
  }

  const goalPct = (g: Goal) => g.target ? Math.min(100, Math.round((g.current / g.target) * 100)) : 0;

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 p-4 sm:p-6">
      <header>
        <h1 className="flex items-center gap-2 text-3xl font-bold tracking-tight"><HeartPulse className="size-8 text-violet-500" /> Vida &amp; saúde</h1>
        <p className="text-sm text-muted-foreground">Energia, hidratação e metas — planejamento pessoal, sem promessas milagrosas.</p>
      </header>

      <section className="grid gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Seu perfil</CardTitle>
            <CardDescription>Dados usados na estimativa de energia (fórmula de Mifflin–St Jeor).</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Nome" error={errors.name}>
                <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Seu nome" />
              </Field>
              <Field label="Idade (anos)" error={errors.age}>
                <Input type="number" min={18} max={100} value={form.age} onChange={(e) => setForm({ ...form, age: Number(e.target.value) })} />
              </Field>
              <Field label="Altura (cm)" error={errors.height}>
                <Input type="number" min={100} max={250} value={form.height} onChange={(e) => setForm({ ...form, height: Number(e.target.value) })} />
              </Field>
              <Field label="Peso (kg)" error={errors.weight}>
                <Input type="number" min={30} max={350} step="0.1" value={form.weight} onChange={(e) => setForm({ ...form, weight: Number(e.target.value) })} />
              </Field>
              <Field label="Sexo (fórmula)">
                <Select value={form.sex} onValueChange={(v) => setForm({ ...form, sex: v as "male" | "female" })}>
                  <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="male">Masculino</SelectItem>
                    <SelectItem value="female">Feminino</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Nível de atividade">
                <Select value={String(form.activity)} onValueChange={(v) => setForm({ ...form, activity: Number(v) })}>
                  <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {ACTIVITIES.map((a) => <SelectItem key={a.v} value={a.v}>{a.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Déficit para emagrecer (kcal/dia, opcional)" error={errors.deficit}>
                <Input type="number" min={0} max={500} value={form.deficit} onChange={(e) => setForm({ ...form, deficit: Number(e.target.value) })} placeholder="0" />
              </Field>
            </div>
            <Button onClick={saveProfile}>Salvar perfil</Button>

            {estimate ? (
              <div className="grid gap-3 rounded-lg border bg-muted/40 p-4 text-sm sm:grid-cols-3">
                <div><p className="text-muted-foreground">Gasto basal</p><p className="text-xl font-bold">{estimate.basal} kcal/dia</p></div>
                <div><p className="text-muted-foreground">Gasto diário total</p><p className="text-xl font-bold">{estimate.daily} kcal/dia</p></div>
                <div><p className="text-muted-foreground">Meta estimada</p><p className="text-xl font-bold">{estimate.target ? `${estimate.target} kcal/dia` : "—"}</p></div>
              </div>
            ) : (
              <p className="rounded-lg border border-destructive/40 p-3 text-sm text-destructive">Valores fora da faixa válida — ajuste idade, altura, peso ou atividade para ver a estimativa.</p>
            )}
            <p className="text-xs leading-relaxed text-muted-foreground">
              Como ler: o <strong>gasto basal</strong> é a energia que o corpo usa em repouso total; o <strong>total diário</strong> inclui a atividade.
              A fórmula estima médias populacionais — ela não mede o seu gasto real. A meta de emagrecimento (déficit) é individualizada:
              para emagrecer com segurança, acompanhe com um profissional de saúde.
            </p>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Droplets className="size-5 text-cyan-500" /> Hidratação</CardTitle>
            <CardDescription>
              Sugestão de planejamento: <strong>{suggestion ? `${suggestion} ml` : "—"}</strong> ({s.profile?.waterMlPerKg || 30} ml/kg) — ajuste como quiser; a meta é independente.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-end gap-4">
              <div className="relative h-44 w-28 shrink-0 overflow-hidden rounded-b-3xl rounded-t-lg border bg-muted/40" aria-label={`Reservatório: ${waterToday} de ${waterGoal} ml`}>
                <div className="absolute inset-x-0 bottom-0 bg-cyan-400/70 transition-all duration-700" style={{ height: `${waterPct}%` }}>
                  <div className="absolute inset-x-0 top-0 h-2 animate-pulse rounded-full bg-cyan-300/80" />
                  {[18, 46, 72].map((left, i) => (
                    <span key={i} className="absolute bottom-2 size-1.5 animate-bounce rounded-full bg-white/70" style={{ left: `${left}%`, animationDelay: `${i * 0.35}s` }} />
                  ))}
                </div>
                <span className="absolute inset-0 flex items-center justify-center text-center text-sm font-bold">{waterToday}<br />ml</span>
              </div>
              <div className="space-y-1 text-sm">
                <p className="text-2xl font-bold">{waterPct}%</p>
                <p className="text-muted-foreground">da meta de {waterGoal} ml{waterGoal > waterToday ? ` · faltam ${waterGoal - waterToday} ml` : " · meta atingida 🎉"}</p>
                <Progress value={waterPct} className="w-36" />
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {[100, 200, 250, 500].map((ml) => (
                <Button key={ml} size="sm" onClick={() => registerWater(ml)}>+{ml} ml</Button>
              ))}
              <Button size="sm" variant="outline" onClick={undoWater} disabled={!s.lastWaterUndo} className="gap-1"><Undo2 className="size-4" /> Desfazer</Button>
            </div>

            <div className="flex flex-wrap items-end gap-2">
              <div className="space-y-1"><Label>Personalizado (ml)</Label><Input type="number" className="w-28" value={customMl} onChange={(e) => setCustomMl(e.target.value)} placeholder="ex.: 350" /></div>
              <Button size="sm" variant="secondary" onClick={() => { registerWater(Number(customMl)); setCustomMl(""); }}>Adicionar</Button>
              <div className="space-y-1"><Label>Retirar (ml)</Label><Input type="number" className="w-28" value={removeMl} onChange={(e) => setRemoveMl(e.target.value)} placeholder="ex.: 100" /></div>
              <Button size="sm" variant="outline" onClick={() => { removeWater(Number(removeMl)); setRemoveMl(""); }}>Retirar</Button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={`Fator ml/kg (${s.profile?.waterMlPerKg || 30})`}>
                <Input type="number" min={20} max={40} defaultValue={s.profile?.waterMlPerKg || 30} key={s.profile?.waterMlPerKg}
                  onBlur={(e) => { const v = Number(e.target.value); if (v >= 20 && v <= 40) saveWaterSettings(v, waterGoal); else toast.error("Use entre 20 e 40 ml/kg."); }} />
              </Field>
              <Field label="Meta diária (ml)">
                <Input type="number" min={0} step={50} defaultValue={waterGoal} key={waterGoal}
                  onBlur={(e) => { const v = Number(e.target.value); if (Number.isFinite(v) && v >= 0) saveWaterSettings(Number(s.profile?.waterMlPerKg || 30), v); else toast.error("Meta inválida."); }} />
              </Field>
            </div>
            {suggestion !== null && (
              <Button size="sm" variant="ghost" onClick={() => { saveWaterSettings(Number(s.profile?.waterMlPerKg || 30), suggestion); toast.success(`Meta ajustada para a sugestão: ${suggestion} ml`); }}>
                Usar sugestão ({suggestion} ml) como meta
              </Button>
            )}

            <div>
              <p className="mb-1 text-sm font-medium">Hoje — registros</p>
              {historyToday.length === 0 && <p className="text-sm text-muted-foreground">Nenhum registro hoje ainda.</p>}
              <ul className="space-y-1 text-sm">
                {historyToday.map((h) => (
                  <li key={h.id} className="flex items-center justify-between rounded border px-2 py-1">
                    <span>{new Date(h.ts).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })} · +{h.ml} ml</span>
                    <Button size="icon-sm" variant="ghost" aria-label={`Remover registro de ${h.ml} ml`} onClick={() => removeHistoryItem(h.id)}><Trash2 className="size-4" /></Button>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <p className="mb-2 text-sm font-medium">Últimos 7 dias (vs. meta de {waterGoal} ml)</p>
              <div className="space-y-2">
                {last7.map((d) => (
                  <div key={d.date} className="flex items-center gap-2 text-xs">
                    <span className="w-20 shrink-0 capitalize">{d.label}</span>
                    <Progress value={waterGoal ? Math.min(100, Math.round((d.ml / waterGoal) * 100)) : 0} className="flex-1" />
                    <span className="w-24 shrink-0 text-right tabular-nums">{d.ml} / {waterGoal} ml</span>
                  </div>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      </section>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Target className="size-5 text-violet-500" /> Metas</CardTitle>
          <CardDescription>Diárias, semanais, mensais e anuais — com progresso e etapas.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid gap-3 rounded-lg border p-4 sm:grid-cols-2 lg:grid-cols-6">
            <div className="space-y-1 lg:col-span-2"><Label>Título</Label><Input value={goalForm.title} onChange={(e) => setGoalForm({ ...goalForm, title: e.target.value })} placeholder="Ex.: Estudar 2h por dia" /></div>
            <div className="space-y-1"><Label>Tipo</Label>
              <Select value={goalForm.kind} onValueChange={(v) => setGoalForm({ ...goalForm, kind: v as Goal["kind"] })}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="diária">Diária</SelectItem><SelectItem value="semanal">Semanal</SelectItem>
                  <SelectItem value="mensal">Mensal</SelectItem><SelectItem value="anual">Anual</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1"><Label>Meta</Label><Input type="number" min={0} value={goalForm.target} onChange={(e) => setGoalForm({ ...goalForm, target: e.target.value })} placeholder="10" /></div>
            <div className="space-y-1"><Label>Unidade</Label><Input value={goalForm.unit} onChange={(e) => setGoalForm({ ...goalForm, unit: e.target.value })} placeholder="horas, dias…" /></div>
            <div className="space-y-1"><Label>Atual</Label><Input type="number" min={0} value={goalForm.current} onChange={(e) => setGoalForm({ ...goalForm, current: e.target.value })} placeholder="0" /></div>
            <div className="flex items-end gap-2">
              <Button onClick={saveGoal}>{editingGoalId ? "Salvar alterações" : "Criar meta"}</Button>
              {editingGoalId && <Button variant="ghost" onClick={() => { setEditingGoalId(null); setGoalForm({ title: "", kind: "semanal", target: "", unit: "", current: "" }); }}>Cancelar</Button>}
            </div>
          </div>

          {(s.goals ?? []).length === 0 && <p className="text-sm text-muted-foreground">Nenhuma meta ainda — crie a primeira acima.</p>}
          <div className="grid gap-4 md:grid-cols-2">
            {(s.goals ?? []).map((g) => {
              const pct = goalPct(g);
              return (
                <div key={g.id} className="space-y-3 rounded-lg border p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-medium">{g.title}</p>
                      <p className="text-xs capitalize text-muted-foreground">{g.kind} · {g.current} / {g.target} {g.unit}</p>
                    </div>
                    <div className="flex gap-1">
                      <Button size="sm" variant="ghost" onClick={() => { setEditingGoalId(g.id); setGoalForm({ title: g.title, kind: g.kind, target: String(g.target), unit: g.unit, current: String(g.current) }); }}>Editar</Button>
                      <Button size="icon-sm" variant="ghost" aria-label={`Excluir meta ${g.title}`} onClick={() => { update((prev: PulsaState) => ({ ...prev, goals: prev.goals.filter((x) => x.id !== g.id) })); toast.success("Meta excluída."); }}><Trash2 className="size-4" /></Button>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Progress value={pct} className="flex-1" />
                    <span className="text-sm font-medium tabular-nums">{pct}%</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">Atual:</span>
                    <Button size="icon-sm" variant="outline" aria-label="Diminuir atual" onClick={() => patchGoal(g.id, { current: Math.max(0, g.current - 1) })}><Minus className="size-3" /></Button>
                    <Input type="number" className="w-24" value={g.current} onChange={(e) => patchGoal(g.id, { current: Number(e.target.value) || 0 })} aria-label="Valor atual da meta" />
                    <Button size="icon-sm" variant="outline" aria-label="Aumentar atual" onClick={() => patchGoal(g.id, { current: g.current + 1 })}><Plus className="size-3" /></Button>
                  </div>
                  <div className="space-y-1.5">
                    <p className="text-xs font-medium text-muted-foreground">Etapas</p>
                    {(g.steps ?? []).map((st) => (
                      <div key={st.id} className="flex items-center gap-2 text-sm">
                        <Checkbox checked={st.done} onCheckedChange={(v) => patchGoal(g.id, { steps: g.steps.map((x) => x.id === st.id ? { ...x, done: !!v } : x) })} aria-label={`Marcar etapa ${st.text}`} />
                        <span className={st.done ? "line-through opacity-60" : ""}>{st.text}</span>
                        <Button size="icon-sm" variant="ghost" className="ml-auto" aria-label={`Remover etapa ${st.text}`} onClick={() => patchGoal(g.id, { steps: g.steps.filter((x) => x.id !== st.id) })}><Trash2 className="size-3.5" /></Button>
                      </div>
                    ))}
                    <div className="flex gap-2">
                      <Input placeholder="Nova etapa…" value={stepText[g.id] ?? ""} onChange={(e) => setStepText({ ...stepText, [g.id]: e.target.value })} onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }} />
                      <Button size="sm" variant="secondary" onClick={() => {
                        const text = (stepText[g.id] ?? "").trim();
                        if (!text) return;
                        patchGoal(g.id, { steps: [...g.steps, { id: uid(), text, done: false }] });
                        setStepText({ ...stepText, [g.id]: "" });
                      }}>Adicionar</Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
