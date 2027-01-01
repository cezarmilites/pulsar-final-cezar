import {
  addDays,
  localDate,
  uid,
  DREAMS_SEED,
  FINANCE_DEFAULTS,
  type PulsaState,
  cleanDemoData,
} from "@shared/pulsa";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { trpc } from "./trpc";

export type SaveStatus = "salvo" | "salvando" | "erro";

export interface PulsaContextValue {
  state: PulsaState;
  update: (mut: (s: PulsaState) => PulsaState | void) => void;
  addXp: (n: number) => void;
  saveStatus: SaveStatus;
  syncNow: () => Promise<void>;
}

const PulsaContext = createContext<PulsaContextValue | null>(null);

const DEVICE_KEY = "pulsa2-device";
const STATE_KEY = "pulsa2-state-v1";
const SAVE_DEBOUNCE_MS = 800;

function getDeviceId(): string {
  try {
    let id = localStorage.getItem(DEVICE_KEY);
    if (!id) {
      id = uid();
      localStorage.setItem(DEVICE_KEY, id);
    }
    return id;
  } catch {
    return "dispositivo-local";
  }
}

function clone<T>(value: T): T {
  if (typeof structuredClone === "function") return structuredClone(value);
  return JSON.parse(JSON.stringify(value)) as T;
}

/** Estado inicial rico e totalmente editável (primeira visita). */
function localDateString(d = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function seedState(): PulsaState {
  const today = localDate();
  const tomorrow = addDays(today, 1);
  const in3Days = addDays(today, 3);
  const yesterday = addDays(today, -1);

  const courses: PulsaState["courses"] = [
    {
      id: uid(),
      name: "JavaScript: primeiros passos",
      institution: "Alura",
      language: "JavaScript",
      level: "Iniciante",
      url: "https://www.alura.com.br",
      status: "estudando",
      color: "#8b5cf6",
      summary:
        "Fundamentos de JavaScript: variáveis, funções, arrays e DOM — a base para tudo que vem depois.",
      modules: [
        {
          id: uid(),
          title: "Variáveis e tipos",
          lessons: [
            { id: uid(), title: "let, const e var", done: true },
            { id: uid(), title: "Strings, números e booleanos", done: true },
            { id: uid(), title: "Template literals", done: false },
          ],
        },
        {
          id: uid(),
          title: "Funções e arrays",
          lessons: [
            { id: uid(), title: "Declarar e invocar funções", done: true },
            { id: uid(), title: "map, filter e reduce", done: false },
            { id: uid(), title: "Arrow functions", done: false },
          ],
        },
      ],
      codeExamples: [
        {
          id: uid(),
          title: "map para transformar uma lista",
          code: [
            "const precos = [10, 20, 30];",
            "const comTaxa = precos.map((preco) => preco * 1.1);",
            "console.log(comTaxa); // [11, 22, 33]",
          ].join("\n"),
        },
      ],
      glossary: [
        { term: "Variável", def: "Um nome que guarda um valor para ser usado depois." },
        { term: "Função", def: "Bloco de código reutilizável que recebe entradas e pode devolver um resultado." },
        { term: "Array", def: "Lista ordenada de valores, acessível por índice." },
      ],
      errors: [
        {
          title: "Usar = em vez de === na comparação",
          fix: "Use === para comparar sem converter tipos. = atribui, não compara.",
        },
      ],
    },
    {
      id: uid(),
      name: "Front-end: HTML, CSS e interfaces",
      institution: "FIAP",
      language: "HTML/CSS",
      level: "Iniciante",
      url: "https://www.fiap.com.br",
      status: "estudando",
      color: "#22d3ee",
      summary:
        "Estrutura, estilo e responsividade: construir páginas bonitas que funcionam em qualquer tela.",
      modules: [
        {
          id: uid(),
          title: "HTML semântico",
          lessons: [
            { id: uid(), title: "Tags estruturais", done: true },
            { id: uid(), title: "Formulários acessíveis", done: false },
          ],
        },
        {
          id: uid(),
          title: "CSS moderno",
          lessons: [
            { id: uid(), title: "Flexbox na prática", done: false },
            { id: uid(), title: "Grid layout", done: false },
          ],
        },
      ],
      codeExamples: [
        {
          id: uid(),
          title: "Centralizar com Flexbox",
          code: [".caixa {", "  display: flex;", "  align-items: center;", "  justify-content: center;", "}"].join("\n"),
        },
      ],
      glossary: [
        { term: "Responsivo", def: "Layout que se adapta a diferentes tamanhos de tela." },
        { term: "Flexbox", def: "Modelo de layout unidimensional para alinhar itens em linha ou coluna." },
      ],
      errors: [
        {
          title: "Esquecer a meta viewport",
          fix: "Sem <meta name=\"viewport\"> o celular exibe a página em zoom reduzido.",
        },
      ],
    },
    {
      id: uid(),
      name: "Fundamentos de Azure",
      institution: "Microsoft Learn",
      language: "Nuvem",
      level: "Intermediário",
      url: "https://learn.microsoft.com/pt-br/azure",
      status: "quero estudar",
      color: "#e879f9",
      summary:
        "Conceitos de computação em nuvem, serviços do Azure e como publicar sua primeira aplicação.",
      modules: [
        {
          id: uid(),
          title: "Introdução à nuvem",
          lessons: [
            { id: uid(), title: "O que é computação em nuvem", done: false },
            { id: uid(), title: "IaaS, PaaS e SaaS", done: false },
          ],
        },
        {
          id: uid(),
          title: "Serviços essenciais",
          lessons: [
            { id: uid(), title: "Máquinas virtuais e App Service", done: false },
            { id: uid(), title: "Banco de dados gerenciado", done: false },
          ],
        },
      ],
      codeExamples: [
        {
          id: uid(),
          title: "Publicar com Azure CLI (exemplo)",
          code: ["az group create --name pulsa-rg --location eastus", "az webapp up --name pulsa2"].join("\n"),
        },
      ],
      glossary: [
        { term: "Região", def: "Local físico onde os recursos do Azure são executados." },
        { term: "Escalabilidade", def: "Capacidade de aumentar recursos conforme a demanda." },
      ],
      errors: [
        {
          title: "Deixar recurso rodando sem uso",
          fix: "Recursos ociosos geram custo. Pare ou exclua o que não estiver usando.",
        },
      ],
    },
  ];

  const [jsCourse, frontCourse] = courses;

  const tasks: PulsaState["tasks"] = [
    {
      id: uid(),
      title: "Terminar aula de arrow functions",
      desc: "Revisar sintaxe e fazer os exercícios do módulo de funções.",
      column: "Estudando",
      priority: "alta",
      due: today,
      tags: ["javascript", "aula"],
      courseId: jsCourse.id,
      checklist: [
        { id: uid(), text: "Assistir à aula", done: false },
        { id: uid(), text: "Fazer os exercícios", done: false },
      ],
    },
    {
      id: uid(),
      title: "Praticar Flexbox no layout do portfólio",
      desc: "Recriar a seção de projetos usando apenas Flexbox.",
      column: "A fazer",
      priority: "média",
      due: in3Days,
      tags: ["css", "prática"],
      courseId: frontCourse.id,
      checklist: [{ id: uid(), text: "Montar o HTML", done: false }],
    },
    {
      id: uid(),
      title: "Ideia: app de revisões com flashcards",
      desc: "Anotar o conceito mínimo viável antes de começar.",
      column: "Ideias",
      priority: "baixa",
      due: "",
      tags: ["ideia"],
      courseId: "",
      checklist: [],
    },
    {
      id: uid(),
      title: "Revisar erros comuns de comparação",
      desc: "Relêr o glossário do curso de JavaScript e testar exemplos.",
      column: "Revisar",
      priority: "média",
      due: yesterday,
      tags: ["javascript", "revisão"],
      courseId: jsCourse.id,
      checklist: [{ id: uid(), text: "Ler a lista de erros", done: true }],
    },
    {
      id: uid(),
      title: "Configurar o ambiente de estudos",
      desc: "VS Code, extensões e atalhos principais.",
      column: "Concluído",
      priority: "baixa",
      due: yesterday,
      tags: ["ambiente"],
      courseId: "",
      checklist: [{ id: uid(), text: "Instalar extensões", done: true }],
    },
    {
      id: uid(),
      title: "Primeiro projeto prático em JavaScript",
      desc: "Um mini app de lista de tarefas publicado no GitHub.",
      column: "Em prática",
      priority: "alta",
      due: in3Days,
      tags: ["projeto", "javascript"],
      courseId: jsCourse.id,
      checklist: [
        { id: uid(), text: "Estrutura inicial", done: true },
        { id: uid(), text: "Publicar no GitHub", done: false },
      ],
    },
  ];

  const cards: PulsaState["cards"] = [
    {
      id: uid(),
      front: "Qual a diferença entre let e const?",
      back: "let permite reatribuir o valor; const não permite reatribuição (mas objetos/arrays ainda podem mudar por dentro).",
      deck: "JavaScript",
      interval: 1,
      due: today,
      reps: 1,
      correct: 1,
      total: 1,
      difficulty: "média",
    },
    {
      id: uid(),
      front: "O que faz o método map em um array?",
      back: "Cria um novo array transformando cada item com a função informada, sem alterar o original.",
      deck: "JavaScript",
      interval: 2,
      due: today,
      reps: 2,
      correct: 2,
      total: 2,
      difficulty: "fácil",
    },
    {
      id: uid(),
      front: "Por que usar === em vez de ==?",
      back: "=== compara valor e tipo sem conversão; == pode gerar resultados inesperados (ex.: '' == 0 é true).",
      deck: "JavaScript",
      interval: 1,
      due: yesterday,
      reps: 1,
      correct: 0,
      total: 1,
      difficulty: "média",
    },
    {
      id: uid(),
      front: "O que é Flexbox?",
      back: "Modelo de layout unidimensional (linha ou coluna) para distribuir e alinhar itens dentro de um contêiner.",
      deck: "CSS",
      interval: 3,
      due: addDays(today, 1),
      reps: 3,
      correct: 3,
      total: 3,
      difficulty: "fácil",
    },
    {
      id: uid(),
      front: "O que significa HTML semântico?",
      back: "Usar tags com significado (header, main, nav, article) em vez de divs genéricas — melhor acessibilidade e SEO.",
      deck: "HTML",
      interval: 4,
      due: addDays(today, 2),
      reps: 2,
      correct: 2,
      total: 2,
      difficulty: "média",
    },
    {
      id: uid(),
      front: "Qual a diferença entre IaaS e PaaS no Azure?",
      back: "IaaS entrega infraestrutura (VMs); PaaS entrega plataforma pronta para publicar apps (App Service), cuidando do sistema operacional.",
      deck: "Azure",
      interval: 1,
      due: today,
      reps: 0,
      correct: 0,
      total: 0,
      difficulty: "difícil",
    },
  ];

  const events: PulsaState["events"] = [
    {
      id: uid(),
      title: "Aula ao vivo — JavaScript na prática",
      type: "aula ao vivo",
      date: tomorrow,
      time: "19:00",
      reminderMin: 60,
      courseId: jsCourse.id,
      notes: "Levar dúvidas sobre arrow functions e map/filter/reduce.",
    },
    {
      id: uid(),
      title: "Prova de fundamentos web",
      type: "prova",
      date: in3Days,
      time: "09:00",
      reminderMin: 1440,
      courseId: frontCourse.id,
      notes: "Revisar HTML semântico e Flexbox antes.",
    },
  ];

  const goals: PulsaState["goals"] = [
    {
      id: uid(),
      title: "Estudar 1 hora por dia",
      kind: "diária",
      target: 60,
      unit: "minutos",
      current: 0,
      steps: [
        { id: uid(), text: "Sessão de foco de 25 min", done: false },
        { id: uid(), text: "Revisar flashcards", done: false },
      ],
    },
    {
      id: uid(),
      title: "Concluir o módulo de funções e arrays",
      kind: "semanal",
      target: 3,
      unit: "aulas",
      current: 1,
      steps: [{ id: uid(), text: "Assistir às aulas do módulo", done: false }],
    },
    {
      id: uid(),
      title: "Estudar 365 horas no ano",
      kind: "anual",
      target: 365,
      unit: "horas",
      current: 12,
      steps: [{ id: uid(), text: "Manter a média de 1h/dia", done: false }],
    },
  ];

  const projects: PulsaState["projects"] = [
    {
      id: uid(),
      name: "Pulsa 2.0",
      desc: "Central pessoal de estudos: cursos, foco, memória e organização em um só lugar.",
      tech: ["React", "TypeScript", "Tailwind"],
      demo: "",
      github: "",
      learnings: "Persistência local-first com backup em nuvem e PWA instalável.",
      status: "em andamento",
    },
  ];

  const notes: PulsaState["notes"] = [
    {
      id: uid(),
      title: "Bug: comparação com == gerando resultado estranho",
      kind: "bug",
      content:
        "Descobri que '' == 0 retorna true em JavaScript. A causa é a conversão de tipos do ==. A partir de agora, só ===.",
      code: "'' == 0; // true (evitar)\n'' === 0; // false (correto)",
      tip: "Regra rápida: comparação sempre com === e !==.",
      solution: "Trocar == por === em todo o código antigo.",
    },
    {
      id: uid(),
      title: "Cheat sheet — métodos de array",
      kind: "cheat sheet",
      content: "map transforma, filter seleciona, reduce acumula, find encontra o primeiro que passa no teste.",
      code: ["const nums = [1, 2, 3, 4];", "nums.filter((n) => n % 2 === 0); // [2, 4]", "nums.reduce((acc, n) => acc + n, 0); // 10"].join("\n"),
      tip: "Nenhum deles altera o array original.",
      solution: "",
    },
  ];

  const checkins: string[] = []; // Cezar começou hoje: nenhum pulso retroativo inventado

  const study: PulsaState["study"] = []; // histórico começa vazio, do zero

  const flowNodeStart = uid();
  const flowNodeProcess = uid();
  const flowNodeEnd = uid();

  return {
    v: 1,
    updatedAt: Date.now(),
    xp: 0, // começa do zero hoje
    profile: {
      name: "Cezar",
      age: 25,
      height: 175,
      weight: 75,
      sex: "male",
      activity: 1.55,
      deficit: 0,
      waterMlPerKg: 30,
      waterGoal: 2250,
      annualHoursGoal: 365,
    },
    checkins,
    courses,
    tasks,
    flowNodes: [
      { id: flowNodeStart, type: "inicio", x: 220, y: 40, text: "Começar a estudar", color: "#22d3ee" },
      { id: flowNodeProcess, type: "processo", x: 220, y: 170, text: "Assistir à aula e anotar dúvidas", color: "#8b5cf6" },
      { id: flowNodeEnd, type: "fim", x: 220, y: 300, text: "Revisar flashcards do tema", color: "#e879f9" },
    ],
    flowEdges: [
      { id: uid(), from: flowNodeStart, to: flowNodeProcess, label: "" },
      { id: uid(), from: flowNodeProcess, to: flowNodeEnd, label: "ao terminar" },
    ],
    cards,
    events,
    goals,
    projects,
    notes,
    water: {},
    waterHistory: [],
    study,
    timer: {
      mode: "foco",
      totalSec: 25 * 60,
      seconds: 25 * 60,
      endAt: null,
      running: false,
      courseId: "",
    },
    challengeStart: today, // desafio de 100 dias começa hoje
    reducedMotion: false,
    lastWaterUndo: null,
    moods: {},
    finance: { ...FINANCE_DEFAULTS },
    muralSeeded: true,
    bills: DREAMS_SEED.map((d) => ({ id: uid(), ...d })),
    wishes: [],
    routine: [
      { id: uid(), time: "06:30", title: "Acordar e tomar água", notes: "Um copo de água logo ao acordar.", category: "acordar", durationMin: 10, doneDates: [today] },
      { id: uid(), time: "07:00", title: "Café da manhã", notes: "", category: "refeição", durationMin: 30, doneDates: [] },
      { id: uid(), time: "08:00", title: "Estudar programação", notes: "Pomodoro de 25 min no curso atual.", category: "estudo", durationMin: 90, doneDates: [] },
      { id: uid(), time: "12:00", title: "Almoço", notes: "", category: "refeição", durationMin: 45, doneDates: [] },
      { id: uid(), time: "18:00", title: "Treino", notes: "Caminhada ou academia — você ajusta.", category: "treino", durationMin: 60, doneDates: [] },
      { id: uid(), time: "22:30", title: "Dormir", notes: "Sem telas 30 min antes, se der.", category: "dormir", durationMin: 0, doneDates: [] },
    ],
  };
}


// Limpeza única dos dados de demonstração retroativos: o Cezar começou hoje.
// Só limpa quem nunca registrou pulso/estudo de verdade além do seed.
function cleanDemoOnce(st: PulsaState): PulsaState {
  return cleanDemoData(st, localDateString());
}

// Garante os campos novos (finanças do mural) em estados de versões anteriores.
// O mural de sonhos é semeado uma única vez: se o Cezar apagar todos os sonhos
// depois, eles não voltam.
function migrateState(st: PulsaState): PulsaState {
  const out = { ...st };
  if (!Array.isArray(out.routine)) out.routine = [];
  if (!out.moods) out.moods = {};
  if (!Array.isArray(out.bills)) out.bills = [];
  if (!Array.isArray(out.wishes)) out.wishes = [];
  if (!out.finance) out.finance = { ...FINANCE_DEFAULTS };
  if (!out.muralSeeded) {
    out.muralSeeded = true;
    out.bills = [...out.bills, ...DREAMS_SEED.map((d) => ({ id: uid(), ...d }))];
  }
  return out;
}

function loadLocalState(): PulsaState {
  try {
    const raw = localStorage.getItem(STATE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as PulsaState;
      if (parsed && typeof parsed === "object" && parsed.profile) {
        const cleaned = migrateState(cleanDemoOnce(parsed));
        try { localStorage.setItem(STATE_KEY, JSON.stringify(cleaned)); } catch { /* segue em memória */ }
        return cleaned;
      }
    }
  } catch {
    // localStorage indisponível/corrompido: usa o seed.
  }
  const seed = seedState();
  try {
    localStorage.setItem(STATE_KEY, JSON.stringify(seed));
  } catch {
    // segue só em memória
  }
  return seed;
}

export function PulsaProvider({ children }: { children: ReactNode }) {
  const deviceIdRef = useRef<string>("");
  if (!deviceIdRef.current) deviceIdRef.current = getDeviceId();

  const utils = trpc.useUtils();
  const utilsRef = useRef(utils);
  utilsRef.current = utils;
  const saveMutation = trpc.pulsa.saveState.useMutation();
  const saveMutateRef = useRef(saveMutation.mutateAsync);
  saveMutateRef.current = saveMutation.mutateAsync;

  const [state, setState] = useState<PulsaState>(() => loadLocalState());
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("salvo");
  const stateRef = useRef(state);
  stateRef.current = state;
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mountedRef = useRef(true);

  const persistLocal = useCallback((next: PulsaState) => {
    try {
      localStorage.setItem(STATE_KEY, JSON.stringify(next));
    } catch {
      // quota/privacidade: o app continua em memória
    }
  }, []);

  const syncNow = useCallback(async () => {
    if (import.meta.env.VITE_LOCAL_ONLY === "true") {
      persistLocal(stateRef.current);
      setSaveStatus("salvo");
      return;
    }
    setSaveStatus("salvando");
    try {
      await saveMutateRef.current({
        deviceId: deviceIdRef.current,
        data: JSON.stringify(stateRef.current),
      });
      if (mountedRef.current) setSaveStatus("salvo");
    } catch {
      if (mountedRef.current) setSaveStatus("erro");
    }
  }, [persistLocal]);

  const scheduleSave = useCallback(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      void syncNow();
    }, SAVE_DEBOUNCE_MS);
  }, [syncNow]);

  const applyNext = useCallback(
    (next: PulsaState) => {
      stateRef.current = next;
      setState(next);
      persistLocal(next);
      setSaveStatus("salvando");
      scheduleSave();
    },
    [persistLocal, scheduleSave],
  );

  const update = useCallback(
    (mut: (s: PulsaState) => PulsaState | void) => {
      const next = clone(stateRef.current);
      const returned = mut(next) as PulsaState | undefined;
      const resolved = returned && typeof returned === "object" ? returned : next;
      resolved.updatedAt = Date.now();
      // Garante os campos novos em estados salvos por versões anteriores.
      if (!Array.isArray((resolved as PulsaState).routine)) (resolved as PulsaState).routine = [];
      if (!(resolved as PulsaState).moods) (resolved as PulsaState).moods = {};
      if (!Array.isArray((resolved as PulsaState).bills)) (resolved as PulsaState).bills = [];
      if (!Array.isArray((resolved as PulsaState).wishes)) (resolved as PulsaState).wishes = [];
      if (!(resolved as PulsaState).finance) (resolved as PulsaState).finance = { ...FINANCE_DEFAULTS };
      if (!(resolved as PulsaState).muralSeeded) {
        (resolved as PulsaState).muralSeeded = true;
        (resolved as PulsaState).bills = [
          ...((resolved as PulsaState).bills ?? []),
          ...DREAMS_SEED.map((d) => ({ id: uid(), ...d })),
        ];
      }

      cleanDemoOnce(resolved);
      applyNext(resolved);
    },
    [applyNext],
  );

  const addXp = useCallback(
    (n: number) => {
      update((s) => {
        s.xp = Math.max(0, (s.xp || 0) + n);
      });
    },
    [update],
  );

  // Ao montar: carrega o local primeiro; se o servidor tiver uma versão
  // mais recente, ela substitui a local.
  useEffect(() => {
    mountedRef.current = true;
    if (import.meta.env.VITE_LOCAL_ONLY === "true") {
      return () => { mountedRef.current = false; };
    }
    let cancelled = false;
    (async () => {
      try {
        const remote = await utilsRef.current.pulsa.getState.fetch({ deviceId: deviceIdRef.current });
        if (cancelled || !remote) return;
        const remoteState = cleanDemoOnce(JSON.parse(remote.data) as PulsaState);
        if (
          remoteState &&
          typeof remoteState === "object" &&
          (remoteState.updatedAt || 0) > (stateRef.current.updatedAt || 0)
        ) {
          stateRef.current = remoteState;
          setState(remoteState);
          persistLocal(remoteState);
          if (mountedRef.current) setSaveStatus("salvo");
        }
      } catch {
        // Servidor indisponível: segue apenas com o local, sem travar a UI.
        if (mountedRef.current) setSaveStatus("erro");
      }
    })();
    return () => {
      cancelled = true;
      mountedRef.current = false;
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [persistLocal]);

  const value = useMemo<PulsaContextValue>(
    () => ({ state, update, addXp, saveStatus, syncNow }),
    [state, update, addXp, saveStatus, syncNow],
  );

  return <PulsaContext.Provider value={value}>{children}</PulsaContext.Provider>;
}

export function usePulsa(): PulsaContextValue {
  const ctx = useContext(PulsaContext);
  if (!ctx) throw new Error("usePulsa deve ser usado dentro de <PulsaProvider>");
  return ctx;
}
