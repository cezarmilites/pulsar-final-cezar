import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  CalendarDays,
  Check,
  KanbanSquare,
  Pencil,
  Plus,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import { usePulsa } from "@/lib/store";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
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
import { KANBAN_COLUMNS, localDate, uid, type Course, type TaskItem } from "@shared/pulsa";

const PRIORITIES: TaskItem["priority"][] = ["baixa", "média", "alta"];

const PRIORITY_STYLE: Record<TaskItem["priority"], string> = {
  alta: "bg-rose-500/20 text-rose-300 border-rose-400/40",
  "média": "bg-amber-500/20 text-amber-300 border-amber-400/40",
  baixa: "bg-cyan-500/20 text-cyan-300 border-cyan-400/40",
};

const COLUMN_DOT: Record<string, string> = {
  Ideias: "#facc15",
  "A fazer": "#60a5fa",
  Estudando: "#22d3ee",
  "Em prática": "#e879f9",
  Revisar: "#fb923c",
  "Concluído": "#34d399",
};

const selectClass =
  "min-h-11 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring";

interface TaskForm {
  title: string;
  desc: string;
  priority: TaskItem["priority"];
  due: string;
  tags: string;
  courseId: string;
  column: string;
  checklist: { id: string; text: string; done: boolean }[];
}

const emptyForm = (): TaskForm => ({
  title: "",
  desc: "",
  priority: "média",
  due: "",
  tags: "",
  courseId: "",
  column: "A fazer",
  checklist: [{ id: uid(), text: "", done: false }],
});

function parseTags(raw: string): string[] {
  return raw
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);
}

function isOverdue(task: TaskItem): boolean {
  return Boolean(task.due) && task.due < localDate() && task.column !== "Concluído";
}

function formatDue(due: string): string {
  if (!due) return "";
  const [y, m, d] = due.split("-");
  return y && m && d ? `${d}/${m}/${y}` : due;
}

export default function Kanban() {
  const { state, update, addXp } = usePulsa();
  const tasks: TaskItem[] = state.tasks ?? [];
  const courses: Course[] = state.courses ?? [];

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<TaskForm>(emptyForm);
  const [formError, setFormError] = useState("");
  const [dragOverColumn, setDragOverColumn] = useState<string | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const courseName = useMemo<((id: string) => string)>(() => {
    const map = new Map(courses.map((c) => [c.id, c.name]));
    return (id: string) => map.get(id) ?? "";
  }, [courses]);

  const tasksByColumn = useMemo(() => {
    const map = new Map<string, TaskItem[]>();
    for (const col of KANBAN_COLUMNS) map.set(col, []);
    for (const t of tasks) {
      if (!map.has(t.column)) map.set(t.column, []);
      map.get(t.column)!.push(t);
    }
    return map;
  }, [tasks]);

  function moveTask(taskId: string, column: string) {
    const task = tasks.find((t) => t.id === taskId);
    if (!task || task.column === column) return;
    const completing = column === "Concluído";
    update((d) => {
      const t = d.tasks.find((x) => x.id === taskId);
      if (t) t.column = column;
    });
    if (completing) {
      addXp(15);
      toast.success(`"${task.title}" concluído (+15 XP)`);
    }
  }

  function openCreate(column = "A fazer") {
    setEditingId(null);
    setForm({ ...emptyForm(), column });
    setFormError("");
    setFormOpen(true);
  }

  function openEdit(task: TaskItem) {
    setEditingId(task.id);
    setForm({
      title: task.title,
      desc: task.desc,
      priority: task.priority,
      due: task.due,
      tags: task.tags.join(", "),
      courseId: task.courseId,
      column: task.column,
      checklist: task.checklist.length
        ? task.checklist.map((c) => ({ ...c }))
        : [{ id: uid(), text: "", done: false }],
    });
    setFormError("");
    setFormOpen(true);
  }

  function saveTask() {
    const title = form.title.trim();
    if (!title) {
      setFormError("O título do cartão é obrigatório.");
      return;
    }
    const checklist = form.checklist
      .filter((c) => c.text.trim())
      .map((c) => ({ id: c.id || uid(), text: c.text.trim(), done: c.done }));
    const data = {
      title,
      desc: form.desc.trim(),
      priority: form.priority,
      due: form.due,
      tags: parseTags(form.tags),
      courseId: form.courseId,
      column: form.column,
      checklist,
    };
    if (editingId) {
      const before = tasks.find((t) => t.id === editingId);
      const completing = before ? before.column !== "Concluído" && data.column === "Concluído" : false;
      update((d) => {
        const t = d.tasks.find((x) => x.id === editingId);
        if (t) Object.assign(t, data);
      });
      if (completing) {
        addXp(15);
        toast.success(`"${title}" concluído (+15 XP)`);
      } else {
        toast.success("Cartão atualizado.");
      }
    } else {
      const task: TaskItem = { id: uid(), ...data };
      update((d) => {
        d.tasks.push(task);
      });
      if (data.column === "Concluído") {
        addXp(15);
        toast.success(`"${title}" concluído (+15 XP)`);
      } else {
        toast.success("Cartão criado.");
      }
    }
    setFormOpen(false);
  }

  function removeTask(taskId: string) {
    update((d) => {
      d.tasks = d.tasks.filter((t) => t.id !== taskId);
    });
    setConfirmDeleteId(null);
    toast.success("Cartão excluído.");
  }

  function updateChecklistItem(id: string, patch: Partial<{ text: string; done: boolean }>) {
    setForm((prev) => ({
      ...prev,
      checklist: prev.checklist.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    }));
  }

  return (
    <section className="space-y-5" aria-label="Quadro Kanban de estudos">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold">
            <KanbanSquare className="size-7 text-cyan-300" aria-hidden /> Quadro de estudos
          </h1>
          <p className="text-sm text-muted-foreground">
            Arraste os cartões entre as colunas — ou use o seletor em cada cartão. Mover para “Concluído” vale +15 XP.
          </p>
        </div>
        <Button className="min-h-11" onClick={() => openCreate()}>
          <Plus className="size-4" aria-hidden /> Novo cartão
        </Button>
      </header>

      {tasks.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
            <KanbanSquare className="size-10 text-cyan-300" aria-hidden />
            <p className="font-medium">Seu quadro está vazio.</p>
            <p className="max-w-sm text-sm text-muted-foreground">
              Crie o primeiro cartão com uma ideia, uma aula para assistir ou um exercício para praticar.
            </p>
            <Button className="min-h-11" onClick={() => openCreate()}>
              <Plus className="size-4" aria-hidden /> Criar primeiro cartão
            </Button>
          </CardContent>
        </Card>
      ) : null}

      <div className="flex gap-4 overflow-x-auto pb-4" role="list" aria-label="Colunas do Kanban">
        {KANBAN_COLUMNS.map((column) => {
          const colTasks = tasksByColumn.get(column) ?? [];
          const highlighted = dragOverColumn === column;
          return (
            <div
              key={column}
              role="listitem"
              className={`flex w-72 shrink-0 flex-col rounded-xl border bg-muted/20 transition ${highlighted ? "border-cyan-400 bg-cyan-400/10 ring-2 ring-cyan-400/50" : "border-border"}`}
              onDragOver={(e) => {
                e.preventDefault();
                e.dataTransfer.dropEffect = "move";
                setDragOverColumn(column);
              }}
              onDragLeave={() => setDragOverColumn((cur) => (cur === column ? null : cur))}
              onDrop={(e) => {
                e.preventDefault();
                setDragOverColumn(null);
                const id = e.dataTransfer.getData("text/plain") || draggingId;
                if (id) moveTask(id, column);
                setDraggingId(null);
              }}
            >
              <div className="flex items-center justify-between px-3 pb-1 pt-3">
                <h2 className="flex items-center gap-2 text-sm font-semibold">
                  <span className="size-2.5 rounded-full" style={{ backgroundColor: COLUMN_DOT[column] ?? "#8b5cf6" }} aria-hidden />
                  {column}
                  <Badge variant="secondary" aria-label={`${colTasks.length} cartões`}>{colTasks.length}</Badge>
                </h2>
                <Button
                  variant="ghost"
                  size="icon"
                  className="min-h-11 min-w-11"
                  onClick={() => openCreate(column)}
                  aria-label={`Novo cartão em ${column}`}
                >
                  <Plus className="size-4" aria-hidden />
                </Button>
              </div>

              <div className="flex flex-1 flex-col gap-2.5 p-2.5 pt-1">
                {colTasks.length === 0 ? (
                  <p className="rounded-lg border border-dashed p-4 text-center text-xs text-muted-foreground">
                    Nenhum cartão aqui. Arraste um cartão ou toque em + para criar.
                  </p>
                ) : (
                  colTasks.map((task) => {
                    const done = task.checklist.filter((c) => c.done).length;
                    const total = task.checklist.length;
                    const pct = total ? Math.round((done / total) * 100) : 0;
                    const overdue = isOverdue(task);
                    const related = task.courseId ? courseName(task.courseId) : "";
                    return (
                      <article
                        key={task.id}
                        draggable
                        onDragStart={(e) => {
                          e.dataTransfer.setData("text/plain", task.id);
                          e.dataTransfer.effectAllowed = "move";
                          setDraggingId(task.id);
                        }}
                        onDragEnd={() => {
                          setDraggingId(null);
                          setDragOverColumn(null);
                        }}
                        className={`cursor-grab rounded-lg border bg-card p-3 shadow-sm active:cursor-grabbing ${draggingId === task.id ? "opacity-50" : ""}`}
                        aria-label={`Cartão ${task.title}`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-sm font-semibold leading-snug">{task.title}</p>
                          <Badge variant="outline" className={PRIORITY_STYLE[task.priority] ?? ""}>{task.priority}</Badge>
                        </div>

                        {task.desc ? <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{task.desc}</p> : null}

                        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
                          {task.due ? (
                            <span className={`inline-flex items-center gap-1 ${overdue ? "font-semibold text-red-400" : "text-muted-foreground"}`}>
                              <CalendarDays className="size-3.5" aria-hidden />
                              {formatDue(task.due)}
                              {overdue ? " · vencido" : ""}
                            </span>
                          ) : null}
                          {related ? (
                            <Badge variant="secondary" className="max-w-full truncate">
                              {related}
                            </Badge>
                          ) : null}
                        </div>

                        {task.tags.length ? (
                          <div className="mt-1.5 flex flex-wrap gap-1">
                            {task.tags.map((tag) => (
                              <span key={tag} className="inline-flex items-center gap-0.5 rounded-full bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground">
                                <Tag className="size-3" aria-hidden />{tag}
                              </span>
                            ))}
                          </div>
                        ) : null}

                        {total ? (
                          <div className="mt-2">
                            <div className="mb-1 flex items-center justify-between text-[11px] text-muted-foreground">
                              <span>Checklist</span>
                              <span>{done}/{total}</span>
                            </div>
                            <Progress value={pct} className="h-1.5" aria-label={`Checklist de ${task.title}: ${done} de ${total}`} />
                          </div>
                        ) : null}

                        <div className="mt-3 flex items-center gap-1.5">
                          <Label htmlFor={`col-${task.id}`} className="sr-only">Mover {task.title} para a coluna</Label>
                          <select
                            id={`col-${task.id}`}
                            value={task.column}
                            onChange={(e) => moveTask(task.id, e.target.value)}
                            className="min-h-11 flex-1 rounded-md border border-input bg-background px-2 py-2 text-xs"
                          >
                            {KANBAN_COLUMNS.map((c) => (
                              <option key={c} value={c}>{c}</option>
                            ))}
                          </select>
                          <Button variant="outline" size="icon-lg" className="min-h-11 min-w-11" onClick={() => openEdit(task)} aria-label={`Editar ${task.title}`}>
                            <Pencil className="size-4" aria-hidden />
                          </Button>
                          {confirmDeleteId === task.id ? (
                            <Button variant="destructive" className="min-h-11" onClick={() => removeTask(task.id)}>
                              Confirmar
                            </Button>
                          ) : (
                            <Button variant="outline" size="icon-lg" className="min-h-11 min-w-11" onClick={() => setConfirmDeleteId(task.id)} aria-label={`Excluir ${task.title}`}>
                              <Trash2 className="size-4" aria-hidden />
                            </Button>
                          )}
                        </div>
                      </article>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingId ? "Editar cartão" : "Novo cartão"}</DialogTitle>
            <DialogDescription>Só o título é obrigatório. Marque o checklist aqui dentro do editor.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="task-title">Título *</Label>
              <Input id="task-title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Ex.: Assistir aula de flexbox" className="min-h-11" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="task-desc">Descrição</Label>
              <Textarea id="task-desc" value={form.desc} onChange={(e) => setForm({ ...form, desc: e.target.value })} placeholder="Detalhes, links, observações..." rows={3} />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="task-column">Coluna</Label>
                <select id="task-column" value={form.column} onChange={(e) => setForm({ ...form, column: e.target.value })} className={selectClass}>
                  {KANBAN_COLUMNS.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="task-priority">Prioridade</Label>
                <select id="task-priority" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value as TaskItem["priority"] })} className={selectClass}>
                  {PRIORITIES.map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="task-due">Prazo</Label>
                <Input id="task-due" type="date" value={form.due} onChange={(e) => setForm({ ...form, due: e.target.value })} className="min-h-11" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="task-course">Curso relacionado</Label>
                <select id="task-course" value={form.courseId} onChange={(e) => setForm({ ...form, courseId: e.target.value })} className={selectClass}>
                  <option value="">Nenhum curso</option>
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="task-tags">Tags (separadas por vírgula)</Label>
              <Input id="task-tags" value={form.tags} onChange={(e) => setForm({ ...form, tags: e.target.value })} placeholder="ex.: revisão, prova, javascript" className="min-h-11" />
            </div>

            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">Checklist</legend>
              {form.checklist.map((item) => (
                <div key={item.id} className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => updateChecklistItem(item.id, { done: !item.done })}
                    aria-pressed={item.done}
                    aria-label={item.done ? "Desmarcar item" : "Marcar item como feito"}
                    className={`flex size-11 shrink-0 items-center justify-center rounded-md border ${item.done ? "border-emerald-400 bg-emerald-500 text-white" : "border-input"}`}
                  >
                    {item.done ? <Check className="size-5" aria-hidden /> : null}
                  </button>
                  <Input
                    value={item.text}
                    onChange={(e) => updateChecklistItem(item.id, { text: e.target.value })}
                    placeholder="Item do checklist"
                    className="min-h-11 flex-1"
                    aria-label="Texto do item do checklist"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="min-h-11 min-w-11 shrink-0"
                    onClick={() => setForm((prev) => ({ ...prev, checklist: prev.checklist.filter((c) => c.id !== item.id) }))}
                    aria-label="Remover item do checklist"
                  >
                    <X className="size-4" aria-hidden />
                  </Button>
                </div>
              ))}
              <Button
                type="button"
                variant="outline"
                className="min-h-11"
                onClick={() => setForm((prev) => ({ ...prev, checklist: [...prev.checklist, { id: uid(), text: "", done: false }] }))}
              >
                <Plus className="size-4" aria-hidden /> Adicionar item
              </Button>
            </fieldset>

            {formError ? <p role="alert" className="text-sm font-medium text-red-400">{formError}</p> : null}
          </div>
          <DialogFooter>
            <Button variant="outline" className="min-h-11" onClick={() => setFormOpen(false)}>Cancelar</Button>
            <Button className="min-h-11" onClick={saveTask}>{editingId ? "Salvar alterações" : "Criar cartão"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
