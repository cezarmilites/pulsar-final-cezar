import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  Circle,
  Diamond,
  Download,
  MousePointer2,
  Redo2,
  Square,
  Trash2,
  Undo2,
  Workflow,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { usePulsa } from "@/lib/store";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { uid, type FlowEdge, type FlowNode } from "@shared/pulsa";

const NODE_TYPES: { value: FlowNode["type"]; label: string; defaultColor: string; defaultText: string }[] = [
  { value: "inicio", label: "Início", defaultColor: "#34d399", defaultText: "Início" },
  { value: "processo", label: "Processo", defaultColor: "#8b5cf6", defaultText: "Processo" },
  { value: "decisao", label: "Decisão", defaultColor: "#f59e0b", defaultText: "Decisão?" },
  { value: "fim", label: "Fim", defaultColor: "#fb7185", defaultText: "Fim" },
];

const COLORS = ["#8b5cf6", "#22d3ee", "#e879f9", "#34d399", "#f59e0b", "#fb7185", "#60a5fa", "#facc15"];

const NODE_W = 170;
const NODE_H = 64;
const CANVAS_W = 1400;
const CANVAS_H = 900;

const selectClass =
  "min-h-11 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring";

interface Snapshot {
  nodes: FlowNode[];
  edges: FlowEdge[];
}

const cloneSnapshot = (nodes: FlowNode[], edges: FlowEdge[]): Snapshot =>
  JSON.parse(JSON.stringify({ nodes, edges })) as Snapshot;

export default function Fluxogramas() {
  const { state, update } = usePulsa();
  const nodes: FlowNode[] = state.flowNodes ?? [];
  const edges: FlowEdge[] = state.flowEdges ?? [];

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mode, setMode] = useState<"mover" | "conectar">("mover");
  const [connectFromId, setConnectFromId] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [confirmClear, setConfirmClear] = useState(false);
  const [edgeLabelDraft, setEdgeLabelDraft] = useState("");

  const canvasRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ id: string; offsetX: number; offsetY: number } | null>(null);
  const undoStack = useRef<Snapshot[]>([]);
  const redoStack = useRef<Snapshot[]>([]);
  const [, setHistoryTick] = useState(0);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSavedJson = useRef<string>("");

  const selected = nodes.find((n) => n.id === selectedId) ?? null;
  const selectedEdges = useMemo(
    () => (selected ? edges.filter((e) => e.from === selected.id || e.to === selected.id) : []),
    [edges, selected],
  );

  const nodeById = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);

  useEffect(() => {
    setEdgeLabelDraft(selectedEdges[0]?.label ?? "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId]);

  // Salvamento com debounce local de 300ms: o update já persiste, aqui só
  // garantimos um único flush por rajada de mudanças (ex.: arrastar).
  const scheduleSave = useCallback((nextNodes: FlowNode[], nextEdges: FlowEdge[]) => {
    const payload = JSON.stringify({ nodes: nextNodes, edges: nextEdges });
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      lastSavedJson.current = payload;
    }, 300);
  }, []);

  const pushHistory = useCallback(
    (before: Snapshot) => {
      undoStack.current.push(before);
      if (undoStack.current.length > 80) undoStack.current.shift();
      redoStack.current = [];
      setHistoryTick((t) => t + 1);
    },
    [],
  );

  const commit = useCallback(
    (mutate: (nodes: FlowNode[], edges: FlowEdge[]) => void) => {
      const before = cloneSnapshot(nodes, edges);
      const draftNodes = JSON.parse(JSON.stringify(nodes)) as FlowNode[];
      const draftEdges = JSON.parse(JSON.stringify(edges)) as FlowEdge[];
      mutate(draftNodes, draftEdges);
      pushHistory(before);
      update((d) => {
        d.flowNodes = draftNodes;
        d.flowEdges = draftEdges;
      });
      scheduleSave(draftNodes, draftEdges);
    },
    [nodes, edges, pushHistory, update, scheduleSave],
  );

  function applySnapshot(snap: Snapshot) {
    const nextNodes = JSON.parse(JSON.stringify(snap.nodes)) as FlowNode[];
    const nextEdges = JSON.parse(JSON.stringify(snap.edges)) as FlowEdge[];
    update((d) => {
      d.flowNodes = nextNodes;
      d.flowEdges = nextEdges;
    });
    scheduleSave(nextNodes, nextEdges);
    if (selectedId && !nextNodes.some((n) => n.id === selectedId)) setSelectedId(null);
  }

  function undo() {
    const prev = undoStack.current.pop();
    if (!prev) return;
    redoStack.current.push(cloneSnapshot(nodes, edges));
    applySnapshot(prev);
    setHistoryTick((t) => t + 1);
    toast.success("Desfeito.");
  }

  function redo() {
    const next = redoStack.current.pop();
    if (!next) return;
    undoStack.current.push(cloneSnapshot(nodes, edges));
    applySnapshot(next);
    setHistoryTick((t) => t + 1);
    toast.success("Refeito.");
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName ?? "";
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target?.isContentEditable) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        undo();
      } else if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === "y" || (e.shiftKey && e.key.toLowerCase() === "z"))) {
        e.preventDefault();
        redo();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nodes, edges]);

  function addNode(type: FlowNode["type"]) {
    const def = NODE_TYPES.find((t) => t.value === type) ?? NODE_TYPES[1];
    const node: FlowNode = {
      id: uid(),
      type,
      x: 40 + (nodes.length % 5) * 36,
      y: 40 + (nodes.length % 6) * 44,
      text: def.defaultText,
      color: def.defaultColor,
    };
    commit((ns, es) => {
      ns.push(node);
    });
    setSelectedId(node.id);
    setMode("mover");
    toast.success(`Nó "${def.label}" adicionado.`);
  }

  function handleNodePointerDown(e: React.PointerEvent, node: FlowNode) {
    e.stopPropagation();
    setSelectedId(node.id);

    if (mode === "conectar") {
      if (!connectFromId) {
        setConnectFromId(node.id);
        toast.success(`Origem definida em "${node.text || "nó"}". Agora toque no destino.`);
        return;
      }
      if (connectFromId === node.id) {
        setConnectFromId(null);
        toast.success("Conexão cancelada.");
        return;
      }
      const fromId = connectFromId;
      const already = edges.some((ed) => ed.from === fromId && ed.to === node.id);
      setConnectFromId(null);
      if (already) {
        toast.error("Essa conexão já existe.");
        return;
      }
      commit((ns, es) => {
        es.push({ id: uid(), from: fromId, to: node.id, label: "" });
      });
      toast.success("Nós conectados.");
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    dragRef.current = {
      id: node.id,
      offsetX: (e.clientX - rect.left) / zoom - node.x,
      offsetY: (e.clientY - rect.top) / zoom - node.y,
    };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }

  function handlePointerMove(e: React.PointerEvent) {
    const drag = dragRef.current;
    const canvas = canvasRef.current;
    if (!drag || !canvas) return;
    const rect = canvas.getBoundingClientRect();
    const rawX = (e.clientX - rect.left) / zoom - drag.offsetX;
    const rawY = (e.clientY - rect.top) / zoom - drag.offsetY;
    const x = Math.max(0, Math.min(CANVAS_W - NODE_W, rawX));
    const y = Math.max(0, Math.min(CANVAS_H - NODE_H, rawY));
    // Atualização leve durante o arraste (sem empilhar histórico a cada pixel).
    update((d) => {
      const n = d.flowNodes.find((x) => x.id === drag.id);
      if (n) {
        n.x = Math.round(x);
        n.y = Math.round(y);
      }
    });
  }

  function handlePointerUp() {
    if (!dragRef.current) return;
    dragRef.current = null;
    const current = (state.flowNodes ?? []) as FlowNode[];
    scheduleSave(current, edges);
  }

  function updateSelected(patch: Partial<FlowNode>) {
    if (!selected) return;
    commit((ns) => {
      const n = ns.find((x) => x.id === selected.id);
      if (n) Object.assign(n, patch);
    });
  }

  function deleteSelected() {
    if (!selected) return;
    const id = selected.id;
    commit((ns, es) => {
      const keptNodes = ns.filter((n) => n.id !== id);
      ns.length = 0;
      ns.push(...keptNodes);
      const keptEdges = es.filter((e) => e.from !== id && e.to !== id);
      es.length = 0;
      es.push(...keptEdges);
    });
    setSelectedId(null);
    if (connectFromId === id) setConnectFromId(null);
    toast.success("Nó removido (e suas conexões).");
  }

  function deleteEdge(edgeId: string) {
    commit((ns, es) => {
      const kept = es.filter((e) => e.id !== edgeId);
      es.length = 0;
      es.push(...kept);
    });
  }

  function saveEdgeLabel(edgeId: string, label: string) {
    commit((ns, es) => {
      const ed = es.find((e) => e.id === edgeId);
      if (ed) ed.label = label;
    });
  }

  function clearAll() {
    commit((ns, es) => {
      ns.length = 0;
      es.length = 0;
    });
    setSelectedId(null);
    setConnectFromId(null);
    setConfirmClear(false);
    toast.success("Fluxograma limpo. Dá para desfazer com Ctrl+Z.");
  }

  function exportJson() {
    const payload = JSON.stringify({ nodes, edges }, null, 2);
    const blob = new Blob([payload], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "fluxograma-pulsa.json";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success("Fluxograma exportado em JSON.");
  }

  function clampZoom(value: number) {
    return Math.max(0.5, Math.min(1.5, Math.round(value * 100) / 100));
  }

  const canUndo = undoStack.current.length > 0;
  const canRedo = redoStack.current.length > 0;
  const zoomPct = Math.round(zoom * 100);

  return (
    <section className="space-y-5" aria-label="Editor de fluxogramas">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold">
            <Workflow className="size-7 text-fuchsia-300" aria-hidden /> Fluxogramas
          </h1>
          <p className="text-sm text-muted-foreground">
            Arraste os nós, conecte com o modo “Conectar” e edite no painel. Salvamento automático a cada mudança.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" className="min-h-11" onClick={undo} disabled={!canUndo} aria-label="Desfazer (Ctrl+Z)">
            <Undo2 className="size-4" aria-hidden /> Desfazer
          </Button>
          <Button variant="outline" className="min-h-11" onClick={redo} disabled={!canRedo} aria-label="Refazer (Ctrl+Y)">
            <Redo2 className="size-4" aria-hidden /> Refazer
          </Button>
          <Button variant="outline" className="min-h-11" onClick={exportJson}>
            <Download className="size-4" aria-hidden /> Exportar JSON
          </Button>
          {confirmClear ? (
            <Button variant="destructive" className="min-h-11" onClick={clearAll}>
              Confirmar limpeza
            </Button>
          ) : (
            <Button variant="outline" className="min-h-11" onClick={() => setConfirmClear(true)}>
              <Trash2 className="size-4" aria-hidden /> Limpar
            </Button>
          )}
        </div>
      </header>

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex rounded-lg border p-1" role="group" aria-label="Modo do editor">
          <Button
            variant={mode === "mover" ? "default" : "ghost"}
            className="min-h-11"
            onClick={() => {
              setMode("mover");
              setConnectFromId(null);
            }}
            aria-pressed={mode === "mover"}
          >
            <MousePointer2 className="size-4" aria-hidden /> Mover
          </Button>
          <Button
            variant={mode === "conectar" ? "default" : "ghost"}
            className="min-h-11"
            onClick={() => {
              setMode("conectar");
              setConnectFromId(null);
            }}
            aria-pressed={mode === "conectar"}
          >
            Conectar
          </Button>
        </div>

        <span className="text-sm text-muted-foreground" aria-live="polite">
          {mode === "conectar"
            ? connectFromId
              ? `Toque no nó de destino (origem: ${nodeById.get(connectFromId)?.text || "nó"}). Toque de novo na origem para cancelar.`
              : "Modo conectar: toque no nó de origem e depois no destino."
            : "Modo mover: arraste os nós para reorganizar."}
        </span>

        <div className="ml-auto flex items-center gap-1" role="group" aria-label="Zoom">
          <Button variant="outline" size="icon-lg" className="min-h-11 min-w-11" onClick={() => setZoom((z) => clampZoom(z - 0.1))} disabled={zoom <= 0.5} aria-label="Diminuir zoom">
            <ZoomOut className="size-4" aria-hidden />
          </Button>
          <span className="min-w-14 text-center text-sm font-medium" aria-label={`Zoom atual ${zoomPct}%`}>{zoomPct}%</span>
          <Button variant="outline" size="icon-lg" className="min-h-11 min-w-11" onClick={() => setZoom((z) => clampZoom(z + 0.1))} disabled={zoom >= 1.5} aria-label="Aumentar zoom">
            <ZoomIn className="size-4" aria-hidden />
          </Button>
          <Button variant="outline" className="min-h-11" onClick={() => setZoom(1)}>100%</Button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Adicionar nó">
        <Button className="min-h-11" onClick={() => addNode("inicio")}>
          <Circle className="size-4" aria-hidden /> Início
        </Button>
        <Button className="min-h-11" variant="secondary" onClick={() => addNode("processo")}>
          <Square className="size-4" aria-hidden /> Processo
        </Button>
        <Button className="min-h-11" variant="outline" onClick={() => addNode("decisao")}>
          <Diamond className="size-4" aria-hidden /> Decisão
        </Button>
        <Button className="min-h-11" variant="outline" onClick={() => addNode("fim")}>
          <Circle className="size-4" aria-hidden /> Fim
        </Button>
      </div>

      {nodes.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
            <Workflow className="size-10 text-fuchsia-300" aria-hidden />
            <p className="font-medium">Canvas vazio — hora de desenhar o raciocínio.</p>
            <p className="max-w-md text-sm text-muted-foreground">
              Adicione um nó de Início, ligue os Processos, marque as Decisões e feche com o Fim.
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              <Button className="min-h-11" onClick={() => addNode("inicio")}>Adicionar Início</Button>
              <Button className="min-h-11" variant="outline" onClick={() => addNode("processo")}>Adicionar Processo</Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <div className="overflow-auto rounded-xl border bg-background/60">
          <div
            ref={canvasRef}
            className="relative touch-none select-none"
            style={{
              width: CANVAS_W * zoom,
              height: CANVAS_H * zoom,
              backgroundImage:
                "linear-gradient(to right, rgba(148,163,184,0.14) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.14) 1px, transparent 1px)",
              backgroundSize: `${28 * zoom}px ${28 * zoom}px`,
            }}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerLeave={handlePointerUp}
            onClick={() => {
              setSelectedId(null);
              setConnectFromId(null);
            }}
            role="application"
            aria-label="Canvas do fluxograma. Use os botões para adicionar nós e o painel para editar."
          >
            <div
              className="absolute left-0 top-0 origin-top-left"
              style={{ width: CANVAS_W, height: CANVAS_H, transform: `scale(${zoom})` }}
            >
              <svg className="absolute inset-0" width={CANVAS_W} height={CANVAS_H} aria-hidden="true">
                <defs>
                  <marker id="pulsa-arrow" markerWidth="10" markerHeight="10" refX="8" refY="3" orient="auto" markerUnits="strokeWidth">
                    <path d="M0,0 L8,3 L0,6 Z" fill="#94a3b8" />
                  </marker>
                </defs>
                {edges.map((edge) => {
                  const from = nodeById.get(edge.from);
                  const to = nodeById.get(edge.to);
                  if (!from || !to) return null;
                  const x1 = from.x + NODE_W / 2;
                  const y1 = from.y + NODE_H / 2;
                  const x2 = to.x + NODE_W / 2;
                  const y2 = to.y + NODE_H / 2;
                  const midX = (x1 + x2) / 2;
                  const midY = (y1 + y2) / 2;
                  return (
                    <g key={edge.id}>
                      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#94a3b8" strokeWidth={2} markerEnd="url(#pulsa-arrow)" />
                      {edge.label ? (
                        <text x={midX} y={midY - 6} textAnchor="middle" fontSize="12" fill="#e2e8f0" style={{ paintOrder: "stroke", stroke: "#0f172a", strokeWidth: 4 }}>
                          {edge.label}
                        </text>
                      ) : null}
                    </g>
                  );
                })}
              </svg>

              {nodes.map((node) => {
                const isSelected = selectedId === node.id;
                const isOrigin = connectFromId === node.id;
                const clip =
                  node.type === "decisao"
                    ? "polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)"
                    : undefined;
                return (
                  <div
                    key={node.id}
                    role="button"
                    tabIndex={0}
                    aria-label={`Nó ${node.type}: ${node.text || "sem texto"}${isOrigin ? " (origem da conexão)" : ""}`}
                    aria-pressed={isSelected}
                    onPointerDown={(e) => handleNodePointerDown(e, node)}
                    onClick={(e) => e.stopPropagation()}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setSelectedId(node.id);
                        if (mode === "conectar") {
                          if (!connectFromId) setConnectFromId(node.id);
                          else if (connectFromId !== node.id) {
                            const fromId = connectFromId;
                            setConnectFromId(null);
                            if (!edges.some((ed) => ed.from === fromId && ed.to === node.id)) {
                              commit((ns, es) => {
                                es.push({ id: uid(), from: fromId, to: node.id, label: "" });
                              });
                              toast.success("Nós conectados.");
                            }
                          }
                        }
                      }
                    }}
                    className={`absolute flex items-center justify-center px-5 text-center text-sm font-semibold text-white shadow-lg outline-none transition ${mode === "mover" ? "cursor-grab active:cursor-grabbing" : "cursor-pointer"} ${isSelected ? "ring-4 ring-white/70 ring-offset-2 ring-offset-transparent" : ""} ${isOrigin ? "ring-4 ring-cyan-300" : ""}`}
                    style={{
                      left: node.x,
                      top: node.y,
                      width: NODE_W,
                      height: NODE_H,
                      backgroundColor: node.color || "#8b5cf6",
                      borderRadius: node.type === "inicio" || node.type === "fim" ? 999 : node.type === "processo" ? 10 : 0,
                      clipPath: clip,
                    }}
                  >
                    <span className="pointer-events-none line-clamp-2 max-w-full px-2" style={{ textShadow: "0 1px 3px rgba(0,0,0,0.55)" }}>
                      {node.text || "(sem texto)"}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <aside className="space-y-4" aria-label="Painel do nó selecionado">
          <Card>
            <CardContent className="space-y-4 pt-6">
              <div className="flex items-center justify-between">
                <h2 className="font-semibold">Nó selecionado</h2>
                {selected ? <Badge variant="secondary">{NODE_TYPES.find((t) => t.value === selected.type)?.label}</Badge> : null}
              </div>

              {!selected ? (
                <div className="space-y-2 text-sm text-muted-foreground">
                  <p>Nenhum nó selecionado.</p>
                  <p>Toque em um nó do canvas para editar texto, cor e tipo — e dar nome às conexões.</p>
                </div>
              ) : (
                <>
                  <div className="space-y-1.5">
                    <Label htmlFor="flow-node-text">Texto do nó</Label>
                    <Textarea
                      id="flow-node-text"
                      value={selected.text}
                      onChange={(e) => updateSelected({ text: e.target.value })}
                      rows={3}
                      placeholder="Descreva este passo..."
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="flow-node-type">Tipo</Label>
                    <select
                      id="flow-node-type"
                      value={selected.type}
                      onChange={(e) => updateSelected({ type: e.target.value as FlowNode["type"] })}
                      className={selectClass}
                    >
                      {NODE_TYPES.map((t) => (
                        <option key={t.value} value={t.value}>{t.label}</option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <Label>Cor do nó</Label>
                    <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Cor do nó">
                      {COLORS.map((c) => (
                        <button
                          key={c}
                          type="button"
                          role="radio"
                          aria-checked={selected.color === c}
                          aria-label={`Cor ${c}`}
                          onClick={() => updateSelected({ color: c })}
                          className={`size-11 rounded-full border-2 transition ${selected.color === c ? "scale-110 border-foreground" : "border-transparent"}`}
                          style={{ backgroundColor: c }}
                        />
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <h3 className="text-sm font-medium">Conexões deste nó ({selectedEdges.length})</h3>
                    {selectedEdges.length === 0 ? (
                      <p className="text-sm text-muted-foreground">
                        Sem conexões. Use o modo “Conectar”: toque neste nó e depois no destino.
                      </p>
                    ) : (
                      selectedEdges.map((edge) => {
                        const otherId = edge.from === selected.id ? edge.to : edge.from;
                        const other = nodeById.get(otherId);
                        const direction = edge.from === selected.id ? "para" : "de";
                        const draftKey = edge.id;
                        const isDrafting = edgeLabelDraft !== (edge.label ?? "") || edge.id === selectedEdges[0]?.id;
                        return (
                          <div key={edge.id} className="space-y-2 rounded-lg border p-3">
                            <p className="text-xs text-muted-foreground">
                              {direction} <span className="font-medium text-foreground">{other?.text || "nó removido"}</span>
                            </p>
                            <div className="flex gap-2">
                              <input
                                key={`${edge.id}-${selectedId}`}
                                defaultValue={edge.label ?? ""}
                                onChange={(e) => setEdgeLabelDraft(e.target.value)}
                                placeholder="Rótulo da seta (ex.: sim / não)"
                                className="min-h-11 flex-1 rounded-md border border-input bg-background px-3 py-2 text-sm"
                                aria-label="Rótulo da conexão"
                                data-edge-draft={draftKey}
                                ref={(el) => {
                                  if (el && isDrafting && document.activeElement !== el) {
                                    // mantém o valor digitado durante a digitação
                                  }
                                }}
                              />
                              <Button
                                variant="outline"
                                className="min-h-11"
                                onClick={() => {
                                  const input = document.querySelector<HTMLInputElement>(`[data-edge-draft="${draftKey}"]`);
                                  saveEdgeLabel(edge.id, input?.value ?? edgeLabelDraft);
                                  toast.success("Rótulo da conexão salvo.");
                                }}
                              >
                                Salvar
                              </Button>
                              <Button variant="ghost" size="icon-lg" className="min-h-11 min-w-11" onClick={() => deleteEdge(edge.id)} aria-label="Remover conexão">
                                <Trash2 className="size-4" aria-hidden />
                              </Button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>

                  <Button variant="destructive" className="min-h-11 w-full" onClick={deleteSelected}>
                    <Trash2 className="size-4" aria-hidden /> Excluir nó e suas conexões
                  </Button>
                </>
              )}

              <p className="text-xs text-muted-foreground">
                Atalhos: Ctrl+Z desfazer · Ctrl+Y refazer. O fluxograma salva automaticamente no seu Pulsa.
              </p>
            </CardContent>
          </Card>
        </aside>
      </div>
    </section>
  );
}
