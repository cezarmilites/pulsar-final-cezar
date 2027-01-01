import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { usePulsa } from "@/lib/store";
import { localDate, summarizeWishes, uid, type WishItem } from "@shared/pulsa";
import { motion } from "framer-motion";
import { Check, Eye, Heart, Pencil, Plus, ShoppingBag, Trash2, X } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

const BRL = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const EMOJIS = ["🎧", "⌨️", "🖱️", "💻", "📱", "🎮", "📚", "👟", "🎒", "🛋️", "🚲", "🏍️", "⌚", "📷", "🎸", "🧸"];
const COLORS = ["#8b5cf6", "#34d399", "#22d3ee", "#f472b6", "#fbbf24", "#fb7185", "#a78bfa", "#2dd4bf"];
const STATES: { value: WishItem["state"]; label: string; icon: typeof Heart }[] = [
  { value: "quero comprar", label: "Quero comprar", icon: Heart },
  { value: "pensando", label: "Pensando", icon: Eye },
  { value: "tenho", label: "Já tenho", icon: Check },
  { value: "comprado", label: "Comprado", icon: ShoppingBag },
];

const emptyForm = { name: "", price: "", state: "quero comprar" as WishItem["state"], emoji: "🎧", color: COLORS[0], link: "", notes: "" };

export default function Compras() {
  const { state, update, addXp } = usePulsa();
  const wishes = useMemo(() => [...(state.wishes ?? [])].sort((a, b) => b.createdAt.localeCompare(a.createdAt)), [state.wishes]);
  const sum = useMemo(() => summarizeWishes(wishes), [wishes]);

  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [filter, setFilter] = useState<string>("todos");

  const visible = filter === "todos" ? wishes : wishes.filter((w) => w.state === filter);

  const save = () => {
    if (!form.name.trim()) {
      toast.error("Coloque o nome do item.");
      return;
    }
    const price = Number(form.price.replace(",", ".")) || 0;
    const data = {
      name: form.name.trim(),
      price,
      state: form.state,
      emoji: form.emoji,
      color: form.color,
      link: form.link.trim(),
      notes: form.notes.trim(),
    };
    if (editingId) {
      update((s) => ({ ...s, wishes: (s.wishes ?? []).map((w) => (w.id === editingId ? { ...w, ...data } : w)) }));
      toast.success("Item atualizado.");
    } else {
      update((s) => ({ ...s, wishes: [...(s.wishes ?? []), { id: uid(), ...data, createdAt: localDate() }] }));
      toast.success("Item adicionado à sua lista.");
    }
    setForm(emptyForm);
    setEditingId(null);
  };

  const setState = (item: WishItem, st: WishItem["state"]) => {
    update((s) => ({ ...s, wishes: (s.wishes ?? []).map((w) => (w.id === item.id ? { ...w, state: st } : w)) }));
    if (st === "comprado" && item.state !== "comprado") {
      addXp(10);
      toast.success(`"${item.name}" comprado! +10 XP 🎉`);
    } else {
      toast.success("Status atualizado.");
    }
  };

  const remove = (id: string) => {
    update((s) => ({ ...s, wishes: (s.wishes ?? []).filter((w) => w.id !== id) }));
    toast.success("Item removido.");
  };

  const startEdit = (item: WishItem) => {
    setEditingId(item.id);
    setForm({
      name: item.name, price: item.price ? String(item.price) : "", state: item.state,
      emoji: item.emoji, color: item.color, link: item.link, notes: item.notes,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="space-y-6">
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-300">Sonhos de consumo, organizados</p>
        <h1 className="mt-1 font-display text-3xl font-bold text-white">Compras</h1>
        <p className="mt-1 max-w-xl text-sm text-slate-400">
          O que você quer, quanto custa e como está: já tenho, quero comprar, pensando ou comprado — com emoji e cor do seu jeito. Comprar rende +10 XP.
        </p>
      </motion.div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="border-white/10 bg-[#12101f]/80"><CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm text-slate-300"><Heart className="h-4 w-4 text-pink-300" /> Quero comprar</CardTitle></CardHeader><CardContent><p className="text-2xl font-bold text-white">{sum.queroComprar}</p><p className="text-xs text-slate-500">{BRL.format(sum.totalQueroComprar)} no total</p></CardContent></Card>
        <Card className="border-white/10 bg-[#12101f]/80"><CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm text-slate-300"><Eye className="h-4 w-4 text-cyan-300" /> Pensando</CardTitle></CardHeader><CardContent><p className="text-2xl font-bold text-white">{sum.pensando}</p><p className="text-xs text-slate-500">ainda decidindo</p></CardContent></Card>
        <Card className="border-white/10 bg-[#12101f]/80"><CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm text-slate-300"><Check className="h-4 w-4 text-emerald-300" /> Já tenho</CardTitle></CardHeader><CardContent><p className="text-2xl font-bold text-white">{sum.tenho}</p><p className="text-xs text-slate-500">na sua coleção</p></CardContent></Card>
        <Card className="border-emerald-400/30 bg-emerald-400/[0.06]"><CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm text-emerald-200"><ShoppingBag className="h-4 w-4" /> Comprado</CardTitle></CardHeader><CardContent><p className="text-2xl font-bold text-emerald-200">{sum.comprado}</p><p className="text-xs text-emerald-300/70">conquistados 🎉</p></CardContent></Card>
      </div>

      <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filtrar por status">
        {[{ value: "todos", label: "Todos" }, ...STATES].map((f) => (
          <button key={f.value} type="button" role="tab" aria-selected={filter === f.value} onClick={() => setFilter(f.value)}
            className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${filter === f.value ? "bg-emerald-400 text-[#07130c]" : "bg-white/[0.06] text-slate-300 hover:bg-white/10"}`}>
            {f.label}
          </button>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="grid content-start gap-3 sm:grid-cols-2">
          {visible.length === 0 && (
            <div className="rounded-xl border border-dashed border-white/15 p-6 text-center text-sm text-slate-400 sm:col-span-2">
              {wishes.length === 0 ? "Nada por aqui ainda. Adicione o primeiro item no formulário ao lado." : "Nenhum item neste status."}
            </div>
          )}
          {visible.map((item, idx) => (
            <motion.div
              key={item.id}
              initial={{ opacity: 0, y: 18, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ delay: idx * 0.06, type: "spring", stiffness: 160, damping: 20 }}
              whileHover={{ y: -4 }}
              className="rounded-3xl border p-4"
              style={{ borderColor: item.color + "66", background: `linear-gradient(160deg, ${item.color}26, rgba(18,16,31,0.9) 60%)` }}
            >
              <div className="flex items-start justify-between gap-2">
                <span className="flex h-14 w-14 items-center justify-center rounded-2xl text-3xl" style={{ background: item.color + "33" }} aria-hidden="true">{item.emoji}</span>
                <span className="rounded-full px-2 py-0.5 text-[11px] font-semibold text-white" style={{ background: item.color }}>
                  {STATES.find((s) => s.value === item.state)?.label ?? item.state}
                </span>
              </div>
              <p className="mt-3 truncate font-semibold text-white">{item.name}</p>
              <p className="font-mono text-sm text-slate-300">{item.price > 0 ? BRL.format(item.price) : "sem preço ainda"}</p>
              {item.notes && <p className="mt-1 truncate text-xs text-slate-400">{item.notes}</p>}
              {item.link && (
                <a href={item.link.startsWith("http") ? item.link : `https://${item.link}`} target="_blank" rel="noreferrer" className="mt-1 inline-block text-xs text-cyan-300 hover:underline">
                  Ver o item ↗
                </a>
              )}
              <div className="mt-3 flex items-center gap-1">
                <select value={item.state} onChange={(e) => setState(item, e.target.value as WishItem["state"])} aria-label={`Status de ${item.name}`}
                  className="h-9 flex-1 rounded-lg border border-white/15 bg-[#0d0b1c] px-2 text-xs text-slate-200">
                  {STATES.map((st) => <option key={st.value} value={st.value}>{st.label}</option>)}
                </select>
                <Button type="button" size="icon" variant="ghost" onClick={() => startEdit(item)} aria-label={`Editar ${item.name}`} className="text-slate-300 hover:text-white"><Pencil className="h-4 w-4" /></Button>
                <Button type="button" size="icon" variant="ghost" onClick={() => remove(item.id)} aria-label={`Excluir ${item.name}`} className="text-slate-400 hover:text-rose-300"><Trash2 className="h-4 w-4" /></Button>
              </div>
            </motion.div>
          ))}
        </div>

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
                <Label htmlFor="cp-name">O que é?</Label>
                <Input id="cp-name" placeholder="Ex.: Teclado mecânico, monitor..." value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="cp-price">Quanto custa? (R$)</Label>
                  <Input id="cp-price" type="number" min="0" step="0.01" inputMode="decimal" placeholder="0,00" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label>Como está?</Label>
                  <div className="flex flex-wrap gap-1.5">
                    {STATES.map((st) => {
                      const SIcon = st.icon;
                      const active = form.state === st.value;
                      return (
                        <button key={st.value} type="button" onClick={() => setForm({ ...form, state: st.value })}
                          className={`flex items-center gap-1 rounded-full px-2.5 py-1.5 text-xs font-medium transition ${active ? "bg-emerald-400 text-[#07130c]" : "bg-white/[0.06] text-slate-300 hover:bg-white/10"}`}>
                          <SIcon className="h-3.5 w-3.5" /> {st.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>Emoji do item</Label>
                <div className="flex flex-wrap gap-1.5">
                  {EMOJIS.map((e) => (
                    <button key={e} type="button" onClick={() => setForm({ ...form, emoji: e })} aria-label={`Emoji ${e}`}
                      className={`flex h-10 w-10 items-center justify-center rounded-full text-lg transition ${form.emoji === e ? "bg-emerald-400" : "bg-white/[0.06] hover:bg-white/10"}`}>{e}</button>
                  ))}
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>Cor do card</Label>
                <div className="flex flex-wrap gap-1.5">
                  {COLORS.map((c) => (
                    <button key={c} type="button" onClick={() => setForm({ ...form, color: c })} aria-label={`Cor ${c}`}
                      className={`h-9 w-9 rounded-full transition ${form.color === c ? "ring-2 ring-white ring-offset-2 ring-offset-[#12101f]" : ""}`} style={{ background: c }} />
                  ))}
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cp-link">Link (opcional)</Label>
                <Input id="cp-link" placeholder="https://..." value={form.link} onChange={(e) => setForm({ ...form, link: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cp-notes">Observação (opcional)</Label>
                <Input id="cp-notes" placeholder="Cor, modelo, onde viu..." value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
              </div>
              <div className="flex gap-2">
                <Button type="button" onClick={save} className="flex-1 bg-emerald-400 font-semibold text-[#07130c] hover:bg-emerald-300">
                  {editingId ? "Salvar alterações" : "Adicionar à lista"}
                </Button>
                {editingId && (
                  <Button type="button" variant="outline" onClick={() => { setEditingId(null); setForm(emptyForm); }}>
                    <X className="mr-1 h-4 w-4" /> Cancelar
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </div>
  );
}
