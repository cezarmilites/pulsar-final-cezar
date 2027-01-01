import { useMemo, useState } from "react";
import { toast } from "sonner";
import { BookOpen, Check, Copy, ExternalLink, Layers, Pencil, Rocket, Trash2 } from "lucide-react";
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
import { localDate, uid, type NoteItem, type ProjectItem, type PulsaState } from "@shared/pulsa";

const NOTE_KINDS: NoteItem["kind"][] = ["nota", "exercício", "cheat sheet", "bug", "dica"];
const PROJECT_STATUS = ["em andamento", "concluído", "ideia"];
const KIND_LABEL: Record<NoteItem["kind"], string> = {
  nota: "Nota", "exercício": "Exercício", "cheat sheet": "Cheat sheet", bug: "Bug", dica: "Dica",
};

function safeUrl(url: string) {
  const u = (url || "").trim();
  if (!u) return "";
  return /^https?:\/\//i.test(u) ? u : `https://${u}`;
}

export default function Biblioteca() {
  const { state, update } = usePulsa() as any;
  const s = state as PulsaState;
  const [tab, setTab] = useState<"projetos" | "notas">("projetos");
  const [search, setSearch] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Projetos
  const [projForm, setProjForm] = useState({ name: "", desc: "", tech: "", demo: "", github: "", learnings: "", status: "em andamento" });
  const [editingProj, setEditingProj] = useState<string | null>(null);

  // Notas
  const [noteForm, setNoteForm] = useState({ title: "", kind: "nota" as NoteItem["kind"], content: "", code: "", tip: "", solution: "" });
  const [editingNote, setEditingNote] = useState<string | null>(null);
  const [openTip, setOpenTip] = useState<Record<string, boolean>>({});
  const [openSolution, setOpenSolution] = useState<Record<string, boolean>>({});

  const q = search.trim().toLowerCase();
  const projects = useMemo(() => (s.projects ?? []).filter((p) =>
    !q || `${p.name} ${p.desc} ${(p.tech ?? []).join(" ")} ${p.learnings}`.toLowerCase().includes(q)
  ), [s.projects, q]);
  const notes = useMemo(() => (s.notes ?? []).filter((n) =>
    !q || `${n.title} ${n.content} ${n.code} ${n.kind}`.toLowerCase().includes(q)
  ), [s.notes, q]);

  function saveProject() {
    if (!projForm.name.trim()) { toast.error("Dê um nome ao projeto."); return; }
    const tech = projForm.tech.split(",").map((t) => t.trim()).filter(Boolean);
    const payload = { name: projForm.name.trim(), desc: projForm.desc.trim(), tech, demo: projForm.demo.trim(), github: projForm.github.trim(), learnings: projForm.learnings.trim(), status: projForm.status };
    if (editingProj) {
      update((prev: PulsaState) => ({ ...prev, projects: prev.projects.map((p) => p.id === editingProj ? { ...p, ...payload } : p) }));
      toast.success("Projeto atualizado.");
    } else {
      update((prev: PulsaState) => ({ ...prev, projects: [...prev.projects, { id: uid(), ...payload }] }));
      toast.success("Projeto criado.");
    }
    setEditingProj(null);
    setProjForm({ name: "", desc: "", tech: "", demo: "", github: "", learnings: "", status: "em andamento" });
  }

  function saveNote() {
    if (!noteForm.title.trim()) { toast.error("Dê um título à nota."); return; }
    const payload: Omit<NoteItem, "id"> = { title: noteForm.title.trim(), kind: noteForm.kind, content: noteForm.content.trim(), code: noteForm.code, tip: noteForm.tip.trim(), solution: noteForm.solution.trim() };
    if (editingNote) {
      update((prev: PulsaState) => ({ ...prev, notes: prev.notes.map((n) => n.id === editingNote ? { ...n, ...payload } : n) }));
      toast.success("Nota atualizada.");
    } else {
      update((prev: PulsaState) => ({ ...prev, notes: [...prev.notes, { id: uid(), ...payload }] }));
      toast.success("Nota criada.");
    }
    setEditingNote(null);
    setNoteForm({ title: "", kind: "nota", content: "", code: "", tip: "", solution: "" });
  }

  async function copyText(id: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      toast.success("Código copiado.");
      setTimeout(() => setCopiedId((c) => (c === id ? null : c)), 1800);
    } catch { toast.error("Não foi possível copiar neste navegador."); }
  }

  function toFlashcard(n: NoteItem) {
    const card = {
      id: uid(), front: n.title, back: n.content || n.code || "(sem conteúdo)",
      deck: "Biblioteca", interval: 1, due: localDate(), reps: 0, correct: 0, total: 0, difficulty: "média",
    };
    update((prev: PulsaState) => ({ ...prev, cards: [...prev.cards, card] }));
    toast.success("Flashcard criado no deck “Biblioteca”. Revise em Foco → Memória.");
  }

  const statusColor = (st: string) => st === "concluído" ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" : st === "ideia" ? "bg-amber-500/15 text-amber-700 dark:text-amber-300" : "bg-violet-500/15 text-violet-700 dark:text-violet-300";

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 p-4 sm:p-6">
      <header>
        <h1 className="flex items-center gap-2 text-3xl font-bold tracking-tight"><BookOpen className="size-8 text-violet-500" /> Biblioteca</h1>
        <p className="text-sm text-muted-foreground">Projetos do portfólio e sua base de conhecimento — notas, exercícios, cheat sheets, bugs e dicas.</p>
      </header>

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex gap-1" role="tablist" aria-label="Seções da biblioteca">
          <Button size="sm" variant={tab === "projetos" ? "default" : "ghost"} onClick={() => setTab("projetos")} className="gap-1"><Rocket className="size-4" /> Projetos</Button>
          <Button size="sm" variant={tab === "notas" ? "default" : "ghost"} onClick={() => setTab("notas")} className="gap-1"><BookOpen className="size-4" /> Notas</Button>
        </div>
        <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={`Buscar em ${tab}…`} className="max-w-sm flex-1" aria-label="Buscar na biblioteca" />
      </div>

      {tab === "projetos" && (
        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle className="text-base">{editingProj ? "Editar projeto" : "Novo projeto"}</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1"><Label>Nome</Label><Input value={projForm.name} onChange={(e) => setProjForm({ ...projForm, name: e.target.value })} placeholder="Ex.: Pulsa 2.0" /></div>
                <div className="space-y-1"><Label>Status</Label>
                  <Select value={projForm.status} onValueChange={(v) => setProjForm({ ...projForm, status: v })}>
                    <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                    <SelectContent>{PROJECT_STATUS.map((st) => <SelectItem key={st} value={st} className="capitalize">{st}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div className="space-y-1"><Label>Tecnologias (separadas por vírgula)</Label><Input value={projForm.tech} onChange={(e) => setProjForm({ ...projForm, tech: e.target.value })} placeholder="React, TypeScript, Tailwind" /></div>
                <div className="space-y-1"><Label>Link da demo</Label><Input value={projForm.demo} onChange={(e) => setProjForm({ ...projForm, demo: e.target.value })} placeholder="https://…" /></div>
                <div className="space-y-1"><Label>GitHub</Label><Input value={projForm.github} onChange={(e) => setProjForm({ ...projForm, github: e.target.value })} placeholder="https://github.com/…" /></div>
              </div>
              <div className="space-y-1"><Label>Descrição</Label><Textarea rows={2} value={projForm.desc} onChange={(e) => setProjForm({ ...projForm, desc: e.target.value })} placeholder="O que o projeto faz?" /></div>
              <div className="space-y-1"><Label>Aprendizados</Label><Textarea rows={2} value={projForm.learnings} onChange={(e) => setProjForm({ ...projForm, learnings: e.target.value })} placeholder="O que você aprendeu construindo?" /></div>
              <div className="flex gap-2">
                <Button onClick={saveProject}>{editingProj ? "Salvar alterações" : "Criar projeto"}</Button>
                {editingProj && <Button variant="ghost" onClick={() => { setEditingProj(null); setProjForm({ name: "", desc: "", tech: "", demo: "", github: "", learnings: "", status: "em andamento" }); }}>Cancelar</Button>}
              </div>
            </CardContent>
          </Card>

          {projects.length === 0 && <p className="text-sm text-muted-foreground">Nenhum projeto encontrado{q ? " para essa busca" : ""}. Crie o primeiro acima.</p>}
          <div className="grid gap-4 md:grid-cols-2">
            {projects.map((p: ProjectItem) => (
              <Card key={p.id}>
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between gap-2">
                    <CardTitle className="text-base">{p.name}</CardTitle>
                    <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium capitalize ${statusColor(p.status)}`}>{p.status}</span>
                  </div>
                  {p.desc && <CardDescription>{p.desc}</CardDescription>}
                </CardHeader>
                <CardContent className="space-y-2 text-sm">
                  {(p.tech ?? []).length > 0 && (
                    <div className="flex flex-wrap gap-1">{p.tech.map((t) => <Badge key={t} variant="secondary">{t}</Badge>)}</div>
                  )}
                  {p.learnings && <p><span className="font-medium">Aprendizados:</span> <span className="text-muted-foreground">{p.learnings}</span></p>}
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {safeUrl(p.demo) && <Button size="sm" variant="outline" asChild><a href={safeUrl(p.demo)} target="_blank" rel="noreferrer" className="gap-1"><ExternalLink className="size-3.5" /> Demo</a></Button>}
                    {safeUrl(p.github) && <Button size="sm" variant="outline" asChild><a href={safeUrl(p.github)} target="_blank" rel="noreferrer" className="gap-1"><ExternalLink className="size-3.5" /> GitHub</a></Button>}
                    <Button size="sm" variant="ghost" onClick={() => { setEditingProj(p.id); setProjForm({ name: p.name, desc: p.desc, tech: (p.tech ?? []).join(", "), demo: p.demo, github: p.github, learnings: p.learnings, status: p.status || "em andamento" }); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Editar</Button>
                    <Button size="icon-sm" variant="ghost" aria-label={`Excluir projeto ${p.name}`} onClick={() => { update((prev: PulsaState) => ({ ...prev, projects: prev.projects.filter((x) => x.id !== p.id) })); toast.success("Projeto excluído."); }}><Trash2 className="size-4" /></Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {tab === "notas" && (
        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle className="text-base">{editingNote ? "Editar nota" : "Nova nota"}</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-1 sm:col-span-2"><Label>Título</Label><Input value={noteForm.title} onChange={(e) => setNoteForm({ ...noteForm, title: e.target.value })} placeholder="Ex.: useEffect — quando usar" /></div>
                <div className="space-y-1"><Label>Tipo</Label>
                  <Select value={noteForm.kind} onValueChange={(v) => setNoteForm({ ...noteForm, kind: v as NoteItem["kind"] })}>
                    <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                    <SelectContent>{NOTE_KINDS.map((k) => <SelectItem key={k} value={k}>{KIND_LABEL[k]}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-1"><Label>Conteúdo</Label><Textarea rows={3} value={noteForm.content} onChange={(e) => setNoteForm({ ...noteForm, content: e.target.value })} placeholder="Explique com suas palavras…" /></div>
              <div className="space-y-1"><Label>Código (opcional)</Label><Textarea rows={4} className="font-mono text-xs" value={noteForm.code} onChange={(e) => setNoteForm({ ...noteForm, code: e.target.value })} placeholder="// cole um trecho de código" /></div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1"><Label>Dica (expansível)</Label><Input value={noteForm.tip} onChange={(e) => setNoteForm({ ...noteForm, tip: e.target.value })} placeholder="Uma dica rápida…" /></div>
                <div className="space-y-1"><Label>Solução (expansível)</Label><Input value={noteForm.solution} onChange={(e) => setNoteForm({ ...noteForm, solution: e.target.value })} placeholder="Solução do exercício/bug…" /></div>
              </div>
              <div className="flex gap-2">
                <Button onClick={saveNote}>{editingNote ? "Salvar alterações" : "Criar nota"}</Button>
                {editingNote && <Button variant="ghost" onClick={() => { setEditingNote(null); setNoteForm({ title: "", kind: "nota", content: "", code: "", tip: "", solution: "" }); }}>Cancelar</Button>}
              </div>
            </CardContent>
          </Card>

          {notes.length === 0 && <p className="text-sm text-muted-foreground">Nenhuma nota encontrada{q ? " para essa busca" : ""}. Crie a primeira acima.</p>}
          <div className="grid gap-4 md:grid-cols-2">
            {notes.map((n: NoteItem) => (
              <Card key={n.id}>
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between gap-2">
                    <CardTitle className="text-base">{n.title}</CardTitle>
                    <Badge variant="secondary">{KIND_LABEL[n.kind] ?? n.kind}</Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-2 text-sm">
                  {n.content && <p className="whitespace-pre-wrap text-muted-foreground">{n.content}</p>}
                  {n.code && (
                    <div className="relative">
                      <pre className="overflow-x-auto rounded-md bg-zinc-950 p-3 font-mono text-xs text-zinc-100">{n.code}</pre>
                      <Button size="icon-sm" variant="secondary" className="absolute right-2 top-2" aria-label={`Copiar código de ${n.title}`} onClick={() => copyText(n.id, n.code)}>
                        {copiedId === n.id ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
                      </Button>
                    </div>
                  )}
                  {n.tip && (
                    <div>
                      <button type="button" className="text-primary hover:underline" onClick={() => setOpenTip({ ...openTip, [n.id]: !openTip[n.id] })} aria-expanded={!!openTip[n.id]}>
                        {openTip[n.id] ? "Ocultar dica" : "Ver dica"}
                      </button>
                      {openTip[n.id] && <p className="mt-1 rounded bg-amber-500/10 p-2 text-xs">{n.tip}</p>}
                    </div>
                  )}
                  {n.solution && (
                    <div>
                      <button type="button" className="text-primary hover:underline" onClick={() => setOpenSolution({ ...openSolution, [n.id]: !openSolution[n.id] })} aria-expanded={!!openSolution[n.id]}>
                        {openSolution[n.id] ? "Ocultar solução" : "Ver solução"}
                      </button>
                      {openSolution[n.id] && <p className="mt-1 rounded bg-emerald-500/10 p-2 text-xs">{n.solution}</p>}
                    </div>
                  )}
                  <div className="flex flex-wrap gap-2 pt-1">
                    <Button size="sm" variant="secondary" className="gap-1" onClick={() => toFlashcard(n)}><Layers className="size-3.5" /> Virar flashcard</Button>
                    <Button size="sm" variant="ghost" className="gap-1" onClick={() => { setEditingNote(n.id); setNoteForm({ title: n.title, kind: n.kind, content: n.content, code: n.code, tip: n.tip, solution: n.solution }); window.scrollTo({ top: 0, behavior: "smooth" }); }}><Pencil className="size-3.5" /> Editar</Button>
                    <Button size="icon-sm" variant="ghost" aria-label={`Excluir nota ${n.title}`} onClick={() => { update((prev: PulsaState) => ({ ...prev, notes: prev.notes.filter((x) => x.id !== n.id) })); toast.success("Nota excluída."); }}><Trash2 className="size-4" /></Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
