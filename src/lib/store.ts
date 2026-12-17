import { useCallback, useEffect, useRef, useState } from "react";
import seed from "@/data/seed.json";
import { supabase } from "@/integrations/supabase/client";

export const STUDIO_CNPJ = "34.384.733/0001-99";

export const CASH_ENTRY_KINDS = [
  "Entrada - Cliente/Maquininha",
  "Saída - Repasse Parceira",
  "Saída - Imposto/Taxa Maquininha",
  "Saída - Conta Fixa do Salão",
  "Saída - Compra de Produtos (NF-e)",
  "Saída - Pró-labore / INSS Geisa",
  "Reserva - Guardar no Baú/CDB",
  "Retirada - Lucro Livre para Geisa PF",
  "Neutro - Transferência Interna / Aporte",
] as const;

export type CashEntryKind = (typeof CASH_ENTRY_KINDS)[number];
export type InvoiceStatus = "Sim (NF-e / Recibo)" | "Não se aplica" | "Pendente NF-e";
export const INVOICE_STATUSES: InvoiceStatus[] = [
  "Sim (NF-e / Recibo)",
  "Não se aplica",
  "Pendente NF-e",
];

export const DEFAULT_ACCOUNTS = [
  "Stone / Ton",
  "Banco Inter",
  "PagBank",
  "Banco PJ",
  "Caixa Físico",
];

export type TxType = "Entrada" | "Saída" | "Reserva" | "Neutro";

export type Tx = {
  id: string;
  date: string;
  type: TxType;
  category: string;
  description: string;
  amount: number;
  payment: string;
  status: string;
  installmentMonthsRemaining?: number;
  account?: string;
  entryKind?: CashEntryKind;
  hasInvoice?: InvoiceStatus;
};

export type Item = { code: string; name: string; category: string; min: number; qty: number; cost: number };
export type Service = { date: string; staff: string; client: string; service: string; amount: number; rate: number };
export type Withdrawal = { id: string; date: string; description: string; amount: number; payment: string };
export type Staff = {
  name: string;
  role: string;
  salary: number;
  rate: number;
  advance: number;
  contractStatus?: "Assinado" | "Pendente";
  isPartner?: boolean;
};
export type PayoutKind = "Comissão" | "Salário" | "Comissão + Salário" | "Adiantamento";
export type PayoutPeriodType = "Semana" | "Mês";
export type StaffPayout = {
  id: string;
  date: string;
  staff: string;
  kind: PayoutKind;
  periodType: PayoutPeriodType;
  periodLabel: string;
  periodStart?: string;
  periodEnd?: string;
  amount: number;
  payment: string;
  notes?: string;
};

export type BudgetTargets = {
  revenue: number;
  partnerTransfer: number;
  taxesAndFees: number;
  fixedCosts: number;
  productsNfe: number;
  proLaboreInss: number;
  reserveRate: number;
  profitDistRate: number;
  dasRate: number;
};

export type FixedBillPayment = {
  amount: number;
  date: string;
  txId?: string;
};

export type FixedBill = {
  id: string;
  name: string;
  dueDay: number;
  expectedAmount: number;
  notes: string;
  entryKind: CashEntryKind;
  defaultAccount: string;
  defaultInvoice: InvoiceStatus;
  paymentsByMonth?: Record<string, FixedBillPayment>;
};

export type Data = {
  transactions: Tx[];
  stock: Item[];
  services: Service[];
  withdrawals: Withdrawal[];
  staff: Staff[];
  payouts?: StaffPayout[];
  safeRate: number;
  serviceGoal?: number;
  paymentMethods?: string[];
  accounts?: string[];
  budgetTargets?: BudgetTargets;
  fixedBills?: FixedBill[];
  cnpj?: string;
};

export const DEFAULT_SERVICE_GOAL = 17000;

export const DEFAULT_BUDGET_TARGETS: BudgetTargets = {
  revenue: 17000,
  partnerTransfer: 3000,
  taxesAndFees: 1265,
  fixedCosts: 2000,
  productsNfe: 2000,
  proLaboreInss: 1621,
  reserveRate: 0.3,
  profitDistRate: 0.7,
  dasRate: 0.06,
};

export const DEFAULT_FIXED_BILLS: FixedBill[] = [
  {
    id: "CF-001",
    name: "Aluguel do Estúdio (Banco de Areia)",
    dueDay: 5,
    expectedAmount: 1000,
    notes: "Pagar direto da conta PJ Stone/Ton",
    entryKind: "Saída - Conta Fixa do Salão",
    defaultAccount: "Stone / Ton",
    defaultInvoice: "Sim (NF-e / Recibo)",
  },
  {
    id: "CF-002",
    name: "Pró-labore da Geisa Lorena",
    dueDay: 5,
    expectedAmount: 1442.69,
    notes: "Transferir para conta PF da Geisa (líquido após INSS)",
    entryKind: "Saída - Pró-labore / INSS Geisa",
    defaultAccount: "Stone / Ton",
    defaultInvoice: "Sim (NF-e / Recibo)",
  },
  {
    id: "CF-003",
    name: "Energia Elétrica (Light)",
    dueDay: 10,
    expectedAmount: 400,
    notes: "Média mensal informada",
    entryKind: "Saída - Conta Fixa do Salão",
    defaultAccount: "Stone / Ton",
    defaultInvoice: "Sim (NF-e / Recibo)",
  },
  {
    id: "CF-004",
    name: "Água (Águas do Rio) + Internet (Claro/Fale Net)",
    dueDay: 12,
    expectedAmount: 250,
    notes: "Contas de consumo do espaço",
    entryKind: "Saída - Conta Fixa do Salão",
    defaultAccount: "Stone / Ton",
    defaultInvoice: "Sim (NF-e / Recibo)",
  },
  {
    id: "CF-005",
    name: "Honorários Contador ME",
    dueDay: 15,
    expectedAmount: 350,
    notes: "Escrituração + fechamento Balanço/DRE",
    entryKind: "Saída - Conta Fixa do Salão",
    defaultAccount: "Stone / Ton",
    defaultInvoice: "Sim (NF-e / Recibo)",
  },
  {
    id: "CF-006",
    name: "Guia DAS (Simples Nacional) + INSS Pró-labore",
    dueDay: 20,
    expectedAmount: 1018.31,
    notes: "R$ 840,00 DAS + R$ 178,31 INSS",
    entryKind: "Saída - Imposto/Taxa Maquininha",
    defaultAccount: "Stone / Ton",
    defaultInvoice: "Sim (NF-e / Recibo)",
  },
  {
    id: "CF-007",
    name: "Distribuição de Lucros Livre (Geisa PF)",
    dueDay: 20,
    expectedAmount: 4979.8,
    notes: "Transferir somente após pagar as guias acima (isento de IR)",
    entryKind: "Retirada - Lucro Livre para Geisa PF",
    defaultAccount: "Stone / Ton",
    defaultInvoice: "Não se aplica",
  },
];

export const DEFAULT_PAYMENT_METHODS = [
  "PIX",
  "Cartão Crédito",
  "Cartão Débito",
  "Dinheiro",
  "Boleto",
  "PIX Transferência",
];

export function entryKindMeta(kind: CashEntryKind): {
  type: TxType;
  category: string;
  effectLabel: "+ ENTRADA" | "- SAÍDA" | "RESERVA / NEUTRO";
  defaultInvoice: InvoiceStatus;
} {
  switch (kind) {
    case "Entrada - Cliente/Maquininha":
      return { type: "Entrada", category: "Serviços", effectLabel: "+ ENTRADA", defaultInvoice: "Não se aplica" };
    case "Saída - Repasse Parceira":
      return { type: "Saída", category: "Comissão", effectLabel: "- SAÍDA", defaultInvoice: "Sim (NF-e / Recibo)" };
    case "Saída - Imposto/Taxa Maquininha":
      return { type: "Saída", category: "Impostos/Taxas", effectLabel: "- SAÍDA", defaultInvoice: "Sim (NF-e / Recibo)" };
    case "Saída - Conta Fixa do Salão":
      return { type: "Saída", category: "Despesas Fixas", effectLabel: "- SAÍDA", defaultInvoice: "Sim (NF-e / Recibo)" };
    case "Saída - Compra de Produtos (NF-e)":
      return { type: "Saída", category: "Insumos/Produtos", effectLabel: "- SAÍDA", defaultInvoice: "Sim (NF-e / Recibo)" };
    case "Saída - Pró-labore / INSS Geisa":
      return { type: "Saída", category: "Pró-Labore", effectLabel: "- SAÍDA", defaultInvoice: "Sim (NF-e / Recibo)" };
    case "Reserva - Guardar no Baú/CDB":
      return { type: "Reserva", category: "Reserva PJ", effectLabel: "RESERVA / NEUTRO", defaultInvoice: "Não se aplica" };
    case "Retirada - Lucro Livre para Geisa PF":
      return { type: "Reserva", category: "Distribuição de Lucros", effectLabel: "RESERVA / NEUTRO", defaultInvoice: "Não se aplica" };
    case "Neutro - Transferência Interna / Aporte":
      return { type: "Neutro", category: "Transferência Interna", effectLabel: "RESERVA / NEUTRO", defaultInvoice: "Não se aplica" };
  }
}

export function resolveEntryKind(t: Tx): CashEntryKind {
  if (t.entryKind) return t.entryKind;
  if (t.type === "Entrada") return "Entrada - Cliente/Maquininha";
  if (t.type === "Reserva") {
    return t.category === "Distribuição de Lucros"
      ? "Retirada - Lucro Livre para Geisa PF"
      : "Reserva - Guardar no Baú/CDB";
  }
  if (t.type === "Neutro") return "Neutro - Transferência Interna / Aporte";
  const cat = t.category.toLowerCase();
  if (cat.includes("comiss") || cat.includes("repasse") || cat.includes("parceir")) {
    return "Saída - Repasse Parceira";
  }
  if (cat.includes("impost") || cat.includes("taxa") || cat.includes("das")) {
    return "Saída - Imposto/Taxa Maquininha";
  }
  if (cat.includes("insumo") || cat.includes("produto") || cat.includes("cosm")) {
    return "Saída - Compra de Produtos (NF-e)";
  }
  if (cat.includes("pró-labore") || cat.includes("pro-labore") || cat.includes("inss")) {
    return "Saída - Pró-labore / INSS Geisa";
  }
  return "Saída - Conta Fixa do Salão";
}

const initial: Data = {
  ...(seed as Omit<
    Data,
    "staff" | "payouts" | "safeRate" | "serviceGoal" | "paymentMethods" | "accounts" | "budgetTargets" | "fixedBills" | "cnpj"
  >),
  staff: [
    { name: "Agatha", role: "Profissional Parceira", salary: 0, rate: 0.6, advance: 0, contractStatus: "Pendente", isPartner: true },
    { name: "Lauane", role: "Profissional Parceira", salary: 0, rate: 0.6, advance: 0, contractStatus: "Pendente", isPartner: true },
    { name: "Luthiely", role: "Profissional Parceira", salary: 0, rate: 0.6, advance: 0, contractStatus: "Pendente", isPartner: true },
  ],
  payouts: [],
  safeRate: 0.7,
  serviceGoal: DEFAULT_SERVICE_GOAL,
  paymentMethods: DEFAULT_PAYMENT_METHODS,
  accounts: DEFAULT_ACCOUNTS,
  budgetTargets: DEFAULT_BUDGET_TARGETS,
  fixedBills: DEFAULT_FIXED_BILLS,
  cnpj: STUDIO_CNPJ,
};

export function getPaymentMethods(d: Data): string[] {
  return Array.isArray(d.paymentMethods) ? d.paymentMethods : DEFAULT_PAYMENT_METHODS;
}

export function getAccounts(d: Data): string[] {
  return Array.isArray(d.accounts) && d.accounts.length > 0 ? d.accounts : DEFAULT_ACCOUNTS;
}

export function getBudgetTargets(d: Data): BudgetTargets {
  return { ...DEFAULT_BUDGET_TARGETS, ...(d.budgetTargets ?? {}) };
}

export function getFixedBills(d: Data): FixedBill[] {
  return Array.isArray(d.fixedBills) ? d.fixedBills : DEFAULT_FIXED_BILLS;
}

export function getStaffPayouts(d: Data): StaffPayout[] {
  return Array.isArray(d.payouts) ? d.payouts : [];
}

export function getServiceGoal(d: Data): number {
  return typeof d.serviceGoal === "number" && d.serviceGoal > 0
    ? d.serviceGoal
    : getBudgetTargets(d).revenue;
}

export function normalizeData(raw: Partial<Data> | null | undefined): Data {
  const transactions = Array.isArray(raw?.transactions) ? raw.transactions : initial.transactions;
  const stock = Array.isArray(raw?.stock) ? raw.stock : initial.stock;
  const services = Array.isArray(raw?.services) ? raw.services : initial.services;
  const withdrawals = Array.isArray(raw?.withdrawals) ? raw.withdrawals : initial.withdrawals;
  const staff = Array.isArray(raw?.staff) ? raw.staff : initial.staff;
  const payouts = Array.isArray(raw?.payouts) ? raw.payouts : [];
  const safeRate = typeof raw?.safeRate === "number" ? raw.safeRate : initial.safeRate;
  const budgetTargets: BudgetTargets = { ...DEFAULT_BUDGET_TARGETS, ...(raw?.budgetTargets ?? {}) };
  const serviceGoal =
    typeof raw?.serviceGoal === "number" && raw.serviceGoal > 0 ? raw.serviceGoal : budgetTargets.revenue;
  const fixedBills = Array.isArray(raw?.fixedBills) ? raw.fixedBills : DEFAULT_FIXED_BILLS;
  const accounts =
    Array.isArray(raw?.accounts) && raw.accounts.length > 0
      ? raw.accounts.map((a) => a.trim()).filter(Boolean)
      : DEFAULT_ACCOUNTS;
  const cnpj = typeof raw?.cnpj === "string" && raw.cnpj.trim() ? raw.cnpj.trim() : STUDIO_CNPJ;
  let paymentMethods: string[];
  if (Array.isArray(raw?.paymentMethods)) {
    paymentMethods = raw.paymentMethods.map((m) => m.trim()).filter(Boolean);
  } else {
    const seen = new Set(DEFAULT_PAYMENT_METHODS.map((m) => m.toLowerCase()));
    paymentMethods = [...DEFAULT_PAYMENT_METHODS];
    for (const p of [
      ...transactions.map((t) => t.payment),
      ...withdrawals.map((w) => w.payment),
      ...payouts.map((po) => po.payment),
    ]) {
      const trimmed = p?.trim();
      if (trimmed && !seen.has(trimmed.toLowerCase())) {
        seen.add(trimmed.toLowerCase());
        paymentMethods.push(trimmed);
      }
    }
  }
  return {
    transactions,
    stock,
    services,
    withdrawals,
    staff,
    payouts,
    safeRate,
    serviceGoal,
    paymentMethods,
    accounts,
    budgetTargets,
    fixedBills,
    cnpj,
  };
}

export function installmentDetails(parcelled: boolean, months: string): Pick<Tx, "installmentMonthsRemaining"> {
  if (!parcelled) return {};
  const remaining = Number(months);
  if (!Number.isSafeInteger(remaining) || remaining < 1) {
    throw new Error("Informe uma quantidade inteira de meses restantes, maior que zero.");
  }
  return { installmentMonthsRemaining: remaining };
}

export function updateTransaction(d: Data, id: string, updated: Omit<Tx, "id">): Data {
  return {
    ...d,
    transactions: d.transactions.map((t) => (t.id === id ? { ...updated, id } : t)),
  };
}

export function deleteTransaction(d: Data, id: string): Data {
  return { ...d, transactions: d.transactions.filter((t) => t.id !== id) };
}

export function toggleTransactionPaid(d: Data, id: string): Data {
  return {
    ...d,
    transactions: d.transactions.map((t) => {
      if (t.id !== id) return t;
      const nextStatus =
        t.status === "Pendente" ? (t.type === "Saída" ? "Pago" : "Concluído") : "Pendente";
      return { ...t, status: nextStatus };
    }),
  };
}

export function updateService(d: Data, index: number, updated: Service): Data {
  return {
    ...d,
    services: d.services.map((v, i) => (i === index ? updated : v)),
  };
}

export function updateWithdrawal(d: Data, id: string, updated: Omit<Withdrawal, "id">): Data {
  return {
    ...d,
    withdrawals: d.withdrawals.map((w) => (w.id === id ? { ...updated, id } : w)),
  };
}

export type TxFilters = {
  query?: string | undefined;
  type?: "Todos" | TxType | undefined;
  category?: string | undefined;
  payment?: string | undefined;
  account?: string | undefined;
  hasInvoice?: string | undefined;
  entryKind?: string | undefined;
  status?: string | undefined;
  onlyInstallments?: boolean | undefined;
  dateFrom?: string | undefined;
  dateTo?: string | undefined;
};

export const normalizeSearch = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

export function filterTransactions(transactions: Tx[], filters: TxFilters): Tx[] {
  const q = filters.query ? normalizeSearch(filters.query.trim()) : "";
  const type = filters.type && filters.type !== "Todos" ? filters.type : "";
  const category = filters.category && filters.category !== "Todas" ? filters.category : "";
  const payment = filters.payment && filters.payment !== "Todas" ? filters.payment : "";
  const account = filters.account && filters.account !== "Todas" ? filters.account : "";
  const hasInvoice = filters.hasInvoice && filters.hasInvoice !== "Todos" ? filters.hasInvoice : "";
  const entryKind = filters.entryKind && filters.entryKind !== "Todos" ? filters.entryKind : "";
  const status = filters.status && filters.status !== "Todos" ? filters.status : "";
  const onlyInstallments = Boolean(filters.onlyInstallments);
  const dateFrom = filters.dateFrom?.trim() ?? "";
  const dateTo = filters.dateTo?.trim() ?? "";

  return transactions
    .filter((t) => {
      if (type && t.type !== type) return false;
      if (category && t.category !== category) return false;
      if (payment && t.payment !== payment) return false;
      if (account && (t.account || "Stone / Ton") !== account) return false;
      if (hasInvoice && (t.hasInvoice || "Não se aplica") !== hasInvoice) return false;
      if (entryKind && resolveEntryKind(t) !== entryKind) return false;
      if (status && t.status !== status) return false;
      if (onlyInstallments && !t.installmentMonthsRemaining) return false;
      if (dateFrom && t.date < dateFrom) return false;
      if (dateTo && t.date > dateTo) return false;
      if (q) {
        const haystack = normalizeSearch(
          `${t.description} ${t.category} ${t.payment} ${t.account ?? ""} ${resolveEntryKind(t)} ${t.hasInvoice ?? ""} ${t.status} ${t.date} ${fdate(t.date)} ${t.amount} ${brl(t.amount)}`,
        );
        if (!haystack.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => b.date.localeCompare(a.date));
}

export type StockFilters = {
  query?: string | undefined;
  category?: string | undefined;
  onlyCritical?: boolean | undefined;
};

export function filterStock(stock: Item[], filters: StockFilters): Item[] {
  const q = filters.query ? normalizeSearch(filters.query.trim()) : "";
  const category = filters.category && filters.category !== "Todas" ? filters.category : "";
  const onlyCritical = Boolean(filters.onlyCritical);

  return stock.filter((i) => {
    if (category && i.category !== category) return false;
    if (onlyCritical && i.qty > i.min) return false;
    if (q) {
      const haystack = normalizeSearch(`${i.code} ${i.name} ${i.category}`);
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

export function buildShoppingListText(stock: Item[]): string {
  const critical = stock.filter((i) => i.qty <= i.min);
  if (critical.length === 0) return "";
  let total = 0;
  const lines = critical.map((i) => {
    const buy = Math.max(1, i.min * 2 - i.qty);
    const est = buy * i.cost;
    total += est;
    return `- ${i.name} (${i.code}): comprar ${buy} un. [atual: ${i.qty} / mín: ${i.min}] — est. ${brl(est)}`;
  });
  return `Lista de Compras — Estúdio Geisa Lorena\n${lines.join("\n")}\n\nTotal estimado: ${brl(total)}`;
}

export type BatchImportDefaults = {
  date: string;
  type: Tx["type"];
  category: string;
  payment: string;
  status: string;
  categories: string[];
  paymentMethods: string[];
};

export type ParsedBatchTx = Omit<Tx, "id">;

function parseBrAmount(raw: string): { amount: number; sign: "+" | "-" | null } | null {
  const m = /([+-])?\s*(?:R\$\s*)?(\d{1,3}(?:\.\d{3})*,\d{2}|\d+(?:[.,]\d{1,2})?)/i.exec(raw);
  if (!m?.[2]) return null;
  const numStr = m[2].includes(",") ? m[2].replace(/\./g, "").replace(",", ".") : m[2];
  const amount = Number(numStr);
  if (!(amount > 0)) return null;
  const sign = m[1] === "+" || m[1] === "-" ? m[1] : null;
  return { amount, sign };
}

function parseDateFromText(raw: string): string | null {
  const iso = /\b(\d{4}-\d{2}-\d{2})\b/.exec(raw);
  if (iso?.[1]) return iso[1];
  const br = /\b(\d{2})\/(\d{2})\/(\d{4})\b/.exec(raw);
  if (br?.[1] && br[2] && br[3]) return `${br[3]}-${br[2]}-${br[1]}`;
  return null;
}

export function parseBatchTransactions(text: string, defaults: BatchImportDefaults): ParsedBatchTx[] {
  const trimmed = text.trim();
  if (!trimmed) return [];

  const hasBlockSeparators = /\n\s*-{3,}\s*\n|\n\s*\n/.test(trimmed);
  const rawBlocks = hasBlockSeparators
    ? trimmed
        .split(/\n\s*-{3,}\s*\n|\n\s*\n/)
        .map((b) => b.trim())
        .filter(Boolean)
    : trimmed
        .split(/\n/)
        .map((b) => b.trim())
        .filter(Boolean);

  const normalizedCategories = defaults.categories.map((c) => ({ raw: c, norm: normalizeSearch(c) }));
  const normalizedPayments = [...defaults.paymentMethods]
    .sort((a, b) => b.length - a.length)
    .map((p) => ({ raw: p, norm: normalizeSearch(p) }));

  const results: ParsedBatchTx[] = [];

  for (const block of rawBlocks) {
    const lines = block
      .split(/\n/)
      .map((l) => l.trim())
      .filter((l) => l && !/^-{3,}$/.test(l));
    if (lines.length === 0) continue;

    let date = defaults.date;
    let type: Tx["type"] = defaults.type;
    let category = defaults.category;
    let payment = defaults.payment;
    let amount = 0;
    const descParts: string[] = [];

    const firstLine = lines[0];
    if (lines.length === 1 && firstLine?.includes(";")) {
      const parts = firstLine.split(";").map((p) => p.trim());
      if (parts[0]) descParts.push(parts[0]);
      for (const p of parts.slice(1)) {
        const d = parseDateFromText(p);
        if (d) {
          date = d;
          continue;
        }
        const parsedVal = parseBrAmount(p);
        if (parsedVal && amount === 0) {
          amount = parsedVal.amount;
          if (parsedVal.sign === "+") type = "Entrada";
          if (parsedVal.sign === "-") type = "Saída";
          continue;
        }
        const normP = normalizeSearch(p);
        const matchedPay = normalizedPayments.find((m) => m.norm === normP || normP.includes(m.norm));
        if (matchedPay) {
          payment = matchedPay.raw;
          continue;
        }
        const matchedCat = normalizedCategories.find((c) => c.norm === normP);
        if (matchedCat) {
          category = matchedCat.raw;
          continue;
        }
      }
    } else {
      for (const line of lines) {
        const normLine = normalizeSearch(line);

        const dateFound = parseDateFromText(line);
        if (dateFound && line.replace(/\d{2}\/\d{2}\/\d{4}|\d{4}-\d{2}-\d{2}/, "").trim().length <= 6) {
          date = dateFound;
          continue;
        }

        if (/^descri[cç][aã]o\b/i.test(line)) {
          const cleaned = line.replace(/^descri[cç][aã]o\s*:?\s*/i, "").trim();
          if (cleaned) descParts.push(cleaned);
          continue;
        }

        if (/^via\s+/i.test(line)) {
          const payText = line.replace(/^via\s+/i, "").trim();
          const normPay = normalizeSearch(payText);
          const matchedPay = normalizedPayments.find((m) => m.norm === normPay || normPay.includes(m.norm));
          payment = matchedPay ? matchedPay.raw : payText;
          continue;
        }

        const exactCategory = normalizedCategories.find((c) => c.norm === normLine);
        if (exactCategory) {
          category = exactCategory.raw;
          continue;
        }

        const exactPayment = normalizedPayments.find((m) => m.norm === normLine);
        if (exactPayment) {
          payment = exactPayment.raw;
          continue;
        }

        if (/^[+-]?\s*R\$/.test(line) || /^[+-]\s*\d/.test(line)) {
          const parsedVal = parseBrAmount(line);
          if (parsedVal) {
            amount = parsedVal.amount;
            if (parsedVal.sign === "+") type = "Entrada";
            if (parsedVal.sign === "-") type = "Saída";
            continue;
          }
        }

        // Fallback: single line with trailing value like "Escova - Ana R$ 80,00" or "Escova Maria - 80,00"
        const inlineAmount =
          /([+-]?\s*R\$\s*\d{1,3}(?:\.\d{3})*,\d{2}|[+-]?\s*R\$\s*\d+(?:[.,]\d{1,2})?|(?:[-–—:]\s*|[+-]\s*|\s+)([+-]?\d{1,3}(?:\.\d{3})*,\d{2}))\s*$/i.exec(
            line,
          );
        if (inlineAmount?.[1] && amount === 0) {
          const valText = inlineAmount[2] ?? inlineAmount[1];
          const parsedVal = parseBrAmount(valText);
          if (parsedVal) {
            amount = parsedVal.amount;
            if (parsedVal.sign === "+") type = "Entrada";
            if (parsedVal.sign === "-") type = "Saída";
            const rest = line.slice(0, inlineAmount.index).replace(/[-–—:]\s*$/, "").trim();
            if (rest) descParts.push(rest);
            continue;
          }
        }

        descParts.push(line);
      }
    }

    const description = descParts.join(" — ").trim();
    if (description && amount > 0) {
      results.push({
        date,
        type,
        category,
        description,
        amount,
        payment,
        status: defaults.status === "Pendente" ? "Pendente" : type === "Saída" ? "Pago" : "Concluído",
      });
    }
  }

  return results;
}

export function nextStockCode(stock: Item[]): string {
  let max = stock.length;
  const existing = new Set(stock.map((i) => i.code.toUpperCase()));
  for (const item of stock) {
    const m = /^EST-(\d+)$/i.exec(item.code.trim());
    if (m?.[1]) max = Math.max(max, Number(m[1]));
  }
  let candidate = `EST-${String(max + 1).padStart(3, "0")}`;
  while (existing.has(candidate.toUpperCase())) {
    max += 1;
    candidate = `EST-${String(max + 1).padStart(3, "0")}`;
  }
  return candidate;
}

export function addStockItem(d: Data, item: Omit<Item, "code"> & { code?: string | undefined }): Data {
  const code = item.code?.trim() || nextStockCode(d.stock);
  const next: Item = {
    code,
    name: item.name.trim(),
    category: item.category.trim() || "Geral",
    min: Math.max(0, Number(item.min) || 0),
    qty: Math.max(0, Number(item.qty) || 0),
    cost: Math.max(0, Number(item.cost) || 0),
  };
  return { ...d, stock: [...d.stock, next] };
}

export function updateStockItem(d: Data, originalCode: string, updated: Item): Data {
  const next: Item = {
    code: updated.code.trim() || originalCode,
    name: updated.name.trim(),
    category: updated.category.trim() || "Geral",
    min: Math.max(0, Number(updated.min) || 0),
    qty: Math.max(0, Number(updated.qty) || 0),
    cost: Math.max(0, Number(updated.cost) || 0),
  };
  return {
    ...d,
    stock: d.stock.map((i) => (i.code === originalCode ? next : i)),
  };
}

export function deleteStockItem(d: Data, code: string): Data {
  return { ...d, stock: d.stock.filter((i) => i.code !== code) };
}

export function recordStockPurchase(
  d: Data,
  params: {
    code: string;
    qty: number;
    unitCost: number;
    date: string;
    payment: string;
    syncCash: boolean;
  },
): Data {
  const target = d.stock.find((i) => i.code === params.code);
  if (!target) return d;
  const qty = Math.max(1, Math.floor(params.qty));
  const unitCost = Math.max(0, Number(params.unitCost) || 0);
  const nextStock = d.stock.map((i) =>
    i.code === params.code ? { ...i, qty: i.qty + qty, cost: unitCost } : i,
  );
  if (!params.syncCash || !(qty * unitCost > 0)) {
    return { ...d, stock: nextStock };
  }
  const total = Number((qty * unitCost).toFixed(2));
  return {
    ...d,
    stock: nextStock,
    transactions: [
      ...d.transactions,
      {
        id: `TR-${String(d.transactions.length + 1).padStart(3, "0")}-${Date.now() % 1000}`,
        date: params.date,
        type: "Saída",
        category: "Insumos/Produtos",
        description: `Compra estoque: ${target.name} (${qty} un.)`,
        amount: total,
        payment: params.payment,
        status: "Pago",
        account: "Stone / Ton",
        entryKind: "Saída - Compra de Produtos (NF-e)",
        hasInvoice: "Sim (NF-e / Recibo)",
      },
    ],
  };
}

export function addStaff(d: Data, member: Staff): Data {
  const next: Staff = {
    name: member.name.trim(),
    role: member.role.trim(),
    salary: Math.max(0, Number(member.salary) || 0),
    rate: Math.min(1, Math.max(0, Number(member.rate) || 0)),
    advance: Math.max(0, Number(member.advance) || 0),
    ...(member.contractStatus ? { contractStatus: member.contractStatus } : {}),
    ...(typeof member.isPartner === "boolean" ? { isPartner: member.isPartner } : {}),
  };
  return { ...d, staff: [...d.staff, next] };
}

export function updateStaff(d: Data, originalName: string, updated: Staff): Data {
  const nextName = updated.name.trim();
  const next: Staff = {
    name: nextName,
    role: updated.role.trim(),
    salary: Math.max(0, Number(updated.salary) || 0),
    rate: Math.min(1, Math.max(0, Number(updated.rate) || 0)),
    advance: Math.max(0, Number(updated.advance) || 0),
    ...(updated.contractStatus ? { contractStatus: updated.contractStatus } : {}),
    ...(typeof updated.isPartner === "boolean" ? { isPartner: updated.isPartner } : {}),
  };
  return {
    ...d,
    staff: d.staff.map((s) => (s.name === originalName ? next : s)),
    services:
      nextName !== originalName
        ? d.services.map((v) => (v.staff === originalName ? { ...v, staff: nextName } : v))
        : d.services,
    payouts:
      nextName !== originalName
        ? getStaffPayouts(d).map((p) => (p.staff === originalName ? { ...p, staff: nextName } : p))
        : getStaffPayouts(d),
  };
}

export function toggleStaffContract(d: Data, name: string): Data {
  return {
    ...d,
    staff: d.staff.map((s) =>
      s.name === name
        ? { ...s, contractStatus: s.contractStatus === "Assinado" ? "Pendente" : "Assinado" }
        : s,
    ),
  };
}

export function deleteStaff(d: Data, name: string): Data {
  return { ...d, staff: d.staff.filter((s) => s.name !== name) };
}

export function addStaffPayout(
  d: Data,
  payout: Omit<StaffPayout, "id">,
  syncCash = false,
): Data {
  const id = `PG-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  const entry: StaffPayout = {
    id,
    date: payout.date,
    staff: payout.staff.trim(),
    kind: payout.kind,
    periodType: payout.periodType,
    periodLabel: payout.periodLabel.trim(),
    amount: Math.max(0, Number(payout.amount) || 0),
    payment: payout.payment.trim(),
    ...(payout.periodStart ? { periodStart: payout.periodStart } : {}),
    ...(payout.periodEnd ? { periodEnd: payout.periodEnd } : {}),
    ...(payout.notes?.trim() ? { notes: payout.notes.trim() } : {}),
  };
  const nextPayouts = [...getStaffPayouts(d), entry];
  if (!syncCash || !(entry.amount > 0)) {
    return { ...d, payouts: nextPayouts };
  }
  const category = entry.kind === "Salário" ? "Despesas Fixas" : "Comissão";
  const desc = `${entry.kind} - ${entry.staff} (${entry.periodLabel})`;
  return {
    ...d,
    payouts: nextPayouts,
    transactions: [
      ...d.transactions,
      {
        id: `TR-${String(d.transactions.length + 1).padStart(3, "0")}-${Date.now() % 1000}`,
        date: entry.date,
        type: "Saída",
        category,
        description: desc,
        amount: entry.amount,
        payment: entry.payment,
        status: "Pago",
        account: "Stone / Ton",
        entryKind: entry.kind === "Salário" ? "Saída - Conta Fixa do Salão" : "Saída - Repasse Parceira",
        hasInvoice: "Sim (NF-e / Recibo)",
      },
    ],
  };
}

export function updateStaffPayout(d: Data, id: string, updated: Omit<StaffPayout, "id">): Data {
  const entry: StaffPayout = {
    id,
    date: updated.date,
    staff: updated.staff.trim(),
    kind: updated.kind,
    periodType: updated.periodType,
    periodLabel: updated.periodLabel.trim(),
    amount: Math.max(0, Number(updated.amount) || 0),
    payment: updated.payment.trim(),
    ...(updated.periodStart ? { periodStart: updated.periodStart } : {}),
    ...(updated.periodEnd ? { periodEnd: updated.periodEnd } : {}),
    ...(updated.notes?.trim() ? { notes: updated.notes.trim() } : {}),
  };
  return {
    ...d,
    payouts: getStaffPayouts(d).map((p) => (p.id === id ? entry : p)),
  };
}

export function deleteStaffPayout(d: Data, id: string): Data {
  return {
    ...d,
    payouts: getStaffPayouts(d).filter((p) => p.id !== id),
  };
}

export function getWeekBounds(dateStr: string): { start: string; end: string; label: string } {
  const parts = dateStr.split("-").map(Number);
  const year = parts[0] ?? new Date().getFullYear();
  const month = (parts[1] ?? 1) - 1;
  const day = parts[2] ?? 1;
  const dt = new Date(year, month, day);
  const dow = dt.getDay(); // 0=Sun, 1=Mon, ...
  const diffToMon = dow === 0 ? -6 : 1 - dow;
  const monday = new Date(year, month, day + diffToMon);
  const sunday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6);
  const fmtIso = (x: Date) =>
    `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
  const fmtBrShort = (x: Date) =>
    `${String(x.getDate()).padStart(2, "0")}/${String(x.getMonth() + 1).padStart(2, "0")}`;
  const start = fmtIso(monday);
  const end = fmtIso(sunday);
  const label = `${fmtBrShort(monday)} a ${fmtBrShort(sunday)}/${sunday.getFullYear()}`;
  return { start, end, label };
}

export type ServiceFilters = {
  query?: string | undefined;
  staff?: string | undefined;
  dateFrom?: string | undefined;
  dateTo?: string | undefined;
};

export function filterIndexedServices(
  services: Service[],
  filters: ServiceFilters,
): { service: Service; index: number }[] {
  const q = filters.query ? normalizeSearch(filters.query.trim()) : "";
  const staff = filters.staff && filters.staff !== "Todos" ? filters.staff : "";
  const dateFrom = filters.dateFrom?.trim() ?? "";
  const dateTo = filters.dateTo?.trim() ?? "";

  return services
    .map((service, index) => ({ service, index }))
    .filter(({ service: s }) => {
      if (staff && s.staff !== staff) return false;
      if (dateFrom && s.date < dateFrom) return false;
      if (dateTo && s.date > dateTo) return false;
      if (q) {
        const haystack = normalizeSearch(
          `${s.staff} ${s.client} ${s.service} ${s.date} ${fdate(s.date)} ${s.amount} ${brl(s.amount)}`,
        );
        if (!haystack.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => b.service.date.localeCompare(a.service.date));
}

export type WeeklyCommissionRow = {
  key: string;
  weekStart: string;
  weekEnd: string;
  label: string;
  staff: string;
  count: number;
  billed: number;
  commission: number;
  paid: number;
  remaining: number;
  status: "Pago" | "Parcial" | "Pendente";
};

export function weeklyCommissionBreakdown(
  services: Service[],
  payouts: StaffPayout[],
  staffFilter?: string | undefined,
): WeeklyCommissionRow[] {
  const filteredServices =
    staffFilter && staffFilter !== "Todos"
      ? services.filter((s) => s.staff === staffFilter)
      : services;

  const map = new Map<
    string,
    { weekStart: string; weekEnd: string; label: string; staff: string; count: number; billed: number; commission: number }
  >();

  for (const s of filteredServices) {
    const wb = getWeekBounds(s.date);
    const key = `${wb.start}__${s.staff}`;
    const existing = map.get(key);
    if (existing) {
      existing.count += 1;
      existing.billed += s.amount;
      existing.commission += s.amount * s.rate;
    } else {
      map.set(key, {
        weekStart: wb.start,
        weekEnd: wb.end,
        label: wb.label,
        staff: s.staff,
        count: 1,
        billed: s.amount,
        commission: s.amount * s.rate,
      });
    }
  }

  const rows: WeeklyCommissionRow[] = [];
  for (const [key, entry] of map.entries()) {
    const paid = payouts
      .filter((p) => {
        if (p.staff !== entry.staff) return false;
        if (p.kind !== "Comissão" && p.kind !== "Comissão + Salário") return false;
        if (p.periodType !== "Semana") return false;
        if (p.periodStart) return p.periodStart === entry.weekStart;
        if (p.periodLabel === entry.label) return true;
        return p.date >= entry.weekStart && p.date <= entry.weekEnd;
      })
      .reduce((acc, p) => acc + p.amount, 0);
    const remaining = Math.max(0, Number((entry.commission - paid).toFixed(2)));
    const status: WeeklyCommissionRow["status"] =
      paid >= entry.commission - 0.01 && entry.commission > 0
        ? "Pago"
        : paid > 0
          ? "Parcial"
          : "Pendente";
    rows.push({
      key,
      ...entry,
      paid,
      remaining,
      status,
    });
  }

  return rows.sort((a, b) => b.weekStart.localeCompare(a.weekStart) || a.staff.localeCompare(b.staff));
}

export function payoutsInPeriod(payouts: StaffPayout[], yearMonth: string): StaffPayout[] {
  if (!yearMonth || yearMonth === "all") return payouts;
  return payouts.filter((p) => {
    if (p.periodStart && p.periodStart.startsWith(yearMonth)) return true;
    if (p.periodEnd && p.periodEnd.startsWith(yearMonth)) return true;
    return p.date.startsWith(yearMonth);
  });
}

export function staffTransferTotals(staffName: string, net: number, payouts: StaffPayout[]) {
  const mine = payouts.filter((p) => p.staff === staffName);
  const paidCommission = mine
    .filter((p) => p.kind === "Comissão")
    .reduce((a, p) => a + p.amount, 0);
  const paidSalary = mine
    .filter((p) => p.kind === "Salário")
    .reduce((a, p) => a + p.amount, 0);
  const paidTotal = mine.reduce((a, p) => a + p.amount, 0);
  const remaining = Math.max(0, Number((net - paidTotal).toFixed(2)));
  return { paidCommission, paidSalary, paidTotal, remaining, count: mine.length };
}

export function addFixedBill(d: Data, bill: Omit<FixedBill, "id">): Data {
  const current = getFixedBills(d);
  const next: FixedBill = {
    ...bill,
    id: `CF-${String(current.length + 1).padStart(3, "0")}-${Date.now() % 1000}`,
    name: bill.name.trim(),
    dueDay: Math.min(31, Math.max(1, Math.floor(bill.dueDay) || 1)),
    expectedAmount: Math.max(0, Number(bill.expectedAmount) || 0),
    notes: bill.notes.trim(),
  };
  return { ...d, fixedBills: [...current, next] };
}

export function updateFixedBill(d: Data, id: string, updated: Omit<FixedBill, "id" | "paymentsByMonth">): Data {
  return {
    ...d,
    fixedBills: getFixedBills(d).map((b) =>
      b.id === id
        ? {
            ...b,
            ...updated,
            name: updated.name.trim(),
            dueDay: Math.min(31, Math.max(1, Math.floor(updated.dueDay) || 1)),
            expectedAmount: Math.max(0, Number(updated.expectedAmount) || 0),
            notes: updated.notes.trim(),
          }
        : b,
    ),
  };
}

export function deleteFixedBill(d: Data, id: string): Data {
  return { ...d, fixedBills: getFixedBills(d).filter((b) => b.id !== id) };
}

export function payFixedBillForMonth(
  d: Data,
  params: {
    billId: string;
    yearMonth: string;
    amount: number;
    date: string;
    account: string;
    payment: string;
    hasInvoice: InvoiceStatus;
    syncCash: boolean;
  },
): Data {
  const bill = getFixedBills(d).find((b) => b.id === params.billId);
  if (!bill) return d;
  const amount = Math.max(0, Number(params.amount) || 0);
  const meta = entryKindMeta(bill.entryKind);
  let nextTransactions = d.transactions;
  let txId: string | undefined;
  if (params.syncCash && amount > 0) {
    txId = `TR-${String(d.transactions.length + 1).padStart(3, "0")}-${Date.now() % 1000}`;
    nextTransactions = [
      ...d.transactions,
      {
        id: txId,
        date: params.date,
        type: meta.type,
        category: meta.category,
        description: bill.name,
        amount,
        payment: params.payment,
        status: meta.type === "Saída" ? "Pago" : "Concluído",
        account: params.account,
        entryKind: bill.entryKind,
        hasInvoice: params.hasInvoice,
      },
    ];
  }
  const paymentRecord: FixedBillPayment = {
    amount,
    date: params.date,
    ...(txId ? { txId } : {}),
  };
  return {
    ...d,
    transactions: nextTransactions,
    fixedBills: getFixedBills(d).map((b) =>
      b.id === params.billId
        ? {
            ...b,
            paymentsByMonth: {
              ...(b.paymentsByMonth ?? {}),
              [params.yearMonth]: paymentRecord,
            },
          }
        : b,
    ),
  };
}

export function unpayFixedBillForMonth(d: Data, billId: string, yearMonth: string): Data {
  return {
    ...d,
    fixedBills: getFixedBills(d).map((b) => {
      if (b.id !== billId || !b.paymentsByMonth) return b;
      const copy = { ...b.paymentsByMonth };
      delete copy[yearMonth];
      return { ...b, paymentsByMonth: copy };
    }),
  };
}

export type BudgetLine = {
  key: string;
  label: string;
  sign: "+" | "-" | "=";
  target: number;
  actual: number;
  diff: number;
  pctOfRevenue: number;
  rule: string;
};

export function budgetSummary(d: Data) {
  const targets = getBudgetTargets(d);
  const active = d.transactions.filter((t) => t.status !== "Cancelado");
  const sumKind = (kind: CashEntryKind) =>
    active.filter((t) => resolveEntryKind(t) === kind).reduce((a, t) => a + t.amount, 0);

  const revenue = sumKind("Entrada - Cliente/Maquininha");
  const partnerTransfer = sumKind("Saída - Repasse Parceira");
  const taxesAndFees = sumKind("Saída - Imposto/Taxa Maquininha");
  const fixedCosts = sumKind("Saída - Conta Fixa do Salão");
  const productsNfe = sumKind("Saída - Compra de Produtos (NF-e)");
  const proLaboreInss = sumKind("Saída - Pró-labore / INSS Geisa");

  const totalOutTarget =
    targets.partnerTransfer +
    targets.taxesAndFees +
    targets.fixedCosts +
    targets.productsNfe +
    targets.proLaboreInss;
  const totalOutActual =
    partnerTransfer + taxesAndFees + fixedCosts + productsNfe + proLaboreInss;

  const netTarget = targets.revenue - totalOutTarget;
  const netActual = revenue - totalOutActual;

  const pctRev = (v: number) => (revenue > 0 ? v / revenue : 0);

  const lines: BudgetLine[] = [
    {
      key: "revenue",
      label: "(+) Faturamento Bruto do Salão",
      sign: "+",
      target: targets.revenue,
      actual: revenue,
      diff: revenue - targets.revenue,
      pctOfRevenue: revenue > 0 ? 1 : 0,
      rule: "Tudo que entra de clientes (Pix maquininha, cartão, dinheiro)",
    },
    {
      key: "partnerTransfer",
      label: "(-) Repasse Profissionais Parceiras",
      sign: "-",
      target: targets.partnerTransfer,
      actual: partnerTransfer,
      diff: targets.partnerTransfer - partnerTransfer,
      pctOfRevenue: pctRev(partnerTransfer),
      rule: "Cota das parceiras (Lei do Salão-Parceiro; abate do imposto DAS)",
    },
    {
      key: "taxesAndFees",
      label: "(-) Impostos e Taxas (DAS + Stone/Ton)",
      sign: "-",
      target: targets.taxesAndFees,
      actual: taxesAndFees,
      diff: targets.taxesAndFees - taxesAndFees,
      pctOfRevenue: pctRev(taxesAndFees),
      rule: "DAS Simples Nacional (dia 20) + taxas de cartão",
    },
    {
      key: "fixedCosts",
      label: "(-) Contas Fixas (Aluguel, Luz, Água, Contador)",
      sign: "-",
      target: targets.fixedCosts,
      actual: fixedCosts,
      diff: targets.fixedCosts - fixedCosts,
      pctOfRevenue: pctRev(fixedCosts),
      rule: "Aluguel + Light + Água/Internet + Contador + despesas do espaço",
    },
    {
      key: "productsNfe",
      label: "(-) Produtos e Cosméticos (Com Nota Fiscal)",
      sign: "-",
      target: targets.productsNfe,
      actual: productsNfe,
      diff: targets.productsNfe - productsNfe,
      pctOfRevenue: pctRev(productsNfe),
      rule: "Insumos e cosméticos — sempre exigir NF-e no CNPJ",
    },
    {
      key: "proLaboreInss",
      label: "(-) Pró-labore da Geisa + INSS (Dia 05)",
      sign: "-",
      target: targets.proLaboreInss,
      actual: proLaboreInss,
      diff: targets.proLaboreInss - proLaboreInss,
      pctOfRevenue: pctRev(proLaboreInss),
      rule: "Salário fixo da titular (líquido + INSS)",
    },
  ];

  const surplusLine: BudgetLine = {
    key: "surplus",
    label: "(=) SOBRA LÍQUIDA DO SALÃO",
    sign: "=",
    target: netTarget,
    actual: netActual,
    diff: netActual - netTarget,
    pctOfRevenue: pctRev(netActual),
    rule: "Lucro real que sobrou após pagar TODAS as contas do mês",
  };

  const reserveTarget = Math.max(0, netTarget * targets.reserveRate);
  const profitDistTarget = Math.max(0, netTarget * targets.profitDistRate);
  const reserveActual = sumKind("Reserva - Guardar no Baú/CDB");
  const profitDistActual = sumKind("Retirada - Lucro Livre para Geisa PF");
  const neutralActual = sumKind("Neutro - Transferência Interna / Aporte");

  const pctNet = (v: number) => (netActual !== 0 ? v / netActual : 0);

  return {
    targets,
    lines,
    surplusLine,
    revenue,
    totalOutTarget,
    totalOutActual,
    netTarget,
    netActual,
    reserve: {
      target: reserveTarget,
      actual: reserveActual,
      diff: reserveActual - reserveTarget,
      pctOfSurplus: pctNet(reserveActual),
      recommendedFromActual: Math.max(0, netActual * targets.reserveRate),
    },
    profitDist: {
      target: profitDistTarget,
      actual: profitDistActual,
      diff: profitDistActual - profitDistTarget,
      pctOfSurplus: pctNet(profitDistActual),
      recommendedFromActual: Math.max(0, netActual * targets.profitDistRate),
    },
    neutral: {
      actual: neutralActual,
    },
  };
}

export function partnerDasSummary(d: Data) {
  const dasRate = getBudgetTargets(d).dasRate;
  const rows = d.staff.map((s) => {
    const produced = d.services
      .filter((v) => v.staff === s.name)
      .reduce((acc, v) => acc + v.amount, 0);
    const partnerShare = d.services
      .filter((v) => v.staff === s.name)
      .reduce((acc, v) => acc + v.amount * v.rate, 0);
    const salonShare = Math.max(0, produced - partnerShare);
    const contractStatus = s.contractStatus ?? "Pendente";
    return {
      name: s.name,
      role: s.role,
      rate: s.rate,
      produced,
      partnerShare,
      salonShare,
      contractStatus,
      estimatedDasSaved: partnerShare * dasRate,
    };
  });
  const totalProduced = rows.reduce((a, r) => a + r.produced, 0);
  const totalPartnerShare = rows.reduce((a, r) => a + r.partnerShare, 0);
  const totalSalonShare = rows.reduce((a, r) => a + r.salonShare, 0);
  const signedAbatement = rows
    .filter((r) => r.contractStatus === "Assinado")
    .reduce((a, r) => a + r.partnerShare, 0);
  const pendingContracts = rows.filter((r) => r.contractStatus !== "Assinado").length;
  return {
    rows,
    totalProduced,
    totalPartnerShare,
    totalSalonShare,
    signedAbatement,
    potentialDasSaved: totalPartnerShare * dasRate,
    signedDasSaved: signedAbatement * dasRate,
    pendingContracts,
    dasRate,
  };
}

export function addPaymentMethod(d: Data, name: string): Data {
  const trimmed = name.trim();
  if (!trimmed) return d;
  const current = getPaymentMethods(d);
  if (current.some((m) => m.toLowerCase() === trimmed.toLowerCase())) return d;
  return { ...d, paymentMethods: [...current, trimmed] };
}

export function updatePaymentMethod(d: Data, originalName: string, newName: string): Data {
  const trimmed = newName.trim();
  if (!trimmed) return d;
  const current = getPaymentMethods(d);
  if (current.some((m) => m !== originalName && m.toLowerCase() === trimmed.toLowerCase())) return d;
  return {
    ...d,
    paymentMethods: current.map((m) => (m === originalName ? trimmed : m)),
    transactions:
      trimmed !== originalName
        ? d.transactions.map((t) => (t.payment === originalName ? { ...t, payment: trimmed } : t))
        : d.transactions,
    withdrawals:
      trimmed !== originalName
        ? d.withdrawals.map((w) => (w.payment === originalName ? { ...w, payment: trimmed } : w))
        : d.withdrawals,
    payouts:
      trimmed !== originalName
        ? getStaffPayouts(d).map((p) => (p.payment === originalName ? { ...p, payment: trimmed } : p))
        : getStaffPayouts(d),
  };
}

export function deletePaymentMethod(d: Data, name: string): Data {
  return { ...d, paymentMethods: getPaymentMethods(d).filter((m) => m !== name) };
}

const KEY = "geisa-lorena-financas-v1";

export type SaveStatus = "idle" | "saving" | "saved" | "error";

export function todayLocal(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function useStore(userId: string) {
  const [data, setDataState] = useState<Data>(initial);
  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const [reloadTick, setReloadTick] = useState(0);
  const dirtyRef = useRef(false);
  const latestDataRef = useRef<Data>(initial);
  latestDataRef.current = data;

  const setData = useCallback((updater: Data | ((prev: Data) => Data)) => {
    dirtyRef.current = true;
    setSaveStatus("saving");
    setDataState(updater);
  }, []);

  const persistToCloud = useCallback(
    async (snapshot: Data) => {
      setSaveStatus("saving");
      try {
        localStorage.setItem(`${KEY}:${userId}`, JSON.stringify(snapshot));
      } catch {
        /* ignore storage quota errors */
      }
      const { error } = await supabase
        .from("studio_data")
        .upsert({ user_id: userId, data: snapshot as never, updated_at: new Date().toISOString() });
      if (error) {
        console.error(error);
        setSaveStatus("error");
        return false;
      }
      dirtyRef.current = false;
      setSaveStatus("saved");
      return true;
    },
    [userId],
  );

  useEffect(() => {
    let alive = true;
    setLoadError(null);
    setReady(false);
    (async () => {
      const { data: row, error } = await supabase
        .from("studio_data")
        .select("data")
        .eq("user_id", userId)
        .maybeSingle();
      if (!alive) return;
      if (error) {
        console.error(error);
        setLoadError("Não foi possível carregar seus dados da nuvem. Verifique sua conexão e tente novamente.");
        return;
      }
      if (row?.data) {
        const normalized = normalizeData(row.data as unknown as Partial<Data>);
        dirtyRef.current = false;
        setDataState(normalized);
        setSaveStatus("saved");
      } else {
        // first login: bring over anything saved on this device
        let start = initial;
        const raw = localStorage.getItem(`${KEY}:${userId}`) ?? localStorage.getItem(KEY);
        if (raw) {
          try {
            start = normalizeData(JSON.parse(raw));
          } catch {
            /* ignore */
          }
        }
        dirtyRef.current = false;
        setDataState(start);
        const { error: insertError } = await supabase
          .from("studio_data")
          .insert({ user_id: userId, data: start as never });
        if (!alive) return;
        if (insertError) {
          console.error(insertError);
          setSaveStatus("error");
        } else {
          setSaveStatus("saved");
        }
      }
      setReady(true);
    })();
    return () => {
      alive = false;
    };
  }, [userId, reloadTick]);

  useEffect(() => {
    if (!ready || !dirtyRef.current) return;
    const t = setTimeout(() => {
      void persistToCloud(data);
    }, 600);
    return () => clearTimeout(t);
  }, [data, ready, persistToCloud]);

  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (dirtyRef.current || saveStatus === "saving" || saveStatus === "error") {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [saveStatus]);

  return {
    data,
    setData,
    ready,
    loadError,
    saveStatus,
    retryLoad: () => setReloadTick((n) => n + 1),
    retrySave: () => void persistToCloud(latestDataRef.current),
    reset: () => setData(initial),
  };
}

export const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export const pct = (n: number) => `${(n * 100).toFixed(1)}%`;
export const fdate = (s: string) => s.split("-").reverse().join("/");

export function availableMonths(d: Data): string[] {
  const set = new Set<string>();
  for (const date of [
    ...d.transactions.map((t) => t.date),
    ...d.services.map((s) => s.date),
    ...d.withdrawals.map((w) => w.date),
    ...getStaffPayouts(d).map((p) => p.periodStart ?? p.date),
  ]) {
    if (/^\d{4}-\d{2}/.test(date)) set.add(date.slice(0, 7));
  }
  return [...set].sort((a, b) => b.localeCompare(a));
}

export function availableYears(d: Data): string[] {
  const set = new Set<string>();
  for (const ym of availableMonths(d)) set.add(ym.slice(0, 4));
  if (set.size === 0) set.add(todayLocal().slice(0, 4));
  return [...set].sort((a, b) => b.localeCompare(a));
}

export function formatYearMonth(ym: string): string {
  const year = ym.slice(0, 4);
  const monthIndex = Number(ym.slice(5, 7)) - 1;
  const monthName = MONTHS[monthIndex];
  return monthName ? `${monthName}/${year}` : ym;
}

export function scopeDataByMonth(d: Data, yearMonth: string): Data {
  if (!yearMonth || yearMonth === "all") return d;
  return {
    ...d,
    transactions: d.transactions.filter((t) => t.date.startsWith(yearMonth)),
    services: d.services.filter((s) => s.date.startsWith(yearMonth)),
    withdrawals: d.withdrawals.filter((w) => w.date.startsWith(yearMonth)),
    payouts: payoutsInPeriod(getStaffPayouts(d), yearMonth),
  };
}

export function summary(d: Data) {
  const sum = (a: Tx[]) => a.reduce((s, t) => s + t.amount, 0);
  const active = d.transactions.filter((t) => t.status !== "Cancelado");
  const inc = active.filter((t) => t.type === "Entrada");
  const out = active.filter((t) => t.type === "Saída");
  const realizedInc = inc.filter((t) => t.status !== "Pendente");
  const realizedOut = out.filter((t) => t.status !== "Pendente");
  const pendingInc = inc.filter((t) => t.status === "Pendente");
  const pendingOutList = out.filter((t) => t.status === "Pendente");
  const revenue = sum(inc), expenses = sum(out), profit = revenue - expenses;
  const realizedRevenue = sum(realizedInc), realizedExpenses = sum(realizedOut), realizedProfit = realizedRevenue - realizedExpenses;
  const pendingIn = sum(pendingInc), pendingOut = sum(pendingOutList), pendingCount = pendingInc.length + pendingOutList.length;
  const services = sum(inc.filter((t) => t.category === "Serviços"));
  const products = sum(inc.filter((t) => t.category === "Venda Produtos"));
  const supplies = sum(out.filter((t) => t.category === "Insumos/Produtos"));
  const stockValue = d.stock.reduce((s, i) => s + i.qty * i.cost, 0);
  const critical = d.stock.filter((i) => i.qty <= i.min).length;
  const team = d.staff.map((s) => {
    const done = d.services.filter((v) => v.staff === s.name);
    const billed = done.reduce((a, v) => a + v.amount, 0);
    const commission = done.reduce((a, v) => a + v.amount * v.rate, 0);
    return { ...s, billed, commission, net: s.salary + commission - s.advance };
  });
  const payroll = team.reduce((a, t) => a + t.net, 0);
  const withdrawn = d.withdrawals.reduce((a, w) => a + w.amount, 0);
  const ceiling = Math.max(0, profit * d.safeRate);
  return {
    revenue,
    expenses,
    profit,
    realizedRevenue,
    realizedExpenses,
    realizedProfit,
    pendingIn,
    pendingOut,
    pendingCount,
    margin: revenue > 0 ? profit / revenue : 0,
    services,
    products,
    supplies,
    other: expenses - supplies,
    stockValue,
    critical,
    team,
    payroll,
    withdrawn,
    ceiling,
    residual: profit - withdrawn,
  };
}

export const MONTHS = ["Janeiro","Fevereiro","Março","Abril","Maio","Junho","Julho","Agosto","Setembro","Outubro","Novembro","Dezembro"];
export function monthly(d: Data, year?: string | undefined) {
  let acc = 0;
  const activeTx = d.transactions.filter(
    (t) => t.status !== "Cancelado" && (!year || year === "all" || t.date.startsWith(year)),
  );
  const activeWd = d.withdrawals.filter((w) => !year || year === "all" || w.date.startsWith(year));
  return MONTHS.map((m, i) => {
    const tx = activeTx.filter((t) => Number(t.date.slice(5, 7)) === i + 1);
    const inc = tx.filter((t) => t.type === "Entrada").reduce((a, t) => a + t.amount, 0);
    const out = tx.filter((t) => t.type === "Saída").reduce((a, t) => a + t.amount, 0);
    const pl = activeWd.filter((w) => Number(w.date.slice(5, 7)) === i + 1).reduce((a, w) => a + w.amount, 0);
    const profit = inc - out - pl;
    acc += profit;
    return { month: m, inc, out, pl, profit, acc, margin: inc > 0 ? profit / inc : 0 };
  });
}
