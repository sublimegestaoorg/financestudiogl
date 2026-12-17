import {
  brl,
  entryKindMeta,
  fdate,
  normalizeSearch,
  todayLocal,
  type CashEntryKind,
  type InvoiceStatus,
  type Staff,
  type Tx,
  type TxType,
} from "@/lib/store";

export type StatementSource = "auto" | "inter" | "stone" | "ton" | "ofx" | "generic";
export type DetectedSource = Exclude<StatementSource, "auto">;
export type DetectedFormat = "ofx" | "csv" | "text";

export type StatementItem = {
  id: string;
  date: string;
  description: string;
  rawDescription: string;
  /** Positive magnitude of the transaction (gross when feeAmount > 0, otherwise face value) */
  amount: number;
  /** Optional fee amount detected from Stone/Ton sales CSV */
  feeAmount?: number;
  /** Optional net amount after fee from Stone/Ton sales CSV */
  netAmount?: number;
  /** Direction detected directly from the statement */
  direction: "in" | "out";
  type: TxType;
  entryKind: CashEntryKind;
  category: string;
  payment: string;
  account: string;
  hasInvoice: InvoiceStatus;
  selected: boolean;
  isDuplicate: boolean;
  duplicateOf?: string;
  confidence: "alta" | "media" | "padrao";
  matchedRule?: string;
};

export type StatementParseOptions = {
  source?: StatementSource;
  fileName?: string;
  defaultAccount?: string;
  accounts: string[];
  paymentMethods: string[];
  staff: Staff[];
  existingTransactions: Tx[];
};

export type StatementParseResult = {
  detectedSource: DetectedSource;
  detectedFormat: DetectedFormat;
  suggestedAccount: string;
  items: StatementItem[];
  skippedCanceled: number;
  warnings: string[];
};

export type StatementGroupTotal = {
  key: string;
  label: string;
  count: number;
  total: number;
  type: TxType;
};

export type StatementSummary = {
  totalItems: number;
  selectedCount: number;
  duplicateCount: number;
  totalIn: number;
  totalOut: number;
  totalReserve: number;
  totalNeutral: number;
  totalFees: number;
  netBalance: number;
  dateRange: { min: string; max: string } | null;
  byEntryKind: StatementGroupTotal[];
  byCategory: { category: string; count: number; total: number; type: TxType }[];
  byPayment: { payment: string; count: number; total: number }[];
};

export const STATEMENT_SOURCE_LABELS: Record<StatementSource, string> = {
  auto: "Automático",
  inter: "Banco Inter",
  stone: "Stone",
  ton: "Ton",
  ofx: "OFX / Banco",
  generic: "Outro CSV / Texto",
};

const CANCELED_STATUS_RE = /\b(cancelad[oa]|negad[oa]|recusad[oa]|estornad[oa]|falh[oa]|erro|rejeitad[oa])\b/;

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/** Parse BR or US monetary values into a signed number. Returns null if not a number. */
export function parseSignedAmount(raw: string): number | null {
  const cleaned = raw
    .replace(/\u00a0/g, " ")
    .replace(/R\$/gi, "")
    .trim();
  if (!cleaned) return null;

  let negative = false;
  let s = cleaned;
  if (s.startsWith("(") && s.endsWith(")")) {
    negative = true;
    s = s.slice(1, -1).trim();
  }
  if (s.startsWith("-")) {
    negative = true;
    s = s.slice(1).trim();
  } else if (s.startsWith("+")) {
    s = s.slice(1).trim();
  } else if (s.endsWith("-")) {
    negative = true;
    s = s.slice(0, -1).trim();
  } else if (s.endsWith("D") && /\d/.test(s)) {
    negative = true;
    s = s.slice(0, -1).trim();
  } else if (s.endsWith("C") && /\d/.test(s)) {
    s = s.slice(0, -1).trim();
  }

  s = s.replace(/\s+/g, "");
  if (!/^\d[\d.,]*$/.test(s)) return null;

  const hasComma = s.includes(",");
  const hasDot = s.includes(".");
  let normalized = s;

  if (hasComma && hasDot) {
    if (s.lastIndexOf(",") > s.lastIndexOf(".")) {
      // BR: 1.234,56
      normalized = s.replace(/\./g, "").replace(",", ".");
    } else {
      // US: 1,234.56
      normalized = s.replace(/,/g, "");
    }
  } else if (hasComma) {
    const parts = s.split(",");
    const last = parts[parts.length - 1] ?? "";
    if (parts.length === 2 && last.length <= 2) {
      normalized = s.replace(",", ".");
    } else {
      normalized = s.replace(/,/g, "");
    }
  } else if (hasDot) {
    const parts = s.split(".");
    const last = parts[parts.length - 1] ?? "";
    if (parts.length > 2 || last.length === 3) {
      normalized = s.replace(/\./g, "");
    }
  }

  const num = Number(normalized);
  if (!Number.isFinite(num)) return null;
  const signed = negative ? -Math.abs(num) : Math.abs(num);
  return round2(signed);
}

/** Parse dates in DD/MM/YYYY, DD/MM/YY, YYYY-MM-DD, DD-MM-YYYY or OFX YYYYMMDD formats. */
export function parseStatementDate(raw: string): string | null {
  const s = raw.trim();
  if (!s) return null;

  const iso = /\b(\d{4})-(\d{2})-(\d{2})\b/.exec(s);
  if (iso?.[1] && iso[2] && iso[3]) {
    return `${iso[1]}-${iso[2]}-${iso[3]}`;
  }

  const br4 = /\b(\d{1,2})[/-](\d{1,2})[/-](\d{4})\b/.exec(s);
  if (br4?.[1] && br4[2] && br4[3]) {
    return `${br4[3]}-${br4[2].padStart(2, "0")}-${br4[1].padStart(2, "0")}`;
  }

  const br2 = /\b(\d{1,2})[/-](\d{1,2})[/-](\d{2})\b/.exec(s);
  if (br2?.[1] && br2[2] && br2[3]) {
    const year = Number(br2[3]) >= 70 ? `19${br2[3]}` : `20${br2[3]}`;
    return `${year}-${br2[2].padStart(2, "0")}-${br2[1].padStart(2, "0")}`;
  }

  const ofx = /^(\d{4})(\d{2})(\d{2})/.exec(s);
  if (ofx?.[1] && ofx[2] && ofx[3]) {
    return `${ofx[1]}-${ofx[2]}-${ofx[3]}`;
  }

  return null;
}

function pickBestAccount(source: DetectedSource, accounts: string[], override?: string): string {
  if (override && override.trim()) return override;
  const normAccounts = accounts.map((a) => ({ raw: a, norm: normalizeSearch(a) }));

  if (source === "inter") {
    const interMatch = normAccounts.find((a) => a.norm.includes("inter"));
    if (interMatch) return interMatch.raw;
    const pjMatch = normAccounts.find((a) => a.norm.includes("banco pj"));
    if (pjMatch) return pjMatch.raw;
  }

  if (source === "stone" || source === "ton") {
    const stoneTonMatch = normAccounts.find((a) => a.norm.includes("stone") || a.norm.includes("ton"));
    if (stoneTonMatch) return stoneTonMatch.raw;
  }

  return accounts[0] ?? "Stone / Ton";
}

function detectPaymentMethod(text: string, paymentMethods: string[], source: DetectedSource): string {
  const norm = normalizeSearch(text);
  const findMethod = (needle: string): string | null => {
    const m = paymentMethods.find((p) => normalizeSearch(p).includes(needle));
    return m ?? null;
  };

  if (/\bpix\b/.test(norm)) {
    if (norm.includes("transferencia") || norm.includes("enviado") || norm.includes("pago")) {
      return findMethod("pix transfer") ?? findMethod("pix") ?? "PIX";
    }
    return findMethod("pix") ?? "PIX";
  }
  if (/\bcredito\b|\bparcelad|\bmastercard\b|\bvisa\b|\belo\b|\bhipercard\b|\bamex\b/.test(norm)) {
    if (/\bdebito\b/.test(norm)) {
      return findMethod("debito") ?? "Cartão Débito";
    }
    return findMethod("credito") ?? "Cartão Crédito";
  }
  if (/\bdebito\b|\bmaestro\b|\bvisa electron\b/.test(norm)) {
    return findMethod("debito") ?? "Cartão Débito";
  }
  if (/\bboleto\b|\bfatura\b|\bdarf\b|\bdas\b|\bgps\b|\btributo\b|\bconvenio\b/.test(norm)) {
    return findMethod("boleto") ?? "Boleto";
  }
  if (/\bted\b|\bdoc\b|\btransferencia\b|\btransf\b/.test(norm)) {
    return findMethod("pix transfer") ?? findMethod("pix") ?? "PIX Transferência";
  }
  if (/\bdinheiro\b|\bespecie\b|\bsaque\b|\bdeposito em especie\b/.test(norm)) {
    return findMethod("dinheiro") ?? "Dinheiro";
  }

  if (source === "stone" || source === "ton") {
    return findMethod("credito") ?? paymentMethods[0] ?? "Cartão Crédito";
  }
  return findMethod("pix") ?? paymentMethods[0] ?? "PIX";
}

type ClassificationResult = {
  entryKind: CashEntryKind;
  type: TxType;
  category: string;
  hasInvoice: InvoiceStatus;
  confidence: "alta" | "media" | "padrao";
  matchedRule?: string;
};

export function classifyStatementEntry(
  description: string,
  direction: "in" | "out",
  staff: Staff[],
): ClassificationResult {
  const norm = normalizeSearch(description);

  const build = (
    entryKind: CashEntryKind,
    confidence: "alta" | "media" | "padrao",
    matchedRule?: string,
    categoryOverride?: string,
  ): ClassificationResult => {
    const meta = entryKindMeta(entryKind);
    const res: ClassificationResult = {
      entryKind,
      type: meta.type,
      category: categoryOverride ?? meta.category,
      hasInvoice: meta.defaultInvoice,
      confidence,
    };
    if (matchedRule) res.matchedRule = matchedRule;
    return res;
  };

  // 1. Reserve / CDB / Porquinho / Baú
  if (
    /\b(cdb|rdb|porquinho|meu porquinho|bau|reserva|cofrinho|tesouro|aplicacao|aplicacao financeira|investimento)\b/.test(
      norm,
    )
  ) {
    if (direction === "out" || norm.includes("aplicacao") || norm.includes("guardar")) {
      return build("Reserva - Guardar no Baú/CDB", "alta", "Reserva / CDB");
    }
    return build("Neutro - Transferência Interna / Aporte", "media", "Resgate de reserva");
  }

  // 2. Internal transfers between Inter / Stone / Ton or same ownership
  if (
    /\b(mesma titularidade|transferencia interna|transf interna|aporte|estorno|devolucao pix|resgate)\b/.test(norm) ||
    (direction === "in" && /\b(liquidacao stone|repasse stone|repasse ton|recebimento stone|recebimento ton)\b/.test(norm))
  ) {
    return build("Neutro - Transferência Interna / Aporte", "media", "Transferência / Repasse entre contas");
  }

  // 3. Inflows default to Client / Machine revenue
  if (direction === "in") {
    if (/\b(produto|shampoo|mascara|kit|revenda|venda produto)\b/.test(norm)) {
      return build("Entrada - Cliente/Maquininha", "media", "Venda de produto", "Venda Produtos");
    }
    return build("Entrada - Cliente/Maquininha", "alta", "Receita / Recebimento");
  }

  // 4. Outflows: Taxes & card machine fees
  if (
    /\b(das|simples nacional|darf|iss|imposto|tributo|taxa|tarifa|mdr|antecipacao|aluguel maquininha|anuidade|iof|juros|multa|maquininha)\b/.test(
      norm,
    )
  ) {
    return build("Saída - Imposto/Taxa Maquininha", "alta", "Imposto / Taxa");
  }

  // 5. Outflows: Pró-labore / INSS
  if (/\b(pro-labore|pro labore|prolabore|inss|gps|fgts)\b/.test(norm)) {
    return build("Saída - Pró-labore / INSS Geisa", "alta", "Pró-labore / INSS");
  }

  // 6. Outflows: Profit distribution to Geisa PF
  if (/\b(distribuicao de lucro|lucro livre|retirada pf|geisa lorena|geisa)\b/.test(norm)) {
    return build("Retirada - Lucro Livre para Geisa PF", "media", "Retirada Geisa PF");
  }

  // 7. Outflows: Staff / Partner payouts (matches registered staff names!)
  for (const member of staff) {
    const staffNorm = normalizeSearch(member.name);
    const firstWord = staffNorm.split(/\s+/)[0] ?? "";
    if (firstWord.length >= 3 && (norm.includes(staffNorm) || new RegExp(`\\b${firstWord}\\b`).test(norm))) {
      return build("Saída - Repasse Parceira", "alta", `Parceira: ${member.name}`);
    }
  }
  if (/\b(comissao|repasse|parceira|parceiro|salario|adiantamento|vale)\b/.test(norm)) {
    return build("Saída - Repasse Parceira", "alta", "Comissão / Repasse");
  }

  // 8. Outflows: Products / Supplies / Stock
  if (
    /\b(wella|loreal|l'oreal|truss|brae|cadiveu|inoar|senscience|kerastase|cosmetico|cosmeticos|distribuidora|perfumaria|beleza|shampoo|condicionador|mascara|coloracao|tintura|oxidante|descolorante|insumo|estoque|produto|produtos|atacado|mercado livre|shopee|amazon)\b/.test(
      norm,
    )
  ) {
    return build("Saída - Compra de Produtos (NF-e)", "alta", "Produtos / Insumos");
  }

  // 9. Outflows: Fixed salon bills & operating expenses
  if (/\b(ifood|restaurante|lanchonete|padaria|mercado|supermercado|acai|cafe|alimentacao|almoco)\b/.test(norm)) {
    return build("Saída - Conta Fixa do Salão", "media", "Alimentação", "Alimentação");
  }
  if (/\b(uber|99app|99 pop|combustivel|posto|gasolina|estacionamento|pedagio|transporte)\b/.test(norm)) {
    return build("Saída - Conta Fixa do Salão", "media", "Transporte", "Transporte");
  }
  if (
    /\b(aluguel|condominio|energia|luz|enel|light|cemig|cpfl|copel|celesc|equatorial|agua|sabesp|cedae|sanepar|internet|vivo|claro|tim|oi|fibra|contador|contabilidade|contabil|trinks|avec|agenda|limpeza|seguro|iptu|telefone)\b/.test(
      norm,
    )
  ) {
    return build("Saída - Conta Fixa do Salão", "alta", "Conta fixa do salão");
  }

  // Fallback for unclassified outflows
  return build("Saída - Conta Fixa do Salão", "padrao", undefined, "Despesas Fixas");
}

function splitCsvLine(line: string, delimiter: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === undefined) continue;
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function detectDelimiter(lines: string[]): string {
  let semi = 0;
  let comma = 0;
  let tab = 0;
  for (const line of lines.slice(0, 25)) {
    semi += (line.match(/;/g) ?? []).length;
    comma += (line.match(/,/g) ?? []).length;
    tab += (line.match(/\t/g) ?? []).length;
  }
  if (tab >= semi && tab >= comma && tab > 0) return "\t";
  if (semi >= comma && semi > 0) return ";";
  return ",";
}

function detectSourceFromText(text: string, fileName?: string): DetectedSource {
  const sample = normalizeSearch(`${fileName ?? ""} ${text.slice(0, 2500)}`);
  if (sample.includes("banco inter") || sample.includes("extrato conta corrente") || sample.includes("077") || sample.includes("intermedium")) {
    return "inter";
  }
  if (sample.includes("stone") || sample.includes("stone pagamentos") || sample.includes("desconto de mdr") || sample.includes("197")) {
    return "stone";
  }
  if (sample.includes("ton ") || sample.includes("_ton") || sample.includes("ton_") || sample.includes("tapton") || sample.includes("super conta ton")) {
    return "ton";
  }
  if (/<ofx>|<stmttrn>/i.test(text)) {
    return "ofx";
  }
  return "generic";
}

function extractOfxTag(block: string, tag: string): string {
  const regex = new RegExp(`<${tag}>([^<\\r\\n]+)`, "i");
  const match = regex.exec(block);
  return match?.[1]?.trim() ?? "";
}

type RawStatementRow = {
  date: string;
  description: string;
  amount: number;
  direction: "in" | "out";
  feeAmount?: number;
  netAmount?: number;
  paymentHint?: string;
};

function parseOfxRows(text: string): { rows: RawStatementRow[]; bankHint: DetectedSource } {
  let bankHint: DetectedSource = "ofx";
  const bankId = extractOfxTag(text, "BANKID");
  const org = normalizeSearch(extractOfxTag(text, "ORG"));
  if (bankId === "077" || bankId === "77" || org.includes("inter")) bankHint = "inter";
  else if (bankId === "197" || org.includes("stone")) bankHint = "stone";
  else if (org.includes("ton")) bankHint = "ton";

  const rows: RawStatementRow[] = [];
  const blockRe = /<STMTTRN>([\s\S]*?)<\/STMTTRN>/gi;
  let match: RegExpExecArray | null;

  while ((match = blockRe.exec(text)) !== null) {
    const block = match[1] ?? "";
    const dtRaw = extractOfxTag(block, "DTPOSTED");
    const amtRaw = extractOfxTag(block, "TRNAMT");
    const trnType = extractOfxTag(block, "TRNTYPE");
    const name = extractOfxTag(block, "NAME");
    const memo = extractOfxTag(block, "MEMO");

    const date = parseStatementDate(dtRaw);
    const signed = parseSignedAmount(amtRaw);
    if (!date || signed === null || signed === 0) continue;

    const parts: string[] = [];
    if (name) parts.push(name);
    if (memo && normalizeSearch(memo) !== normalizeSearch(name)) parts.push(memo);
    const description = parts.join(" — ") || trnType || "Lançamento bancário";

    const row: RawStatementRow = {
      date,
      description,
      amount: Math.abs(signed),
      direction: signed > 0 ? "in" : "out",
    };
    if (trnType) row.paymentHint = `${trnType} ${description}`;
    rows.push(row);
  }

  return { rows, bankHint };
}

function findHeaderRowIndex(lines: string[], delimiter: string): number {
  const maxScan = Math.min(lines.length, 25);
  for (let i = 0; i < maxScan; i++) {
    const line = lines[i] ?? "";
    const cols = splitCsvLine(line, delimiter).map((c) => normalizeSearch(c));
    if (cols.length < 3) continue;

    const hasDate = cols.some((c) => c === "data" || c.startsWith("data ") || c.includes("lancamento") || c === "dt");
    const hasValue = cols.some(
      (c) =>
        c === "valor" ||
        c.includes("valor bruto") ||
        c.includes("valor liquido") ||
        c.includes("valor total") ||
        c === "bruto" ||
        c === "liquido" ||
        c === "credito" ||
        c === "debito" ||
        c === "quantia",
    );
    if (hasDate && hasValue) return i;
  }
  return -1;
}

function parseCsvRows(text: string): { rows: RawStatementRow[]; skippedCanceled: number; warnings: string[] } {
  const cleanText = text.replace(/^\uFEFF/, "");
  const lines = cleanText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    return { rows: [], skippedCanceled: 0, warnings: [] };
  }

  const delimiter = detectDelimiter(lines);
  const headerIdx = findHeaderRowIndex(lines, delimiter);
  if (headerIdx === -1) {
    return { rows: [], skippedCanceled: 0, warnings: [] };
  }

  const headers = splitCsvLine(lines[headerIdx] ?? "", delimiter).map((h) => normalizeSearch(h));

  const findCol = (predicates: ((h: string) => boolean)[]): number => {
    for (const pred of predicates) {
      const idx = headers.findIndex(pred);
      if (idx !== -1) return idx;
    }
    return -1;
  };

  const dateIdx = findCol([
    (h) => h === "data lancamento" || h === "data da venda" || h === "data transacao",
    (h) => h === "data" || h.startsWith("data "),
    (h) => h.includes("data"),
  ]);
  const historyIdx = findCol([
    (h) => h === "historico" || h === "tipo" || h === "tipo de transacao" || h === "modalidade",
    (h) => h.includes("meio de pagamento") || h.includes("forma de pagamento") || h === "produto" || h === "evento",
  ]);
  const descIdx = findCol([
    (h) => h === "descricao" || h === "detalhes" || h === "titulo",
    (h) => h.includes("contraparte") || h.includes("favorecido") || h.includes("estabelecimento") || h.includes("cliente") || h.includes("memo"),
  ]);
  const brandIdx = findCol([(h) => h === "bandeira" || h.includes("bandeira")]);
  const installmentsIdx = findCol([(h) => h.includes("parcela")]);
  const statusIdx = findCol([(h) => h === "status" || h === "situacao" || h.includes("status")]);

  const grossIdx = findCol([(h) => h.includes("valor bruto") || h === "bruto"]);
  const netIdx = findCol([(h) => h.includes("valor liquido") || h === "liquido" || h.includes("valor a receber")]);
  const feeIdx = findCol([
    (h) => h === "taxa" || h === "tarifa" || h.includes("desconto de mdr") || h.includes("taxa mdr") || h.includes("valor da taxa"),
    (h) => h.includes("taxa") || h.includes("desconto"),
  ]);
  const amountIdx = findCol([
    (h) => h === "valor" || h === "valor total" || h === "valor movimentado" || h === "quantia",
    (h) => h.includes("valor") && !h.includes("saldo") && !h.includes("taxa") && !h.includes("desconto"),
  ]);
  const creditIdx = findCol([(h) => h === "credito" || h === "entrada" || h === "entradas"]);
  const debitIdx = findCol([(h) => h === "debito" || h === "saida" || h === "saidas"]);

  const rows: RawStatementRow[] = [];
  let skippedCanceled = 0;
  const warnings: string[] = [];

  for (let i = headerIdx + 1; i < lines.length; i++) {
    const line = lines[i] ?? "";
    const cols = splitCsvLine(line, delimiter);
    if (cols.length < 2) continue;

    const dateVal = dateIdx >= 0 ? (cols[dateIdx] ?? "") : "";
    const date = parseStatementDate(dateVal);
    if (!date) continue;

    if (statusIdx >= 0) {
      const statusText = normalizeSearch(cols[statusIdx] ?? "");
      if (statusText && CANCELED_STATUS_RE.test(statusText)) {
        skippedCanceled++;
        continue;
      }
    }

    const hist = historyIdx >= 0 ? (cols[historyIdx] ?? "").trim() : "";
    const desc = descIdx >= 0 ? (cols[descIdx] ?? "").trim() : "";
    const brand = brandIdx >= 0 ? (cols[brandIdx] ?? "").trim() : "";
    const inst = installmentsIdx >= 0 ? (cols[installmentsIdx] ?? "").trim() : "";

    const descParts: string[] = [];
    if (hist) descParts.push(hist);
    if (desc && normalizeSearch(desc) !== normalizeSearch(hist)) descParts.push(desc);
    if (brand && !normalizeSearch(descParts.join(" ")).includes(normalizeSearch(brand))) {
      descParts.push(brand);
    }
    if (inst && /^\d+$/.test(inst) && Number(inst) > 1) {
      descParts.push(`${inst}x`);
    }
    const description = descParts.join(" — ") || "Lançamento do extrato";

    let signed: number | null = null;
    let feeAmount: number | undefined;
    let netAmount: number | undefined;

    if (grossIdx >= 0) {
      const grossParsed = parseSignedAmount(cols[grossIdx] ?? "");
      const netParsed = netIdx >= 0 ? parseSignedAmount(cols[netIdx] ?? "") : null;
      const feeParsed = feeIdx >= 0 ? parseSignedAmount(cols[feeIdx] ?? "") : null;

      if (grossParsed !== null && grossParsed !== 0) {
        signed = grossParsed;
        if (feeParsed !== null && Math.abs(feeParsed) > 0) {
          feeAmount = Math.abs(feeParsed);
        } else if (netParsed !== null && Math.abs(grossParsed) > Math.abs(netParsed)) {
          feeAmount = round2(Math.abs(grossParsed) - Math.abs(netParsed));
        }
        if (netParsed !== null) {
          netAmount = Math.abs(netParsed);
        } else if (feeAmount !== undefined) {
          netAmount = round2(Math.abs(grossParsed) - feeAmount);
        }
      }
    }

    if (signed === null && amountIdx >= 0) {
      signed = parseSignedAmount(cols[amountIdx] ?? "");
    }

    if (signed === null && (creditIdx >= 0 || debitIdx >= 0)) {
      const cr = creditIdx >= 0 ? parseSignedAmount(cols[creditIdx] ?? "") : null;
      const db = debitIdx >= 0 ? parseSignedAmount(cols[debitIdx] ?? "") : null;
      if (cr !== null && Math.abs(cr) > 0) signed = Math.abs(cr);
      else if (db !== null && Math.abs(db) > 0) signed = -Math.abs(db);
    }

    if (signed === null || signed === 0) continue;

    // Infer direction if unsigned and history text indicates debit/payment
    let direction: "in" | "out" = signed >= 0 ? "in" : "out";
    const normHist = normalizeSearch(`${hist} ${desc}`);
    if (
      signed > 0 &&
      creditIdx === -1 &&
      debitIdx === -1 &&
      grossIdx === -1 &&
      /\b(pix enviado|pagamento efetuado|debito|compra no debito|tarifa|saque|ted enviado|boleto pago)\b/.test(normHist)
    ) {
      direction = "out";
    }

    const row: RawStatementRow = {
      date,
      description,
      amount: Math.abs(signed),
      direction,
      paymentHint: `${hist} ${brand} ${desc}`,
    };
    if (feeAmount !== undefined && feeAmount > 0) row.feeAmount = feeAmount;
    if (netAmount !== undefined && netAmount > 0) row.netAmount = netAmount;
    rows.push(row);
  }

  if (rows.length === 0) {
    warnings.push("Cabeçalho CSV identificado, mas nenhuma linha com data e valor válidos foi encontrada.");
  }

  return { rows, skippedCanceled, warnings };
}

/** Fallback parser for pasted plain text copied directly from Inter, Ton, or Stone apps/web. */
function parsePlainStatementText(text: string): RawStatementRow[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const rows: RawStatementRow[] = [];
  let currentDate = todayLocal();

  for (const line of lines) {
    const dateMatch = parseStatementDate(line);
    const amountMatch = /([+-]?\s*R\$\s*[\d.]+,\d{2}|[+-]\s*[\d.]+,\d{2}|-?\d{1,3}(?:\.\d{3})*,\d{2})(?:\s*[CD])?\s*$/i.exec(line);

    if (dateMatch && !amountMatch) {
      // Standalone date header line like "03/11/2026"
      if (line.replace(/\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|\d{4}-\d{2}-\d{2}/, "").trim().length <= 12) {
        currentDate = dateMatch;
        continue;
      }
    }

    if (!amountMatch?.[1]) continue;

    const signed = parseSignedAmount(amountMatch[1]);
    if (signed === null || signed === 0) continue;

    const date = dateMatch ?? currentDate;
    let desc = line
      .slice(0, amountMatch.index)
      .replace(/\b\d{1,2}[/-]\d{1,2}[/-]\d{2,4}\b/g, "")
      .replace(/\b\d{4}-\d{2}-\d{2}\b/g, "")
      .replace(/^[\s\-–—|:;]+|[\s\-–—|:;]+$/g, "")
      .trim();

    if (!desc) desc = "Lançamento do extrato";

    let direction: "in" | "out" = signed >= 0 ? "in" : "out";
    const normDesc = normalizeSearch(desc);
    if (
      signed > 0 &&
      !amountMatch[1].trim().startsWith("+") &&
      /\b(pix enviado|pagamento|boleto|debito|compra|tarifa|taxa|saque|transferencia enviada)\b/.test(normDesc)
    ) {
      direction = "out";
    }

    rows.push({
      date,
      description: desc,
      amount: Math.abs(signed),
      direction,
      paymentHint: desc,
    });
  }

  return rows;
}

function findDuplicateTransaction(row: RawStatementRow, existing: Tx[]): Tx | undefined {
  return existing.find((tx) => {
    if (tx.date !== row.date) return false;
    const sameDirection = (row.direction === "in" && tx.type === "Entrada") || (row.direction === "out" && tx.type !== "Entrada");
    if (!sameDirection) return false;
    if (Math.abs(tx.amount - row.amount) < 0.01) return true;
    if (row.netAmount !== undefined && Math.abs(tx.amount - row.netAmount) < 0.01) return true;
    return false;
  });
}

export function parseStatement(text: string, options: StatementParseOptions): StatementParseResult {
  const trimmed = text.trim();
  const baseSource: DetectedSource =
    options.source && options.source !== "auto"
      ? options.source
      : detectSourceFromText(trimmed, options.fileName);

  const fallbackAccount = pickBestAccount(baseSource, options.accounts, options.defaultAccount);

  if (!trimmed) {
    return {
      detectedSource: baseSource,
      detectedFormat: "text",
      suggestedAccount: fallbackAccount,
      items: [],
      skippedCanceled: 0,
      warnings: [],
    };
  }

  let detectedFormat: DetectedFormat = "text";
  let detectedSource: DetectedSource = baseSource;
  let rawRows: RawStatementRow[] = [];
  let skippedCanceled = 0;
  const warnings: string[] = [];

  // 1. Try OFX
  if (/<OFX>|<STMTTRN>/i.test(trimmed)) {
    detectedFormat = "ofx";
    const ofx = parseOfxRows(trimmed);
    rawRows = ofx.rows;
    if (!options.source || options.source === "auto") {
      detectedSource = ofx.bankHint;
    }
  } else {
    // 2. Try CSV
    const csv = parseCsvRows(trimmed);
    if (csv.rows.length > 0) {
      detectedFormat = "csv";
      rawRows = csv.rows;
      skippedCanceled = csv.skippedCanceled;
      warnings.push(...csv.warnings);
    } else {
      // 3. Fallback to plain statement text
      detectedFormat = "text";
      rawRows = parsePlainStatementText(trimmed);
      if (rawRows.length === 0 && csv.warnings.length > 0) {
        warnings.push(...csv.warnings);
      }
    }
  }

  const suggestedAccount = pickBestAccount(detectedSource, options.accounts, options.defaultAccount);

  const items: StatementItem[] = rawRows.map((row, idx) => {
    const classification = classifyStatementEntry(row.description, row.direction, options.staff);
    const payment = detectPaymentMethod(
      row.paymentHint ?? row.description,
      options.paymentMethods,
      detectedSource,
    );
    const dup = findDuplicateTransaction(row, options.existingTransactions);

    const item: StatementItem = {
      id: `ST-${idx + 1}-${row.date}`,
      date: row.date,
      description: row.description,
      rawDescription: row.description,
      amount: row.amount,
      direction: row.direction,
      type: classification.type,
      entryKind: classification.entryKind,
      category: classification.category,
      payment,
      account: suggestedAccount,
      hasInvoice: classification.hasInvoice,
      selected: !dup,
      isDuplicate: Boolean(dup),
      confidence: classification.confidence,
    };
    if (row.feeAmount !== undefined) item.feeAmount = row.feeAmount;
    if (row.netAmount !== undefined) item.netAmount = row.netAmount;
    if (dup) item.duplicateOf = dup.description;
    if (classification.matchedRule) item.matchedRule = classification.matchedRule;
    return item;
  });

  return {
    detectedSource,
    detectedFormat,
    suggestedAccount,
    items,
    skippedCanceled,
    warnings,
  };
}

export function summarizeStatement(items: StatementItem[], splitFees: boolean): StatementSummary {
  const selected = items.filter((i) => i.selected);
  const duplicateCount = items.filter((i) => i.isDuplicate).length;

  let totalIn = 0;
  let totalOut = 0;
  let totalReserve = 0;
  let totalNeutral = 0;
  let totalFees = 0;

  let minDate = "";
  let maxDate = "";

  const kindMap = new Map<CashEntryKind, { count: number; total: number; type: TxType }>();
  const catMap = new Map<string, { count: number; total: number; type: TxType }>();
  const payMap = new Map<string, { count: number; total: number }>();

  const addKind = (kind: CashEntryKind, amount: number, type: TxType) => {
    const cur = kindMap.get(kind);
    if (cur) {
      cur.count += 1;
      cur.total = round2(cur.total + amount);
    } else {
      kindMap.set(kind, { count: 1, total: round2(amount), type });
    }
  };

  const addCat = (category: string, amount: number, type: TxType) => {
    const cur = catMap.get(category);
    if (cur) {
      cur.count += 1;
      cur.total = round2(cur.total + amount);
    } else {
      catMap.set(category, { count: 1, total: round2(amount), type });
    }
  };

  for (const item of selected) {
    if (!minDate || item.date < minDate) minDate = item.date;
    if (!maxDate || item.date > maxDate) maxDate = item.date;

    const effectiveAmount =
      !splitFees && item.netAmount !== undefined && item.type === "Entrada"
        ? item.netAmount
        : item.amount;

    if (item.type === "Entrada") totalIn = round2(totalIn + effectiveAmount);
    else if (item.type === "Saída") totalOut = round2(totalOut + effectiveAmount);
    else if (item.type === "Reserva") totalReserve = round2(totalReserve + effectiveAmount);
    else totalNeutral = round2(totalNeutral + effectiveAmount);

    addKind(item.entryKind, effectiveAmount, item.type);
    addCat(item.category, effectiveAmount, item.type);

    const p = payMap.get(item.payment);
    if (p) {
      p.count += 1;
      p.total = round2(p.total + effectiveAmount);
    } else {
      payMap.set(item.payment, { count: 1, total: round2(effectiveAmount) });
    }

    if (item.feeAmount && item.feeAmount > 0) {
      totalFees = round2(totalFees + item.feeAmount);
      if (splitFees && item.type === "Entrada") {
        totalOut = round2(totalOut + item.feeAmount);
        addKind("Saída - Imposto/Taxa Maquininha", item.feeAmount, "Saída");
        addCat("Impostos/Taxas", item.feeAmount, "Saída");
      }
    }
  }

  const byEntryKind: StatementGroupTotal[] = Array.from(kindMap.entries())
    .map(([key, v]) => ({ key, label: key, count: v.count, total: v.total, type: v.type }))
    .sort((a, b) => b.total - a.total);

  const byCategory = Array.from(catMap.entries())
    .map(([category, v]) => ({ category, count: v.count, total: v.total, type: v.type }))
    .sort((a, b) => b.total - a.total);

  const byPayment = Array.from(payMap.entries())
    .map(([payment, v]) => ({ payment, count: v.count, total: v.total }))
    .sort((a, b) => b.total - a.total);

  return {
    totalItems: items.length,
    selectedCount: selected.length,
    duplicateCount,
    totalIn,
    totalOut,
    totalReserve,
    totalNeutral,
    totalFees,
    netBalance: round2(totalIn - totalOut),
    dateRange: minDate && maxDate ? { min: minDate, max: maxDate } : null,
    byEntryKind,
    byCategory,
    byPayment,
  };
}

export function statementItemsToTransactions(
  items: StatementItem[],
  options: { splitFees: boolean; status?: string },
): Omit<Tx, "id">[] {
  const status = options.status ?? "Concluído";
  const result: Omit<Tx, "id">[] = [];

  for (const item of items) {
    if (!item.selected) continue;

    const effectiveAmount =
      !options.splitFees && item.netAmount !== undefined && item.type === "Entrada"
        ? item.netAmount
        : item.amount;

    result.push({
      date: item.date,
      type: item.type,
      category: item.category,
      description: item.description,
      amount: effectiveAmount,
      payment: item.payment,
      status,
      account: item.account,
      entryKind: item.entryKind,
      hasInvoice: item.hasInvoice,
    });

    if (options.splitFees && item.type === "Entrada" && item.feeAmount && item.feeAmount > 0) {
      result.push({
        date: item.date,
        type: "Saída",
        category: "Impostos/Taxas",
        description: `Taxa maquininha — ${item.description}`,
        amount: item.feeAmount,
        payment: item.payment,
        status,
        account: item.account,
        entryKind: "Saída - Imposto/Taxa Maquininha",
        hasInvoice: "Não se aplica",
      });
    }
  }

  return result;
}

export function formatStatementSummaryText(summary: StatementSummary, sourceLabel: string): string {
  const lines: string[] = [];
  const period = summary.dateRange
    ? `${fdate(summary.dateRange.min)} a ${fdate(summary.dateRange.max)}`
    : "Período não identificado";

  lines.push(`Resumo do Extrato — ${sourceLabel} (${period})`);
  lines.push(`Lançamentos selecionados: ${summary.selectedCount}`);
  lines.push(`Entradas: ${brl(summary.totalIn)}`);
  lines.push(`Saídas operacionais: ${brl(summary.totalOut)}`);
  lines.push(`Saldo líquido (Entradas - Saídas): ${brl(summary.netBalance)}`);
  if (summary.totalFees > 0) lines.push(`Taxas de maquininha identificadas: ${brl(summary.totalFees)}`);
  if (summary.totalReserve > 0) lines.push(`Reservas / Lucros: ${brl(summary.totalReserve)}`);
  if (summary.totalNeutral > 0) lines.push(`Transferências internas (Neutro): ${brl(summary.totalNeutral)}`);

  if (summary.byEntryKind.length > 0) {
    lines.push("");
    lines.push("Organização por Grupo do Orçamento:");
    for (const g of summary.byEntryKind) {
      lines.push(`- ${g.label}: ${brl(g.total)} (${g.count}x)`);
    }
  }

  return lines.join("\n");
}
