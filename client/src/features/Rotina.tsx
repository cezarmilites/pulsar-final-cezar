import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { usePulsa } from "@/lib/store";
import { localDate, uid, type RoutineItem } from "@shared/pulsa";
import { motion } from "framer-motion";
import {
  BedDouble,
  BookOpen,
  Briefcase,
  Check,
  Clock3,
  Coffee,
  Dumbbell,
  MoonStar,
  Pencil,
  Plus,
  Sparkles,
  Sunrise,
  Trash2,
  UtensilsCrossed,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

const CATEGORIES: { value: RoutineItem["category"]; label: string; icon: typeof Sunrise }[] = [
  { value: "acordar", label: "Acordar", icon: Sunrise },
  { value: "refeição", label: "Refeição", icon: UtensilsCrossed },
  { value: "estudo", label: "Estudo", icon: BookOpen },
  { value: "treino", label: "Treino", icon: Dumbbell },
  { value: "trabalho", label: "Trabalho", icon: Briefcase },
  { value: "descanso", label: "Descanso", icon: Coffee },
  { value: "dormir", label: "Dormir", icon: BedDouble },
  { value: "outro", label: "Outro", icon: Sparkles },
];
const iconOf = (c: string) => CATEGORIES.find((x) => x.value === c)?.icon ?? Sparkles;
const labelOf = (c: string) => CATEGORIES.find((x) => x.value === c)?.label ?? c;

const emptyForm = { time: "07:00", title: "", notes: "", category: "outro" as RoutineItem["category"], durationMin: "30" };

export default function Rotina() {
  const { state, update, addXp } = usePulsa();
  const today = localDate();
  const items = useMemo(
    () => [...(state.routine ?? [])].sort((a, b) => a.time.localeCompare(b.time)),
    [state.routine],
  );
  const doneToday = items.filter((i) => i.doneDates?.includes(today)).length;
  const pct = items.length ? Math.round((doneToday / items.length) * 100) : 0;
  const nowHM = new Date().toTimeString().slice(0, 5);
  const nextItem = items.find((i) => i.time >= nowHM && !i.doneDates?.includes(today));

  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);

  const save = () => {
    if (!form.title.trim() || !form.time) {
      toast.error("Coloque um horário e o nome da atividade.");
      return;
    }
    if (editingId) {
      update((s) => ({
        ...s,
        routine: (s.routine ?? []).map((r) =>
          r.id === editingId
            ? { ...r, time: form.time, title: form.title.trim(), notes: form.notes.trim(), category: form.category, durationMin: Number(form.durationMin) || 0 }
            : r,
        ),
      }));
      toast.success("Horário atualizado.");
    } else {
      update((s) => ({
        ...s,
        routine: [
          ...(s.routine ?? []),
          { id: uid(), time: form.time, title: form.title.trim(), notes: form.notes.trim(), category: form.category, durationMin: Number(form.durationMin) || 0, doneDates: [] },
        ],
      }));
      toast.success("Horário adicionado à sua rotina.");
    }
    setForm(emptyForm);
    setEditingId(null);
  };

  const toggleDone = (item: RoutineItem) => {
    const done = item.doneDates?.includes(today);
    update((s) => ({
      ...s,
      routine: (s.routine ?? []).map((r) =>
        r.id === item.id
          ? { ...r, doneDates: done ? r.doneDates.filter((d) => d !== today) : [...r.doneDates, today] }
          : r,
      ),
    }));
    if (!done) {
      addXp(5);
      toast.success(`"${item.title}" feito. +5 XP`);
    }
  };

  const remove = (id: string) => {
    update((s) => ({ ...s, routine: (s.routine ?? []).filter((r) => r.id !== id) }));
    toast.success("Horário removido.");
  };

  const startEdit = (item: RoutineItem) => {
    setEditingId(item.id);
    setForm({ time: item.time, title: item.title, notes: item.notes, category: item.category, durationMin: String(item.durationMin || 0) });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="space-y-6">
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-300">Do acordar ao dormir</p>
        <h1 className="mt-1 font-display text-3xl font-bold text-white">Rotina</h1>
        <p className="mt-1 max-w-xl text-sm text-slate-400">
          Monte seu dia inteiro aqui: horários, refeições, estudo, treino e descanso. Marque o que fez e veja o dia pulsar.
        </p>
      </motion.div>

      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <Card className="border-white/10 bg-[#12101f]/80 backdrop-blur">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between gap-3">
              <CardTitle className="flex items-center gap-2 text-white"><Clock3 className="h-5 w-5 text-emerald-300" /> Seu dia — hoje</CardTitle>
              <span className="rounded-full bg-emerald-400/15 px-3 py-1 text-xs font-semibold text-emerald-300">{doneToday}/{items.length} feitos · {pct}%</span>
            </div>
            <div className="mt-3 h-3 overflow-hidden rounded-full bg-white/10">
              <motion.div className="h-full rounded-full bg-gradient-to-r from-emerald-400 via-teal-300 to-violet-400" animate={{ width: `${pct}%` }} transition={{ type: "spring", stiffness: 90, damping: 18 }} />
            </div>
            {nextItem && (
              <p className="mt-2 text-sm text-slate-300">Próximo: <strong className="text-white">{nextItem.time} — {nextItem.title}</strong></p>
            )}
          </CardHeader>
          <CardContent className="space-y-2">
            {items.length === 0 && (
              <div className="rounded-xl border border-dashed border-white/15 p-6 text-center text-sm text-slate-400">
                Nenhum horário ainda. Adicione o primeiro no formulário ao lado — do momento em que você acorda até a hora de dormir.
              </div>
            )}
            {items.map((item, idx) => {
              const Icon = iconOf(item.category);
              const done = item.doneDates?.includes(today);
              const isNext = nextItem?.id === item.id;
              return (
                <motion.div
                  key={item.id}
                  initial={{ opacity: 0, x: -18 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: idx * 0.06, type: "spring", stiffness: 160, damping: 20 }}
                  whileHover={{ x: 4 }}
                  className={`flex items-center gap-3 rounded-2xl border p-3 ${done ? "border-emerald-400/30 bg-emerald-400/[0.07]" : isNext ? "border-violet-400/40 bg-violet-400/[0.08]" : "border-white/10 bg-white/[0.03]"}`}
                >
                  <motion.button
                    type="button"
                    onClick={() => toggleDone(item)}
                    whileTap={{ scale: 0.82 }}
                    aria-label={done ? `Desmarcar ${item.title}` : `Marcar ${item.title} como feito`}
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full border transition ${done ? "border-emerald-300 bg-emerald-400 text-[#07130c]" : "border-white/20 text-slate-400 hover:border-emerald-300 hover:text-emerald-300"}`}
                  >
                    {done ? <Check className="h-5 w-5" /> : <Icon className="h-5 w-5" />}
                  </motion.button>
                  <div className="min-w-0 flex-1">
                    <p className={`font-mono text-sm font-bold ${done ? "text-slate-500 line-through" : "text-emerald-300"}`}>{item.time}{item.durationMin ? <span className="ml-2 font-sans text-xs font-normal text-slate-500">· {item.durationMin} min</span> : null}</p>
                    <p className={`truncate font-medium ${done ? "text-slate-500 line-through" : "text-white"}`}>{item.title}</p>
                    {item.notes && <p className="truncate text-xs text-slate-400">{item.notes}</p>}
                    <p className="text-[11px] uppercase tracking-wide text-slate-500">{labelOf(item.category)}{isNext ? " · agora vem esse" : ""}</p>
                  </div>
                  <Button type="button" size="icon" variant="ghost" onClick={() => startEdit(item)} aria-label={`Editar ${item.title}`} className="text-slate-300 hover:text-white"><Pencil className="h-4 w-4" /></Button>
                  <Button type="button" size="icon" variant="ghost" onClick={() => remove(item.id)} aria-label={`Excluir ${item.title}`} className="text-slate-400 hover:text-rose-300"><Trash2 className="h-4 w-4" /></Button>
                </motion.div>
              );
            })}
          </CardContent>
        </Card>

        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.12 }}>
          <Card className="border-white/10 bg-[#12101f]/80 backdrop-blur">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-white">
                {editingId ? <Pencil className="h-5 w-5 text-violet-300" /> : <Plus className="h-5 w-5 text-emerald-300" />}
                {editingId ? "Editar horário" : "Adicionar ao dia"}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="rt-time">Horário</Label>
                  <Input id="rt-time" type="time" value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="rt-dur">Duração (min)</Label>
                  <Input id="rt-dur" type="number" min={0} max={1440} value={form.durationMin} onChange={(e) => setForm({ ...form, durationMin: e.target.value })} />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="rt-title">O que acontece nesse horário?</Label>
                <Input id="rt-title" placeholder="Ex.: Acordar, café da manhã, estudar..." value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>Tipo</Label>
                <div className="flex flex-wrap gap-1.5">
                  {CATEGORIES.map((c) => {
                    const CIcon = c.icon;
                    const active = form.category === c.value;
                    return (
                      <button key={c.value} type="button" onClick={() => setForm({ ...form, category: c.value })}
                        className={`flex items-center gap-1 rounded-full px-2.5 py-1.5 text-xs font-medium transition ${active ? "bg-emerald-400 text-[#07130c]" : "bg-white/[0.06] text-slate-300 hover:bg-white/10"}`}>
                        <CIcon className="h-3.5 w-3.5" /> {c.label}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="rt-notes">Observação (opcional)</Label>
                <Textarea id="rt-notes" rows={2} placeholder="Detalhe que ajuda você a lembrar..." value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
              </div>
              <div className="flex gap-2">
                <Button type="button" onClick={save} className="flex-1 bg-emerald-400 font-semibold text-[#07130c] hover:bg-emerald-300">
                  {editingId ? "Salvar alterações" : "Adicionar à rotina"}
                </Button>
                {editingId && (
                  <Button type="button" variant="outline" onClick={() => { setEditingId(null); setForm(emptyForm); }}>
                    <X className="mr-1 h-4 w-4" /> Cancelar
                  </Button>
                )}
              </div>
              <p className="flex items-start gap-2 rounded-xl bg-violet-400/10 p-3 text-xs leading-relaxed text-violet-200">
                <MoonStar className="mt-0.5 h-4 w-4 shrink-0" />
                Dica: monte do acordar ao dormir — café, estudo, almoço, treino, descanso e a hora de desligar. Marcar um item feito rende +5 XP.
              </p>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </div>
  );
}
