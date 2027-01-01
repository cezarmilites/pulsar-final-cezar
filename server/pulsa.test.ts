import { describe, expect, it } from "vitest";
import {
  energyEstimate,
  fmtClock,
  levelFromXp,
  localDate,
  nextInterval,
  remainingSeconds,
  streakCalc,
  waterEstimate,
  cleanDemoData,
  summarizeBills,
  summarizeWishes,
  summarizeFinance,
  computeRanking,
  dreamProgress,
  type BillItem,
  type WishItem,
  type PulsaState,
} from "../shared/pulsa";

describe("levelFromXp", () => {
  it("começa no nível 1 com 0 XP", () => {
    expect(levelFromXp(0)).toMatchObject({ level: 1, floor: 0, next: 100, into: 0, pct: 0 });
  });

  it("sobe de nível aos 100 XP", () => {
    const r = levelFromXp(100);
    expect(r.level).toBe(2);
    expect(r.floor).toBe(100);
    expect(r.next).toBe(300);
    expect(r.pct).toBe(0);
  });

  it("calcula progresso parcial dentro do nível", () => {
    const r = levelFromXp(200);
    expect(r.level).toBe(2);
    expect(r.into).toBe(100);
    expect(r.span).toBe(200);
    expect(r.pct).toBe(50);
  });

  it("trata XP negativo como zero", () => {
    expect(levelFromXp(-50).level).toBe(1);
  });
});

describe("streakCalc", () => {
  const today = new Date(2027, 0, 10, 12, 0, 0); // 2027-01-10 (local)

  it("conta dias consecutivos terminando hoje", () => {
    expect(streakCalc(["2027-01-08", "2027-01-09", "2027-01-10"], today)).toBe(3);
  });

  it("ainda conta se hoje ainda não teve check-in (ontem conta)", () => {
    expect(streakCalc(["2027-01-08", "2027-01-09"], today)).toBe(2);
  });

  it("quebra a sequência em dias faltando", () => {
    expect(streakCalc(["2027-01-06", "2027-01-08", "2027-01-09", "2027-01-10"], today)).toBe(3);
    expect(streakCalc(["2027-01-05"], today)).toBe(0);
  });

  it("retorna 0 sem check-ins", () => {
    expect(streakCalc([], today)).toBe(0);
  });
});

describe("energyEstimate (Mifflin–St Jeor)", () => {
  it("calcula basal e gasto diário para homem", () => {
    // 10*75 + 6.25*175 - 5*25 + 5 = 750 + 1093.75 - 125 + 5 = 1723.75 -> 1724
    const r = energyEstimate({ age: 25, height: 175, weight: 75, sex: "male", activity: 1.55 });
    expect(r).not.toBeNull();
    expect(r!.basal).toBe(1724);
    expect(r!.daily).toBe(Math.round(1724 * 1.55));
    expect(r!.target).toBeNull(); // sem déficit
  });

  it("aplica déficit válido somente quando não fica abaixo do basal", () => {
    const base = { age: 25, height: 175, weight: 75, sex: "male" as const, activity: 1.55 };
    const ok = energyEstimate({ ...base, deficit: 300 });
    expect(ok!.target).toBe(ok!.daily - 300);

    const tooMuch = energyEstimate({ ...base, deficit: 600 });
    expect(tooMuch!.target).toBeNull();

    const belowBasal = energyEstimate({ ...base, activity: 1.2, deficit: 500 });
    expect(belowBasal!.target).toBeNull();
  });

  it("retorna null para entradas inválidas", () => {
    expect(energyEstimate({ age: 10, height: 175, weight: 75, sex: "male", activity: 1.55 })).toBeNull();
    expect(energyEstimate({ age: 25, height: 90, weight: 75, sex: "male", activity: 1.55 })).toBeNull();
    expect(energyEstimate({ age: 25, height: 175, weight: 20, sex: "male", activity: 1.55 })).toBeNull();
    expect(energyEstimate({ age: 25, height: 175, weight: 75, sex: "male", activity: 1.0 })).toBeNull();
    expect(energyEstimate({ age: Number.NaN, height: 175, weight: 75, sex: "male", activity: 1.55 })).toBeNull();
  });

  it("usa -161 para sexo feminino", () => {
    const male = energyEstimate({ age: 30, height: 165, weight: 65, sex: "male", activity: 1.4 });
    const female = energyEstimate({ age: 30, height: 165, weight: 65, sex: "female", activity: 1.4 });
    expect(male!.basal - female!.basal).toBe(166);
  });
});

describe("waterEstimate", () => {
  it("calcula 30 ml/kg arredondando para 50 ml", () => {
    expect(waterEstimate(75, 30)).toBe(2250);
    expect(waterEstimate(70)).toBe(2100);
  });

  it("respeita ml/kg personalizado dentro da faixa", () => {
    expect(waterEstimate(80, 35)).toBe(2800);
    expect(waterEstimate(80, 20)).toBe(1600);
    expect(waterEstimate(80, 40)).toBe(3200);
  });

  it("retorna null fora das faixas válidas", () => {
    expect(waterEstimate(20)).toBeNull();
    expect(waterEstimate(75, 10)).toBeNull();
    expect(waterEstimate(75, 50)).toBeNull();
    expect(waterEstimate(Number.NaN)).toBeNull();
  });
});

describe("nextInterval (revisão espaçada)", () => {
  it("errei volta para 1 dia", () => {
    expect(nextInterval(10, 0)).toBe(1);
  });

  it("difícil reduz o intervalo, com mínimo de 1", () => {
    expect(nextInterval(10, 1)).toBe(6);
    expect(nextInterval(1, 1)).toBe(1);
  });

  it("bom dobra o intervalo", () => {
    expect(nextInterval(3, 2)).toBe(6);
    expect(nextInterval(0, 2)).toBe(2);
  });

  it("fácil triplica, com tetos de segurança", () => {
    expect(nextInterval(3, 3)).toBe(9);
    expect(nextInterval(100, 3)).toBe(120);
    expect(nextInterval(80, 2)).toBe(90);
  });
});

describe("remainingSeconds", () => {
  it("usa endAt quando rodando", () => {
    const now = 1_000_000;
    expect(remainingSeconds({ running: true, endAt: now + 90_000, seconds: 10 }, now)).toBe(90);
  });

  it("nunca retorna negativo", () => {
    const now = 1_000_000;
    expect(remainingSeconds({ running: true, endAt: now - 5_000, seconds: 10 }, now)).toBe(0);
  });

  it("usa seconds quando pausado/parado", () => {
    expect(remainingSeconds({ running: false, endAt: null, seconds: 42 })).toBe(42);
    expect(remainingSeconds({ running: false, endAt: 999, seconds: -3 })).toBe(0);
  });
});

describe("fmtClock", () => {
  it("formata horas:minutos:segundos", () => {
    expect(fmtClock(0)).toBe("00:00:00");
    expect(fmtClock(65)).toBe("00:01:05");
    expect(fmtClock(1500)).toBe("00:25:00");
    expect(fmtClock(3661)).toBe("01:01:01");
  });

  it("trunca frações e ignora negativos", () => {
    expect(fmtClock(61.9)).toBe("00:01:01");
    expect(fmtClock(-10)).toBe("00:00:00");
  });
});

describe("localDate", () => {
  it("formata data local como AAAA-MM-DD", () => {
    expect(localDate(new Date(2027, 0, 5, 23, 59))).toBe("2027-01-05");
  });
});

describe("summarizeBills", () => {
  const mk = (o: Partial<BillItem>): BillItem => ({ id: "1", name: "x", amount: 0, due: "2027-01-10", status: "pendente", category: "geral", recurring: false, notes: "", emoji: "🧾", ...o });
  it("soma pendente, atrasada, pago no mês e próxima", () => {
    const s = summarizeBills([
      mk({ id: "a", amount: 100, due: "2027-01-05" }),
      mk({ id: "b", amount: 50, due: "2027-01-20" }),
      mk({ id: "c", amount: 200, due: "2027-01-02", status: "pago" }),
      mk({ id: "d", amount: 80, due: "2026-12-31", status: "pago" }),
    ], "2027-01-10");
    expect(s.pendenteTotal).toBe(150);
    expect(s.atrasadoTotal).toBe(100);
    expect(s.atrasadas).toBe(1);
    expect(s.pagoMesTotal).toBe(200);
    expect(s.proxima?.id).toBe("b");
  });
  it("lista vazia zera tudo", () => {
    const s = summarizeBills([], "2027-01-10");
    expect(s.pendenteTotal).toBe(0);
    expect(s.proxima).toBeNull();
  });
});

describe("summarizeWishes", () => {
  const mk = (o: Partial<WishItem>): WishItem => ({ id: "1", name: "x", price: 0, state: "pensando", emoji: "🎁", color: "#8b5cf6", link: "", notes: "", createdAt: "2027-01-01", ...o });
  it("conta por estado e soma o que quer comprar", () => {
    const s = summarizeWishes([
      mk({ state: "quero comprar", price: 300 }),
      mk({ state: "quero comprar", price: 120 }),
      mk({ state: "tenho" }),
      mk({ state: "pensando" }),
      mk({ state: "comprado" }),
    ]);
    expect(s.queroComprar).toBe(2);
    expect(s.totalQueroComprar).toBe(420);
    expect(s.tenho).toBe(1);
    expect(s.pensando).toBe(1);
    expect(s.comprado).toBe(1);
  });
});

describe("cleanDemoData (começar hoje)", () => {
  const base = {
    v: 1, updatedAt: 1, xp: 290,
    profile: { name: "Cezar", age: 25, height: 175, weight: 75, sex: "male" as const, activity: 1.55, deficit: 0, waterMlPerKg: 30, waterGoal: 2250, annualHoursGoal: 365 },
    checkins: ["2026-12-27", "2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01"],
    courses: [], tasks: [], flowNodes: [], flowEdges: [], cards: [], events: [], goals: [], projects: [], notes: [],
    water: { "2027-01-01": 750 }, waterHistory: [{ id: "w1", date: "2027-01-01", ml: 750, ts: 1 }],
    study: [
      { date: "2026-12-30", minutes: 45, courseId: "a" },
      { date: "2026-12-31", minutes: 70, courseId: "a" },
      { date: "2027-01-01", minutes: 25, courseId: "b" },
    ],
    timer: { mode: "foco" as const, totalSec: 1500, seconds: 1500, endAt: null, running: false, courseId: "" },
    challengeStart: "2026-12-20", reducedMotion: false, lastWaterUndo: null,
  };
  it("zera o seed de demonstração por completo", () => {
    const out = cleanDemoData(structuredClone(base), "2027-01-01");
    expect(out.checkins).toEqual([]);
    expect(out.study).toEqual([]);
    expect(out.water).toEqual({});
    expect(out.xp).toBe(0);
    expect(out.challengeStart).toBe("2027-01-01");
  });
  it("mantém estudo real de hoje e remove só o retroativo", () => {
    const st = structuredClone(base);
    st.xp = 250;
    st.study = [
      { date: "2026-12-31", minutes: 70, courseId: "a" },
      { date: "2027-01-01", minutes: 40, courseId: "a" },
    ];
    const out = cleanDemoData(st, "2027-01-01");
    expect(out.study).toHaveLength(1);
    expect(out.study[0].minutes).toBe(40);
    expect(out.checkins).toEqual(["2027-01-01"]);
  });
});

describe("Mural dos Sonhos (summarizeFinance/dreamProgress)", () => {
  const mk = (o: Partial<BillItem>): BillItem => ({ id: "1", name: "x", amount: 0, due: "", status: "pendente", category: "geral", recurring: false, notes: "", emoji: "🧾", kind: "conta", ...o });
  it("calcula % da renda, sobra e sonhos", () => {
    const f = summarizeFinance([
      mk({ id: "c1", amount: 780, due: "2027-01-10" }),
      mk({ id: "s1", kind: "sonho", target: 5000, saved: 500 }),
      mk({ id: "m1", kind: "meta", target: 1570, saved: 1570 }),
    ], { incomeGoal: 1570, monthlyIncome: 785 }, "2027-01-01");
    expect(f.incomePct).toBe(50);
    expect(f.incomeGap).toBe(785);
    expect(f.freeAfterBills).toBe(5);
    expect(f.dreamsTotal).toBe(6570);
    expect(f.dreamsSaved).toBe(2070);
  });
  it("usa meta padrão 1570 sem finanças salvas", () => {
    expect(summarizeFinance([], null, "2027-01-01").incomeGoal).toBe(1570);
  });
  it("dreamProgress limita 0–100", () => {
    expect(dreamProgress(mk({ target: 1000, saved: 250 }))).toBe(25);
    expect(dreamProgress(mk({ target: 100, saved: 500 }))).toBe(100);
    expect(dreamProgress(mk({ target: 0, saved: 10 }))).toBe(0);
  });
});

describe("computeRanking", () => {
  it("monta o ranking a partir dos dados reais", () => {
    const st = {
      v: 1, updatedAt: 1, xp: 120,
      profile: { name: "Cezar", age: 25, height: 175, weight: 75, sex: "male" as const, activity: 1.55, deficit: 0, waterMlPerKg: 30, waterGoal: 2250, annualHoursGoal: 365 },
      checkins: ["2027-01-01"],
      courses: [{ id: "c", name: "JS", institution: "Alura", language: "JS", level: "x", url: "", status: "estudando" as const, color: "#fff", summary: "", modules: [{ id: "m", title: "M", lessons: [{ id: "l", title: "L", done: true }] }], codeExamples: [], glossary: [], errors: [] }],
      tasks: [], flowNodes: [], flowEdges: [],
      cards: [{ id: "k", front: "f", back: "b", deck: "d", interval: 1, due: "2027-01-01", reps: 3, correct: 3, total: 3, difficulty: "média" }],
      events: [], goals: [{ id: "g", title: "Meta", kind: "anual" as const, target: 100, unit: "h", current: 50, steps: [] }],
      projects: [], notes: [],
      water: { "2027-01-01": 500 }, waterHistory: [],
      study: [{ date: "2027-01-01", minutes: 30, courseId: "c" }],
      timer: { mode: "foco" as const, totalSec: 1500, seconds: 1500, endAt: null, running: false, courseId: "" },
      challengeStart: "2027-01-01", reducedMotion: false, lastWaterUndo: null,
      bills: [mkBill()],
    } as unknown as PulsaState;
    function mkBill(): BillItem { return { id: "b", name: "Faculdade", amount: 780, due: "2027-01-10", status: "pago", category: "Estudos", recurring: true, notes: "", emoji: "🎓", kind: "conta" }; }
    const r = computeRanking(st, "2027-01-01");
    const byId = Object.fromEntries(r.map((e) => [e.id, e]));
    expect(byId.xp.value).toBe(120);
    expect(byId.study.value).toBe(30);
    expect(byId.lessons.value).toBe(1);
    expect(byId.cards.value).toBe(3);
    expect(byId.bills.value).toBe(1);
    expect(byId.challenge.value).toBe(1);
    expect(r.length).toBeGreaterThanOrEqual(8);
  });
});
