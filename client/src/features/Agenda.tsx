import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Bell, BellRing, CalendarDays, ChevronLeft, ChevronRight, Download, Pencil, Plus, Trash2 } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { usePulsa } from "@/lib/store";
import { addDays, localDate, uid, type AgendaEvent, type PulsaState } from "@shared/pulsa";

type ViewMode = "mes" | "semana" | "dia";
const EVENT_TYPES: AgendaEvent["type"][] = ["aula ao vivo", "prova", "entrega", "workshop", "estudo", "outro"];
const TYPE_COLORS: Record<AgendaEvent["type"], string> = {
  "aula ao vivo": "#8b5cf6", prova: "#ef4444", entrega: "#f59e0b",
  workshop: "#06b6d4", estudo: "#22c55e", outro: "#64748b",
};
const REMINDER_PRESETS = [
  { v: "1440", label: "1 dia antes" }, { v: "60", label: "1 hora antes" },
  { v: "30", label: "30 minutos antes" }, { v: "15", label: "15 minutos antes" }, { v: "custom", label: "Personalizado…" },
];
const WEEKDAYS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const MONTHS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

function parseDate(d: string) { return new Date(d + "T12:00:00"); }
function fmtDay(d: string) { return parseDate(d).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" }); }

function icsEscape(text: string) {
  return text.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
}
function icsDateTime(date: string, time: string) {
  return `${date.replaceAll("-", "")}T${(time || "09:00").replace(":", "")}00`;
}
function buildIcs(events: AgendaEvent[]) {
  const now = new Date();
  const stamp = `${now.toISOString().replace(/[-:]/g, "").split(".")[0]}Z`;
  const body = events.map((e) => {
    const alarm = e.reminderMin > 0 ? `\r\nBEGIN:VALARM\r\nACTION:DISPLAY\r\nTRIGGER:-PT${e.reminderMin}M\r\nDESCRIPTION:${icsEscape(e.title)}\r\nEND:VALARM` : "";
    return [
      "BEGIN:VEVENT",
      `UID:${e.id}@pulsa2`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${icsDateTime(e.date, e.time)}`,
      `SUMMARY:${icsEscape(e.title)}`,
      `DESCRIPTION:${icsEscape(`${e.type}${e.notes ? ` — ${e.notes}` : ""}`)}`,
      `CATEGORIES:${icsEscape(e.type)}`,
      alarm,
      "END:VEVENT",
    ].filter(Boolean).join("\r\n");
  }).join("\r\n");
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Pulsa 2.0//Agenda//PT-BR", body, "END:VCALENDAR"].join("\r\n");
}
function download(filename: string, content: string, type = "text/calendar") {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}

export default function Agenda() {
  const { state, update } = usePulsa() as any;
  const s = state as PulsaState;
  const today = localDate();

  const [view, setView] = useState<ViewMode>("mes");
  const [refDate, setRefDate] = useState(today); // dia/mês/semana de referência
  const [selected, setSelected] = useState(today);
  const [notifGranted, setNotifGranted] = useState<boolean>(typeof Notification !== "undefined" && Notification.permission === "granted");
  const notifiedRef = useRef<Set<string>>(new Set());

  const [form, setForm] = useState({ title: "", type: "estudo" as AgendaEvent["type"], date: today, time: "09:00", courseId: "", notes: "", reminder: "60", customReminder: "" });
  const [editingId, setEditingId] = useState<string | null>(null);

  const eventsByDate = useMemo(() => {
    const map: Record<string, AgendaEvent[]> = {};
    for (const e of s.events ?? []) (map[e.date] ??= []).push(e);
    for (const k of Object.keys(map)) map[k].sort((a, b) => (a.time || "").localeCompare(b.time || ""));
    return map;
  }, [s.events]);

  // ---- Lembretes (a cada 30s) ----
  useEffect(() => {
    const check = () => {
      const now = Date.now();
      for (const e of s.events ?? []) {
        if (!e.reminderMin || e.reminderMin <= 0) continue;
        const when = new Date(`${e.date}T${e.time || "00:00"}:00`).getTime() - e.reminderMin * 60000;
        const key = `${e.id}@${when}`;
        if (now >= when && now - when <= 2 * 60000 && !notifiedRef.current.has(key)) {
          notifiedRef.current.add(key);
          toast(`Lembrete: ${e.title}`, { description: `${e.type} · ${fmtDay(e.date)} às ${e.time || "—"}` });
          if (typeof Notification !== "undefined" && Notification.permission === "granted") {
            try { new Notification(`Pulsa — ${e.title}`, { body: `${e.type} em ${fmtDay(e.date)} às ${e.time || ""}` }); } catch { /* sem permissão */ }
          }
        }
      }
    };
    check();
    const id = setInterval(check, 30000);
    return () => clearInterval(id);
  }, [s.events]);

  async function enableNotifications() {
    if (typeof Notification === "undefined") { toast.error("Este navegador não suporta notificações."); return; }
    const perm = await Notification.requestPermission();
    setNotifGranted(perm === "granted");
    toast[perm === "granted" ? "success" : "error"](perm === "granted" ? "Notificações ativadas." : "Permissão negada — os lembretes seguirão como toast na tela.");
  }

  // ---- Navegação ----
  function shift(dir: number) {
    if (view === "dia") { const d = addDays(refDate, dir); setRefDate(d); setSelected(d); }
    else if (view === "semana") { const d = addDays(refDate, dir * 7); setRefDate(d); setSelected(d); }
    else { const d = parseDate(refDate); d.setMonth(d.getMonth() + dir); const nd = localDate(d); setRefDate(nd); setSelected(nd); }
  }
  function goToday() { setRefDate(today); setSelected(today); }

  const ref = parseDate(refDate);
  const weekStart = (() => { const d = parseDate(refDate); d.setDate(d.getDate() - d.getDay()); return localDate(d); })();
  const title = view === "mes"
    ? `${MONTHS[ref.getMonth()]} de ${ref.getFullYear()}`
    : view === "dia"
      ? ref.toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "long" })
      : `Semana de ${fmtDay(weekStart)} a ${fmtDay(addDays(weekStart, 6))}`;
  const monthCells = useMemo(() => {
    const first = parseDate(`${refDate.slice(0, 8)}01`);
    const start = addDays(localDate(first), -first.getDay());
    return Array.from({ length: 42 }, (_, i) => addDays(start, i));
  }, [refDate]);
  const weekDays = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)), [weekStart]);

  // ---- CRUD ----
  function reminderValue() {
    return form.reminder === "custom" ? Math.max(0, Number(form.customReminder) || 0) : Number(form.reminder);
  }
  function saveEvent() {
    if (!form.title.trim()) { toast.error("Dê um título ao evento."); return; }
    if (!form.date) { toast.error("Escolha a data."); return; }
    const payload: Omit<AgendaEvent, "id"> = {
      title: form.title.trim(), type: form.type, date: form.date, time: form.time,
      courseId: form.courseId === "__none__" ? "" : form.courseId, notes: form.notes.trim(), reminderMin: reminderValue(),
    };
    if (editingId) {
      update((prev: PulsaState) => ({ ...prev, events: prev.events.map((e) => e.id === editingId ? { ...e, ...payload } : e) }));
      toast.success("Evento atualizado.");
    } else {
      update((prev: PulsaState) => ({ ...prev, events: [...prev.events, { id: uid(), ...payload }] }));
      toast.success("Evento criado.");
    }
    setEditingId(null);
    setForm({ title: "", type: "estudo", date: selected, time: "09:00", courseId: "", notes: "", reminder: "60", customReminder: "" });
  }
  function startEdit(e: AgendaEvent) {
    const preset = REMINDER_PRESETS.some((p) => p.v === String(e.reminderMin)) && String(e.reminderMin) !== "custom";
    setEditingId(e.id);
    setForm({
      title: e.title, type: e.type, date: e.date, time: e.time || "09:00", courseId: e.courseId || "__none__",
      notes: e.notes, reminder: preset ? String(e.reminderMin) : "custom", customReminder: preset ? "" : String(e.reminderMin || ""),
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  function removeEvent(id: string) {
    update((prev: PulsaState) => ({ ...prev, events: prev.events.filter((e) => e.id !== id) }));
    toast.success("Evento excluído.");
    if (editingId === id) setEditingId(null);
  }

  const dayEvents = (eventsByDate[selected] ?? []);
  const courseName = (id: string) => (s.courses ?? []).find((c) => c.id === id)?.name;

  function EventCard({ e }: { e: AgendaEvent }) {
    return (
      <div className="rounded-md border p-2 text-xs" style={{ borderLeft: `4px solid ${TYPE_COLORS[e.type]}` }}>
        <p className="font-medium leading-tight">{e.time} · {e.title}</p>
        <p className="capitalize text-muted-foreground">{e.type}{courseName(e.courseId) ? ` · ${courseName(e.courseId)}` : ""}</p>
        {e.notes && <p className="mt-0.5 line-clamp-2 text-muted-foreground">{e.notes}</p>}
        <div className="mt-1 flex gap-1">
          <Button size="icon-sm" variant="ghost" aria-label={`Editar ${e.title}`} onClick={() => startEdit(e)}><Pencil className="size-3.5" /></Button>
          <Button size="icon-sm" variant="ghost" aria-label={`Exportar ${e.title} como .ics`} onClick={() => download(`pulsa-${e.date}.ics`, buildIcs([e]))}><Download className="size-3.5" /></Button>
          <Button size="icon-sm" variant="ghost" aria-label={`Excluir ${e.title}`} onClick={() => removeEvent(e.id)}><Trash2 className="size-3.5" /></Button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 p-4 sm:p-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-3xl font-bold tracking-tight"><CalendarDays className="size-8 text-violet-500" /> Agenda</h1>
          <p className="text-sm text-muted-foreground">Aulas ao vivo, provas, entregas e lembretes — tudo num lugar.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={enableNotifications} className="gap-1">
            {notifGranted ? <BellRing className="size-4" /> : <Bell className="size-4" />}
            {notifGranted ? "Notificações ativas" : "Ativar notificações"}
          </Button>
          <Button variant="outline" size="sm" onClick={() => download("pulsa-agenda.ics", buildIcs(s.events ?? []))} className="gap-1">
            <Download className="size-4" /> Exportar todos (.ics)
          </Button>
        </div>
      </header>

      <Card>
        <CardHeader className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1">
              <Button size="icon-sm" variant="ghost" aria-label="Período anterior" onClick={() => shift(-1)}><ChevronLeft className="size-4" /></Button>
              <Button size="sm" variant="outline" onClick={goToday}>Hoje</Button>
              <Button size="icon-sm" variant="ghost" aria-label="Próximo período" onClick={() => shift(1)}><ChevronRight className="size-4" /></Button>
              <h2 className="ml-2 text-lg font-semibold capitalize">{title}</h2>
            </div>
            <div className="flex gap-1" role="tablist" aria-label="Visão da agenda">
              {(["mes", "semana", "dia"] as ViewMode[]).map((v) => (
                <Button key={v} size="sm" variant={view === v ? "default" : "ghost"} onClick={() => { setView(v); setRefDate(selected); }} className="capitalize">
                  {v === "mes" ? "Mês" : v === "semana" ? "Semana" : "Dia"}
                </Button>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {EVENT_TYPES.map((t) => (
              <span key={t} className="flex items-center gap-1 text-xs text-muted-foreground">
                <span className="size-2.5 rounded-full" style={{ backgroundColor: TYPE_COLORS[t] }} /> {t}
              </span>
            ))}
          </div>
        </CardHeader>
        <CardContent>
          {view === "mes" && (
            <div>
              <div className="grid grid-cols-7 gap-1 text-center text-xs font-medium text-muted-foreground">
                {WEEKDAYS.map((d) => <div key={d} className="py-1">{d}</div>)}
              </div>
              <div className="grid grid-cols-7 gap-1">
                {monthCells.map((date) => {
                  const evs = eventsByDate[date] ?? [];
                  const inMonth = date.slice(0, 7) === refDate.slice(0, 7);
                  return (
                    <button
                      key={date} type="button" onClick={() => { setSelected(date); setRefDate(date); }}
                      className={`min-h-20 rounded-md border p-1 text-left align-top transition hover:bg-accent/60 ${date === selected ? "ring-2 ring-violet-500" : ""} ${date === today ? "bg-violet-500/10" : ""} ${inMonth ? "" : "opacity-40"}`}
                      aria-label={`${date}: ${evs.length} evento(s)`}
                    >
                      <span className="text-xs font-medium">{Number(date.slice(8))}{date === today ? " · hoje" : ""}</span>
                      <span className="mt-0.5 flex flex-wrap gap-0.5">
                        {evs.slice(0, 3).map((e) => (
                          <span key={e.id} className="size-2 rounded-full" style={{ backgroundColor: TYPE_COLORS[e.type] }} title={`${e.time} ${e.title}`} />
                        ))}
                      </span>
                      {evs.slice(0, 2).map((e) => (
                        <span key={e.id} className="mt-0.5 block truncate rounded px-1 text-[10px] text-white" style={{ backgroundColor: TYPE_COLORS[e.type] }}>{e.time} {e.title}</span>
                      ))}
                      {evs.length > 2 && <span className="text-[10px] text-muted-foreground">+{evs.length - 2} mais</span>}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {view === "semana" && (
            <div className="grid gap-2 sm:grid-cols-7">
              {weekDays.map((date) => (
                <div key={date} className={`space-y-2 rounded-md border p-2 ${date === selected ? "ring-2 ring-violet-500" : ""} ${date === today ? "bg-violet-500/5" : ""}`}>
                  <button type="button" className="w-full text-left" onClick={() => { setSelected(date); setRefDate(date); }}>
                    <span className="block text-xs font-medium capitalize">{parseDate(date).toLocaleDateString("pt-BR", { weekday: "short" })}</span>
                    <span className="text-lg font-bold">{Number(date.slice(8))}</span>
                  </button>
                  {(eventsByDate[date] ?? []).map((e) => <EventCard key={e.id} e={e} />)}
                  {(eventsByDate[date] ?? []).length === 0 && <p className="text-[11px] text-muted-foreground">Sem eventos</p>}
                </div>
              ))}
            </div>
          )}

          {view === "dia" && (
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">{(eventsByDate[selected] ?? []).length} evento(s) em {fmtDay(selected)}</p>
              {(eventsByDate[selected] ?? []).length === 0 && <p className="text-sm text-muted-foreground">Nenhum evento neste dia. Crie um abaixo.</p>}
              {(eventsByDate[selected] ?? []).map((e) => <EventCard key={e.id} e={e} />)}
            </div>
          )}

          <div className="mt-5 border-t pt-4">
            <p className="mb-2 text-sm font-medium">Eventos de {fmtDay(selected)}{selected === today ? " (hoje)" : ""}</p>
            {dayEvents.length === 0 && view !== "semana" && <p className="text-sm text-muted-foreground">Nada por aqui neste dia.</p>}
            <div className="grid gap-2 sm:grid-cols-2">
              {dayEvents.map((e) => <EventCard key={e.id} e={e} />)}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base"><Plus className="size-5" /> {editingId ? "Editar evento" : "Novo evento"}</CardTitle>
          <CardDescription>O lembrete dispara na tela (e como notificação, se ativada). O .ics inclui alarme para sua agenda.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1 sm:col-span-2"><Label>Título</Label><Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Ex.: Aula ao vivo de React" /></div>
            <div className="space-y-1"><Label>Tipo</Label>
              <Select value={form.type} onValueChange={(v) => setForm({ ...form, type: v as AgendaEvent["type"] })}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>{EVENT_TYPES.map((t) => <SelectItem key={t} value={t} className="capitalize">{t}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1"><Label>Curso vinculado</Label>
              <Select value={form.courseId} onValueChange={(v) => setForm({ ...form, courseId: v })}>
                <SelectTrigger className="w-full"><SelectValue placeholder="Nenhum" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">Nenhum</SelectItem>
                  {(s.courses ?? []).map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1"><Label>Data</Label><Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></div>
            <div className="space-y-1"><Label>Hora</Label><Input type="time" value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} /></div>
            <div className="space-y-1"><Label>Lembrete</Label>
              <Select value={form.reminder} onValueChange={(v) => setForm({ ...form, reminder: v })}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>{REMINDER_PRESETS.map((r) => <SelectItem key={r.v} value={r.v}>{r.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            {form.reminder === "custom" && (
              <div className="space-y-1"><Label>Minutos antes</Label><Input type="number" min={0} value={form.customReminder} onChange={(e) => setForm({ ...form, customReminder: e.target.value })} placeholder="ex.: 120" /></div>
            )}
          </div>
          <div className="space-y-1"><Label>Notas</Label><Textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Links, materiais, o que levar…" rows={2} /></div>
          <div className="flex gap-2">
            <Button onClick={saveEvent}>{editingId ? "Salvar alterações" : "Criar evento"}</Button>
            {editingId && <Button variant="ghost" onClick={() => { setEditingId(null); setForm({ title: "", type: "estudo", date: selected, time: "09:00", courseId: "", notes: "", reminder: "60", customReminder: "" }); }}>Cancelar edição</Button>}
          </div>
          {(s.events ?? []).length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {(s.events ?? []).slice().sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`)).slice(0, 12).map((e) => (
                <Badge key={e.id} variant="secondary" className="capitalize">{fmtDay(e.date)} {e.time} · {e.title}</Badge>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
