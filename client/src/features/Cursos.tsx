import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  Code2,
  Copy,
  ExternalLink,
  GraduationCap,
  ListTodo,
  Pencil,
  Plus,
  Search,
  Trash2,
  TriangleAlert,
  X,
} from "lucide-react";
import { usePulsa } from "@/lib/store";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import { uid, type Course } from "@shared/pulsa";

const COLORS = ["#8b5cf6", "#22d3ee", "#e879f9", "#34d399", "#f59e0b", "#fb7185", "#60a5fa", "#facc15"];
const INSTITUTIONS = ["Alura", "FIAP", "Microsoft Learn", "Outra"];
const LEVELS = ["iniciante", "intermediário", "avançado"];
const STATUSES: Course["status"][] = ["estudando", "pausado", "concluído", "quero estudar"];

const STATUS_STYLE: Record<Course["status"], string> = {
  estudando: "bg-cyan-500/20 text-cyan-300 border-cyan-400/40",
  pausado: "bg-amber-500/20 text-amber-300 border-amber-400/40",
  "concluído": "bg-emerald-500/20 text-emerald-300 border-emerald-400/40",
  "quero estudar": "bg-violet-500/20 text-violet-300 border-violet-400/40",
};

const selectClass =
  "min-h-11 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring";

function courseProgress(course: Course) {
  const lessons = course.modules.flatMap((m) => m.lessons);
  const done = lessons.filter((l) => l.done).length;
  return { done, total: lessons.length, pct: lessons.length ? Math.round((done / lessons.length) * 100) : 0 };
}

interface CourseForm {
  name: string;
  institution: string;
  language: string;
  level: string;
  status: Course["status"];
  url: string;
  summary: string;
  color: string;
}

const emptyForm: CourseForm = {
  name: "",
  institution: "Alura",
  language: "",
  level: "iniciante",
  status: "estudando",
  url: "",
  summary: "",
  color: COLORS[0],
};

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  }
}

export default function Cursos() {
  const { state, update, addXp } = usePulsa();
  const courses: Course[] = state.courses ?? [];

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("todos");
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<CourseForm>(emptyForm);
  const [formError, setFormError] = useState("");

  const [detailId, setDetailId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [newModuleTitle, setNewModuleTitle] = useState("");
  const [lessonDraft, setLessonDraft] = useState<Record<string, string>>({});
  const [exampleTitle, setExampleTitle] = useState("");
  const [exampleCode, setExampleCode] = useState("");
  const [glossaryTerm, setGlossaryTerm] = useState("");
  const [glossaryDef, setGlossaryDef] = useState("");
  const [errorTitle, setErrorTitle] = useState("");
  const [errorFix, setErrorFix] = useState("");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return courses.filter((c) => {
      if (statusFilter !== "todos" && c.status !== statusFilter) return false;
      if (!q) return true;
      return [c.name, c.institution, c.language, c.level, c.summary]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [courses, search, statusFilter]);

  const detail = courses.find((c) => c.id === detailId) ?? null;

  function openCreate() {
    setEditingId(null);
    setForm(emptyForm);
    setFormError("");
    setFormOpen(true);
  }

  function openEdit(course: Course) {
    setEditingId(course.id);
    setForm({
      name: course.name,
      institution: INSTITUTIONS.includes(course.institution) ? course.institution : "Outra",
      language: course.language,
      level: LEVELS.includes(course.level) ? course.level : "iniciante",
      status: course.status,
      url: course.url,
      summary: course.summary,
      color: course.color || COLORS[0],
    });
    setFormError("");
    setFormOpen(true);
  }

  function saveCourse() {
    const name = form.name.trim();
    const institution = form.institution.trim();
    if (!name || !institution) {
      setFormError("Nome e instituição são obrigatórios.");
      return;
    }
    if (editingId) {
      update((d) => {
        const c = d.courses.find((x) => x.id === editingId);
        if (!c) return;
        c.name = name;
        c.institution = institution;
        c.language = form.language.trim();
        c.level = form.level;
        c.status = form.status;
        c.url = form.url.trim();
        c.summary = form.summary.trim();
        c.color = form.color;
      });
      toast.success("Curso atualizado.");
    } else {
      const course: Course = {
        id: uid(),
        name,
        institution,
        language: form.language.trim(),
        level: form.level,
        status: form.status,
        url: form.url.trim(),
        summary: form.summary.trim(),
        color: form.color,
        modules: [],
        codeExamples: [],
        glossary: [],
        errors: [],
      };
      update((d) => {
        d.courses.push(course);
      });
      toast.success("Curso criado. Bora estudar!");
    }
    setFormOpen(false);
  }

  function setStatus(courseId: string, status: Course["status"]) {
    update((d) => {
      const c = d.courses.find((x) => x.id === courseId);
      if (c) c.status = status;
    });
  }

  function removeCourse(courseId: string) {
    update((d) => {
      d.courses = d.courses.filter((c) => c.id !== courseId);
    });
    setConfirmDeleteId(null);
    if (detailId === courseId) setDetailId(null);
    toast.success("Curso removido.");
  }

  function toggleLesson(courseId: string, moduleId: string, lessonId: string) {
    const course = courses.find((c) => c.id === courseId);
    const lesson = course?.modules.find((m) => m.id === moduleId)?.lessons.find((l) => l.id === lessonId);
    if (!course || !lesson) return;
    const completing = !lesson.done;
    update((d) => {
      const l = d.courses.find((c) => c.id === courseId)?.modules.find((m) => m.id === moduleId)?.lessons.find((x) => x.id === lessonId);
      if (l) l.done = !l.done;
    });
    if (completing) {
      addXp(10);
      toast.success(`Aula concluída: ${lesson.title} (+10 XP)`);
    }
  }

  function addModule(courseId: string) {
    const title = newModuleTitle.trim();
    if (!title) return;
    update((d) => {
      const c = d.courses.find((x) => x.id === courseId);
      if (c) c.modules.push({ id: uid(), title, lessons: [] });
    });
    setNewModuleTitle("");
  }

  function removeModule(courseId: string, moduleId: string) {
    update((d) => {
      const c = d.courses.find((x) => x.id === courseId);
      if (c) c.modules = c.modules.filter((m) => m.id !== moduleId);
    });
  }

  function addLesson(courseId: string, moduleId: string) {
    const title = (lessonDraft[moduleId] ?? "").trim();
    if (!title) return;
    update((d) => {
      const m = d.courses.find((c) => c.id === courseId)?.modules.find((x) => x.id === moduleId);
      if (m) m.lessons.push({ id: uid(), title, done: false });
    });
    setLessonDraft((prev) => ({ ...prev, [moduleId]: "" }));
  }

  function removeLesson(courseId: string, moduleId: string, lessonId: string) {
    update((d) => {
      const m = d.courses.find((c) => c.id === courseId)?.modules.find((x) => x.id === moduleId);
      if (m) m.lessons = m.lessons.filter((l) => l.id !== lessonId);
    });
  }

  async function handleCopy(id: string, code: string) {
    const ok = await copyText(code);
    if (ok) {
      setCopiedId(id);
      toast.success("Código copiado!");
      window.setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 2000);
    } else {
      toast.error("Não foi possível copiar. Selecione o código manualmente.");
    }
  }

  function addExample(courseId: string) {
    const title = exampleTitle.trim();
    const code = exampleCode.trim();
    if (!title || !code) {
      toast.error("Dê um título e cole o código do exemplo.");
      return;
    }
    update((d) => {
      const c = d.courses.find((x) => x.id === courseId);
      if (c) c.codeExamples.push({ id: uid(), title, code });
    });
    setExampleTitle("");
    setExampleCode("");
    toast.success("Exemplo de código salvo.");
  }

  function removeExample(courseId: string, exampleId: string) {
    update((d) => {
      const c = d.courses.find((x) => x.id === courseId);
      if (c) c.codeExamples = c.codeExamples.filter((e) => e.id !== exampleId);
    });
  }

  function addGlossary(courseId: string) {
    const term = glossaryTerm.trim();
    const def = glossaryDef.trim();
    if (!term || !def) {
      toast.error("Termo e definição são obrigatórios.");
      return;
    }
    update((d) => {
      const c = d.courses.find((x) => x.id === courseId);
      if (c) c.glossary.push({ term, def });
    });
    setGlossaryTerm("");
    setGlossaryDef("");
  }

  function removeGlossary(courseId: string, index: number) {
    update((d) => {
      const c = d.courses.find((x) => x.id === courseId);
      if (c) c.glossary = c.glossary.filter((_, i) => i !== index);
    });
  }

  function addError(courseId: string) {
    const title = errorTitle.trim();
    const fix = errorFix.trim();
    if (!title || !fix) {
      toast.error("Descreva o erro e a correção.");
      return;
    }
    update((d) => {
      const c = d.courses.find((x) => x.id === courseId);
      if (c) c.errors.push({ title, fix });
    });
    setErrorTitle("");
    setErrorFix("");
  }

  function removeError(courseId: string, index: number) {
    update((d) => {
      const c = d.courses.find((x) => x.id === courseId);
      if (c) c.errors = c.errors.filter((_, i) => i !== index);
    });
  }

  const detailProgress = detail ? courseProgress(detail) : null;

  return (
    <section className="space-y-5" aria-label="Cursos e trilhas">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold">
            <GraduationCap className="size-7 text-violet-400" aria-hidden /> Cursos e trilhas
          </h1>
          <p className="text-sm text-muted-foreground">
            Organize suas trilhas, marque aulas concluídas e guarde código útil — cada aula vale +10 XP.
          </p>
        </div>
        <Button className="min-h-11" onClick={openCreate}>
          <Plus className="size-4" aria-hidden /> Novo curso
        </Button>
      </header>

      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nome, instituição, linguagem..."
            className="min-h-11 pl-9"
            aria-label="Buscar cursos"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className={selectClass + " sm:w-52"}
          aria-label="Filtrar por status"
        >
          <option value="todos">Todos os status</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </div>

      {courses.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
            <BookOpen className="size-10 text-violet-400" aria-hidden />
            <p className="font-medium">Nenhum curso por aqui ainda.</p>
            <p className="max-w-sm text-sm text-muted-foreground">
              Cadastre sua primeira trilha da Alura, FIAP, Microsoft Learn ou de onde você estiver estudando.
            </p>
            <Button className="min-h-11" onClick={openCreate}>
              <Plus className="size-4" aria-hidden /> Criar meu primeiro curso
            </Button>
          </CardContent>
        </Card>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
            <Search className="size-10 text-muted-foreground" aria-hidden />
            <p className="font-medium">Nada encontrado com esses filtros.</p>
            <p className="text-sm text-muted-foreground">Tente outro termo ou limpe os filtros.</p>
            <Button
              variant="outline"
              className="min-h-11"
              onClick={() => {
                setSearch("");
                setStatusFilter("todos");
              }}
            >
              Limpar filtros
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((course) => {
            const p = courseProgress(course);
            const expanded = detailId === course.id;
            return (
              <Card key={course.id} className="overflow-hidden" style={{ borderTop: `4px solid ${course.color || COLORS[0]}` }}>
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between gap-2">
                    <CardTitle className="text-base leading-snug">{course.name}</CardTitle>
                    <Badge variant="outline" className={STATUS_STYLE[course.status] ?? ""}>{course.status}</Badge>
                  </div>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    <Badge variant="secondary">{course.institution}</Badge>
                    {course.language ? <Badge variant="outline">{course.language}</Badge> : null}
                    <Badge variant="outline">{course.level}</Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  {course.summary ? <p className="line-clamp-2 text-sm text-muted-foreground">{course.summary}</p> : null}

                  <div>
                    <div className="mb-1 flex items-center justify-between text-xs text-muted-foreground">
                      <span>Progresso</span>
                      <span>{p.done}/{p.total} aulas · {p.pct}%</span>
                    </div>
                    <Progress value={p.pct} aria-label={`Progresso de ${course.name}: ${p.pct}%`} />
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Label htmlFor={`status-${course.id}`} className="sr-only">Status de {course.name}</Label>
                    <select
                      id={`status-${course.id}`}
                      value={course.status}
                      onChange={(e) => setStatus(course.id, e.target.value as Course["status"])}
                      className="min-h-11 flex-1 rounded-md border border-input bg-background px-2 py-2 text-sm"
                    >
                      {STATUSES.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                    {course.url ? (
                      <Button variant="outline" size="icon-lg" className="min-h-11 min-w-11" asChild aria-label={`Abrir ${course.name}`}>
                        <a href={course.url} target="_blank" rel="noreferrer">
                          <ExternalLink className="size-4" aria-hidden />
                        </a>
                      </Button>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <Button className="min-h-11 flex-1" onClick={() => setDetailId(expanded ? null : course.id)}>
                      {expanded ? <ChevronDown className="size-4" aria-hidden /> : <ChevronRight className="size-4" aria-hidden />}
                      {expanded ? "Fechar detalhes" : "Ver trilhas e código"}
                    </Button>
                    <Button variant="outline" size="icon-lg" className="min-h-11 min-w-11" onClick={() => openEdit(course)} aria-label={`Editar ${course.name}`}>
                      <Pencil className="size-4" aria-hidden />
                    </Button>
                    {confirmDeleteId === course.id ? (
                      <Button variant="destructive" className="min-h-11" onClick={() => removeCourse(course.id)}>
                        Confirmar exclusão
                      </Button>
                    ) : (
                      <Button variant="outline" size="icon-lg" className="min-h-11 min-w-11" onClick={() => setConfirmDeleteId(course.id)} aria-label={`Excluir ${course.name}`}>
                        <Trash2 className="size-4" aria-hidden />
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Formulário criar/editar */}
      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingId ? "Editar curso" : "Novo curso"}</DialogTitle>
            <DialogDescription>Nome e instituição são obrigatórios. O resto você pode ajustar depois.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="course-name">Nome do curso *</Label>
              <Input
                id="course-name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Ex.: JavaScript completo"
                className="min-h-11"
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="course-institution">Instituição *</Label>
                <select
                  id="course-institution"
                  value={form.institution}
                  onChange={(e) => setForm({ ...form, institution: e.target.value })}
                  className={selectClass}
                >
                  {INSTITUTIONS.map((i) => (
                    <option key={i} value={i}>{i}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="course-language">Linguagem</Label>
                <Input
                  id="course-language"
                  value={form.language}
                  onChange={(e) => setForm({ ...form, language: e.target.value })}
                  placeholder="Ex.: TypeScript"
                  className="min-h-11"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="course-level">Nível</Label>
                <select
                  id="course-level"
                  value={form.level}
                  onChange={(e) => setForm({ ...form, level: e.target.value })}
                  className={selectClass}
                >
                  {LEVELS.map((l) => (
                    <option key={l} value={l}>{l}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="course-status">Status</Label>
                <select
                  id="course-status"
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value as Course["status"] })}
                  className={selectClass}
                >
                  {STATUSES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="course-url">Link do curso</Label>
              <Input
                id="course-url"
                value={form.url}
                onChange={(e) => setForm({ ...form, url: e.target.value })}
                placeholder="https://..."
                inputMode="url"
                className="min-h-11"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="course-summary">Resumo</Label>
              <Textarea
                id="course-summary"
                value={form.summary}
                onChange={(e) => setForm({ ...form, summary: e.target.value })}
                placeholder="O que você está aprendendo nesse curso?"
                rows={3}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Cor do curso</Label>
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Cor do curso">
                {COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    role="radio"
                    aria-checked={form.color === c}
                    aria-label={`Cor ${c}`}
                    onClick={() => setForm({ ...form, color: c })}
                    className={`size-11 rounded-full border-2 transition ${form.color === c ? "scale-110 border-foreground" : "border-transparent"}`}
                    style={{ backgroundColor: c }}
                  >
                    {form.color === c ? <Check className="mx-auto size-4 text-white" aria-hidden /> : null}
                  </button>
                ))}
              </div>
            </div>
            {formError ? (
              <p role="alert" className="text-sm font-medium text-red-400">{formError}</p>
            ) : null}
          </div>
          <DialogFooter>
            <Button variant="outline" className="min-h-11" onClick={() => setFormOpen(false)}>Cancelar</Button>
            <Button className="min-h-11" onClick={saveCourse}>{editingId ? "Salvar alterações" : "Criar curso"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Detalhe do curso */}
      <Dialog open={detail !== null} onOpenChange={(open) => !open && setDetailId(null)}>
        <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-3xl">
          {detail && detailProgress ? (
            <>
              <DialogHeader>
                <DialogTitle className="flex flex-wrap items-center gap-2">
                  <span className="inline-block size-4 rounded-full" style={{ backgroundColor: detail.color || COLORS[0] }} aria-hidden />
                  {detail.name}
                </DialogTitle>
                <DialogDescription>
                  {detail.institution}
                  {detail.language ? ` · ${detail.language}` : ""} · {detail.level} · {detailProgress.done}/{detailProgress.total} aulas ({detailProgress.pct}%)
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-6">
                {detail.summary ? <p className="text-sm text-muted-foreground">{detail.summary}</p> : null}

                <section aria-label="Módulos e aulas" className="space-y-3">
                  <h3 className="flex items-center gap-2 font-semibold">
                    <ListTodo className="size-5 text-cyan-300" aria-hidden /> Módulos e aulas
                  </h3>
                  {detail.modules.length === 0 ? (
                    <p className="text-sm text-muted-foreground">Nenhum módulo ainda. Adicione o primeiro módulo abaixo.</p>
                  ) : (
                    detail.modules.map((mod) => (
                      <div key={mod.id} className="rounded-lg border p-3">
                        <div className="mb-2 flex items-center justify-between gap-2">
                          <p className="font-medium">{mod.title}</p>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="min-h-11"
                            onClick={() => removeModule(detail.id, mod.id)}
                            aria-label={`Remover módulo ${mod.title}`}
                          >
                            <Trash2 className="size-4" aria-hidden /> Remover
                          </Button>
                        </div>
                        {mod.lessons.length === 0 ? (
                          <p className="mb-2 text-sm text-muted-foreground">Sem aulas neste módulo.</p>
                        ) : (
                          <ul className="space-y-1">
                            {mod.lessons.map((lesson) => (
                              <li key={lesson.id} className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => toggleLesson(detail.id, mod.id, lesson.id)}
                                  aria-pressed={lesson.done}
                                  aria-label={`${lesson.done ? "Desmarcar" : "Concluir"} aula ${lesson.title}`}
                                  className={`flex min-h-11 flex-1 items-center gap-2 rounded-md px-2 text-left text-sm hover:bg-accent ${lesson.done ? "text-muted-foreground line-through" : ""}`}
                                >
                                  <span className={`flex size-6 shrink-0 items-center justify-center rounded border ${lesson.done ? "border-emerald-400 bg-emerald-500 text-white" : "border-muted-foreground/50"}`}>
                                    {lesson.done ? <Check className="size-4" aria-hidden /> : null}
                                  </span>
                                  {lesson.title}
                                </button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="min-h-11 min-w-11"
                                  onClick={() => removeLesson(detail.id, mod.id, lesson.id)}
                                  aria-label={`Remover aula ${lesson.title}`}
                                >
                                  <X className="size-4" aria-hidden />
                                </Button>
                              </li>
                            ))}
                          </ul>
                        )}
                        <div className="mt-2 flex gap-2">
                          <Input
                            value={lessonDraft[mod.id] ?? ""}
                            onChange={(e) => setLessonDraft({ ...lessonDraft, [mod.id]: e.target.value })}
                            onKeyDown={(e) => e.key === "Enter" && addLesson(detail.id, mod.id)}
                            placeholder="Nova aula neste módulo"
                            className="min-h-11 flex-1"
                            aria-label={`Nova aula em ${mod.title}`}
                          />
                          <Button variant="outline" className="min-h-11" onClick={() => addLesson(detail.id, mod.id)}>
                            <Plus className="size-4" aria-hidden /> Aula
                          </Button>
                        </div>
                      </div>
                    ))
                  )}
                  <div className="flex gap-2">
                    <Input
                      value={newModuleTitle}
                      onChange={(e) => setNewModuleTitle(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && addModule(detail.id)}
                      placeholder="Nome do novo módulo"
                      className="min-h-11 flex-1"
                      aria-label="Nome do novo módulo"
                    />
                    <Button className="min-h-11" onClick={() => addModule(detail.id)}>
                      <Plus className="size-4" aria-hidden /> Módulo
                    </Button>
                  </div>
                </section>

                <section aria-label="Exemplos de código" className="space-y-3">
                  <h3 className="flex items-center gap-2 font-semibold">
                    <Code2 className="size-5 text-fuchsia-300" aria-hidden /> Exemplos de código
                  </h3>
                  {detail.codeExamples.length === 0 ? (
                    <p className="text-sm text-muted-foreground">Nenhum exemplo ainda. Cole um trecho útil abaixo para copiar quando precisar.</p>
                  ) : (
                    detail.codeExamples.map((ex) => (
                      <div key={ex.id} className="overflow-hidden rounded-lg border">
                        <div className="flex items-center justify-between gap-2 bg-muted/50 px-3 py-2">
                          <p className="truncate text-sm font-medium">{ex.title}</p>
                          <div className="flex shrink-0 gap-1">
                            <Button variant="outline" size="sm" className="min-h-11" onClick={() => handleCopy(ex.id, ex.code)}>
                              {copiedId === ex.id ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
                              {copiedId === ex.id ? "Copiado!" : "Copiar"}
                            </Button>
                            <Button variant="ghost" size="icon" className="min-h-11 min-w-11" onClick={() => removeExample(detail.id, ex.id)} aria-label={`Remover exemplo ${ex.title}`}>
                              <Trash2 className="size-4" aria-hidden />
                            </Button>
                          </div>
                        </div>
                        <pre className="overflow-x-auto bg-black/60 p-3 font-mono text-xs leading-relaxed text-emerald-200"><code>{ex.code}</code></pre>
                      </div>
                    ))
                  )}
                  <div className="space-y-2 rounded-lg border p-3">
                    <Input value={exampleTitle} onChange={(e) => setExampleTitle(e.target.value)} placeholder="Título do exemplo (ex.: fetch com async/await)" className="min-h-11" aria-label="Título do exemplo de código" />
                    <Textarea value={exampleCode} onChange={(e) => setExampleCode(e.target.value)} placeholder="Cole o código aqui..." rows={4} className="font-mono text-xs" aria-label="Código do exemplo" />
                    <Button variant="outline" className="min-h-11" onClick={() => addExample(detail.id)}>
                      <Plus className="size-4" aria-hidden /> Adicionar exemplo
                    </Button>
                  </div>
                </section>

                <section aria-label="Glossário" className="space-y-3">
                  <h3 className="flex items-center gap-2 font-semibold">
                    <BookOpen className="size-5 text-amber-300" aria-hidden /> Glossário
                  </h3>
                  {detail.glossary.length === 0 ? (
                    <p className="text-sm text-muted-foreground">Nenhum termo ainda. Adicione os conceitos que você quer fixar.</p>
                  ) : (
                    <dl className="space-y-2">
                      {detail.glossary.map((g, i) => (
                        <div key={i} className="flex items-start justify-between gap-2 rounded-lg border p-3">
                          <div>
                            <dt className="font-medium">{g.term}</dt>
                            <dd className="text-sm text-muted-foreground">{g.def}</dd>
                          </div>
                          <Button variant="ghost" size="icon" className="min-h-11 min-w-11 shrink-0" onClick={() => removeGlossary(detail.id, i)} aria-label={`Remover termo ${g.term}`}>
                            <Trash2 className="size-4" aria-hidden />
                          </Button>
                        </div>
                      ))}
                    </dl>
                  )}
                  <div className="grid gap-2 sm:grid-cols-[1fr_2fr_auto]">
                    <Input value={glossaryTerm} onChange={(e) => setGlossaryTerm(e.target.value)} placeholder="Termo" className="min-h-11" aria-label="Termo do glossário" />
                    <Input value={glossaryDef} onChange={(e) => setGlossaryDef(e.target.value)} placeholder="Definição" className="min-h-11" aria-label="Definição do glossário" />
                    <Button variant="outline" className="min-h-11" onClick={() => addGlossary(detail.id)}>
                      <Plus className="size-4" aria-hidden /> Termo
                    </Button>
                  </div>
                </section>

                <section aria-label="Erros comuns" className="space-y-3">
                  <h3 className="flex items-center gap-2 font-semibold">
                    <TriangleAlert className="size-5 text-rose-300" aria-hidden /> Erros comuns
                  </h3>
                  {detail.errors.length === 0 ? (
                    <p className="text-sm text-muted-foreground">Nenhum erro registrado. Quando travar, anote aqui a correção para não repetir.</p>
                  ) : (
                    <ul className="space-y-2">
                      {detail.errors.map((er, i) => (
                        <li key={i} className="flex items-start justify-between gap-2 rounded-lg border p-3">
                          <div>
                            <p className="font-medium text-rose-300">{er.title}</p>
                            <p className="text-sm text-muted-foreground">{er.fix}</p>
                          </div>
                          <Button variant="ghost" size="icon" className="min-h-11 min-w-11 shrink-0" onClick={() => removeError(detail.id, i)} aria-label={`Remover erro ${er.title}`}>
                            <Trash2 className="size-4" aria-hidden />
                          </Button>
                        </li>
                      ))}
                    </ul>
                  )}
                  <div className="grid gap-2 sm:grid-cols-[1fr_2fr_auto]">
                    <Input value={errorTitle} onChange={(e) => setErrorTitle(e.target.value)} placeholder="O erro (ex.: Cannot read properties of undefined)" className="min-h-11" aria-label="Título do erro comum" />
                    <Input value={errorFix} onChange={(e) => setErrorFix(e.target.value)} placeholder="A correção" className="min-h-11" aria-label="Correção do erro" />
                    <Button variant="outline" className="min-h-11" onClick={() => addError(detail.id)}>
                      <Plus className="size-4" aria-hidden /> Erro
                    </Button>
                  </div>
                </section>
              </div>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </section>
  );
}
