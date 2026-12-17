import { useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckSquare,
  ClipboardCopy,
  FileSpreadsheet,
  FileUp,
  Search,
  Sparkles,
  Square,
  Upload,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { TX_CATEGORIES } from "@/components/studio/dialogs";
import {
  CASH_ENTRY_KINDS,
  brl,
  entryKindMeta,
  fdate,
  normalizeSearch,
  type CashEntryKind,
  type InvoiceStatus,
  type Staff,
  type Tx,
  type TxType,
} from "@/lib/store";
import {
  STATEMENT_SOURCE_LABELS,
  formatStatementSummaryText,
  parseStatement,
  statementItemsToTransactions,
  summarizeStatement,
  type DetectedFormat,
  type DetectedSource,
  type StatementItem,
  type StatementSource,
} from "@/lib/statement-parser";

const fieldClass = "w-full rounded-md border bg-background px-2.5 py-1.5 text-sm";
const compactSelect = "w-full rounded border bg-background px-2 py-1 text-xs";
const labelClass = "block text-xs font-medium text-muted-foreground mb-1";
const primaryBtn =
  "inline-flex items-center justify-center gap-1.5 rounded-md bg-primary text-primary-foreground px-4 py-2 text-sm font-medium hover:opacity-90 cursor-pointer disabled:opacity-50";
const secondaryBtn =
  "inline-flex items-center justify-center gap-1.5 rounded-md border bg-background px-3 py-1.5 text-xs font-medium hover:bg-muted cursor-pointer";

type RowFilter = "Todos" | "Entradas" | "Saídas" | "Duplicados" | "Selecionados";

type StatementItemPatch = {
  selected?: boolean;
  description?: string;
  entryKind?: CashEntryKind;
  type?: TxType;
  category?: string;
  payment?: string;
  account?: string;
  hasInvoice?: InvoiceStatus;
};

async function readStatementFile(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  const utf8 = new TextDecoder("utf-8").decode(buffer);
  if (utf8.includes("\uFFFD")) {
    return new TextDecoder("iso-8859-1").decode(buffer);
  }
  return utf8;
}

export function StatementImportDialog({
  open,
  onOpenChange,
  accounts,
  paymentMethods,
  staff,
  existingTransactions,
  onImport,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  accounts: string[];
  paymentMethods: string[];
  staff: Staff[];
  existingTransactions: Tx[];
  onImport: (transactions: Omit<Tx, "id">[]) => void;
}) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [source, setSource] = useState<StatementSource>("auto");
  const [fileName, setFileName] = useState<string>("");
  const [rawText, setRawText] = useState("");
  const [showPasteBox, setShowPasteBox] = useState(false);
  const [items, setItems] = useState<StatementItem[]>([]);
  const [detectedSource, setDetectedSource] = useState<DetectedSource>("generic");
  const [detectedFormat, setDetectedFormat] = useState<DetectedFormat>("csv");
  const [skippedCanceled, setSkippedCanceled] = useState(0);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [accountOverride, setAccountOverride] = useState<string>("");
  const [splitFees, setSplitFees] = useState(true);
  const [rowFilter, setRowFilter] = useState<RowFilter>("Todos");
  const [search, setSearch] = useState("");
  const [showBreakdown, setShowBreakdown] = useState(true);

  const runParse = (
    text: string,
    nextSource: StatementSource,
    nextFileName: string,
    nextAccountOverride: string,
  ) => {
    const parseOpts = {
      source: nextSource,
      accounts,
      paymentMethods,
      staff,
      existingTransactions,
      ...(nextFileName ? { fileName: nextFileName } : {}),
      ...(nextAccountOverride ? { defaultAccount: nextAccountOverride } : {}),
    };
    const result = parseStatement(text, parseOpts);
    setItems(result.items);
    setDetectedSource(result.detectedSource);
    setDetectedFormat(result.detectedFormat);
    setSkippedCanceled(result.skippedCanceled);
    setWarnings(result.warnings);
    if (!nextAccountOverride) {
      setAccountOverride(result.suggestedAccount);
    }
  };

  const handleFileSelected = async (file: File | undefined) => {
    if (!file) return;
    try {
      const content = await readStatementFile(file);
      setFileName(file.name);
      setRawText(content);
      setShowPasteBox(false);
      setAccountOverride("");
      runParse(content, source, file.name, "");
      toast.success(`Arquivo "${file.name}" carregado.`);
    } catch {
      toast.error("Não foi possível ler o arquivo selecionado.");
    }
  };

  const handleSourceChange = (next: StatementSource) => {
    setSource(next);
    if (rawText.trim()) {
      setAccountOverride("");
      runParse(rawText, next, fileName, "");
    }
  };

  const handlePasteChange = (nextText: string) => {
    setRawText(nextText);
    if (nextText.trim()) {
      runParse(nextText, source, fileName, accountOverride);
    } else {
      setItems([]);
      setWarnings([]);
      setSkippedCanceled(0);
    }
  };

  const handleAccountChangeAll = (nextAccount: string) => {
    setAccountOverride(nextAccount);
    setItems((prev) => prev.map((item) => ({ ...item, account: nextAccount })));
  };

  const updateItem = (id: string, patch: StatementItemPatch) => {
    setItems((prev) => prev.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  };

  const updateItemEntryKind = (id: string, kind: CashEntryKind) => {
    const meta = entryKindMeta(kind);
    updateItem(id, {
      entryKind: kind,
      type: meta.type,
      category: meta.category,
      hasInvoice: meta.defaultInvoice,
    });
  };

  const summary = useMemo(() => summarizeStatement(items, splitFees), [items, splitFees]);

  const visibleItems = useMemo(() => {
    const q = normalizeSearch(search);
    return items.filter((item) => {
      if (rowFilter === "Entradas" && item.type !== "Entrada") return false;
      if (rowFilter === "Saídas" && item.type === "Entrada") return false;
      if (rowFilter === "Duplicados" && !item.isDuplicate) return false;
      if (rowFilter === "Selecionados" && !item.selected) return false;
      if (q) {
        const hay = normalizeSearch(`${item.description} ${item.category} ${item.entryKind} ${item.payment}`);
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, rowFilter, search]);

  const txToCreateCount = useMemo(() => {
    return statementItemsToTransactions(items, { splitFees }).length;
  }, [items, splitFees]);

  const handleReset = () => {
    setRawText("");
    setFileName("");
    setItems([]);
    setWarnings([]);
    setSkippedCanceled(0);
    setSearch("");
    setRowFilter("Todos");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleCopySummary = async () => {
    const text = formatStatementSummaryText(summary, STATEMENT_SOURCE_LABELS[detectedSource]);
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Resumo dos cálculos copiado.");
    } catch {
      toast.error("Não foi possível copiar para a área de transferência.");
    }
  };

  const handleConfirmImport = () => {
    const txs = statementItemsToTransactions(items, { splitFees, status: "Concluído" });
    if (txs.length === 0) {
      toast.error("Selecione pelo menos um lançamento para importar.");
      return;
    }
    onImport(txs);
    handleReset();
    onOpenChange(false);
  };

  const sourceOptions: StatementSource[] = ["auto", "inter", "stone", "ton", "ofx"];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-5xl max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileSpreadsheet className="h-5 w-5 text-primary" />
            Ler e Organizar Extrato (Inter, Ton e Stone)
          </DialogTitle>
          <DialogDescription>
            Envie o extrato em <strong>CSV</strong> ou <strong>OFX</strong> (ou cole o texto do extrato). O sistema
            classifica automaticamente nos grupos do orçamento ME, identifica duplicidades e organiza os totais para
            seus cálculos.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Source selector + Upload */}
          <div className="grid gap-3 md:grid-cols-12 items-end">
            <div className="md:col-span-7">
              <span className={labelClass}>Origem do extrato</span>
              <div className="flex flex-wrap gap-1.5">
                {sourceOptions.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => handleSourceChange(opt)}
                    className={`rounded-full px-3 py-1 text-xs border cursor-pointer transition-colors ${
                      source === opt
                        ? "bg-primary text-primary-foreground border-primary font-medium"
                        : "bg-background hover:bg-muted"
                    }`}
                  >
                    {STATEMENT_SOURCE_LABELS[opt]}
                  </button>
                ))}
              </div>
            </div>

            <div className="md:col-span-5">
              <label className={labelClass} htmlFor="stmt-account">
                Conta de destino no Caixa Diário
              </label>
              <select
                id="stmt-account"
                className={fieldClass}
                value={accountOverride || accounts[0] || "Stone / Ton"}
                onChange={(e) => handleAccountChangeAll(e.target.value)}
              >
                {accounts.map((acc) => (
                  <option key={acc} value={acc}>
                    {acc}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* File drop / picker bar */}
          <div className="rounded-lg border border-dashed bg-muted/30 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="space-y-0.5">
              <div className="text-sm font-medium flex items-center gap-2">
                <FileUp className="h-4 w-4 text-primary" />
                {fileName ? (
                  <span>
                    Arquivo: <strong>{fileName}</strong>{" "}
                    <span className="text-xs font-normal text-muted-foreground">
                      ({STATEMENT_SOURCE_LABELS[detectedSource]} • {detectedFormat.toUpperCase()})
                    </span>
                  </span>
                ) : (
                  <span>Selecione um arquivo CSV, OFX ou TXT do Inter, Ton ou Stone</span>
                )}
              </div>
              <p className="text-xs text-muted-foreground">
                No Inter: Extrato → Exportar CSV ou OFX. Na Stone / Ton: Relatório de Vendas ou Extrato → Exportar CSV.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,.ofx,.qfx,.txt"
                className="hidden"
                onChange={(e) => void handleFileSelected(e.target.files?.[0])}
              />
              <button
                type="button"
                className={primaryBtn}
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload className="h-4 w-4" />
                {fileName ? "Trocar arquivo" : "Escolher arquivo"}
              </button>
              <button
                type="button"
                className={secondaryBtn}
                onClick={() => setShowPasteBox((v) => !v)}
              >
                {showPasteBox ? "Ocultar texto" : "Colar texto"}
              </button>
              {rawText && (
                <button
                  type="button"
                  className={secondaryBtn}
                  onClick={handleReset}
                  title="Limpar extrato carregado"
                >
                  <X className="h-3.5 w-3.5" />
                  Limpar
                </button>
              )}
            </div>
          </div>

          {showPasteBox && (
            <div>
              <label className={labelClass} htmlFor="stmt-paste">
                Cole aqui o conteúdo do CSV, OFX ou linhas copiadas do extrato
              </label>
              <textarea
                id="stmt-paste"
                rows={5}
                className={`${fieldClass} font-mono text-xs`}
                placeholder={`Exemplo Inter CSV:\nData Lançamento;Histórico;Descrição;Valor;Saldo\n03/11/2026;Pix recebido;Maria Silva;150,00;1.500,00\n04/11/2026;Pagamento;Enel Energia;-280,50;1.219,50\n\nOu texto copiado:\n03/11/2026 Pix recebido Maria +R$ 150,00`}
                value={rawText}
                onChange={(e) => handlePasteChange(e.target.value)}
              />
            </div>
          )}

          {warnings.length > 0 && (
            <div className="rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-300 flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <div>{warnings.join(" ")}</div>
            </div>
          )}

          {skippedCanceled > 0 && (
            <div className="rounded-md border bg-muted/40 px-3 py-1.5 text-xs text-muted-foreground">
              {skippedCanceled} transação(ões) cancelada(s)/negada(s) no relatório foram ignoradas automaticamente.
            </div>
          )}

          {/* Analytical Summary & Calculations Helper */}
          {items.length > 0 && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <Sparkles className="h-4 w-4 text-primary" />
                  Resumo Organizado para Cálculos
                  {summary.dateRange && (
                    <span className="text-xs font-normal text-muted-foreground">
                      ({fdate(summary.dateRange.min)} a {fdate(summary.dateRange.max)})
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {summary.totalFees > 0 && (
                    <label className="inline-flex items-center gap-1.5 text-xs cursor-pointer select-none rounded-md border bg-background px-2.5 py-1">
                      <input
                        type="checkbox"
                        checked={splitFees}
                        onChange={(e) => setSplitFees(e.target.checked)}
                      />
                      Separar taxas da maquininha ({brl(summary.totalFees)})
                    </label>
                  )}
                  <button
                    type="button"
                    className={secondaryBtn}
                    onClick={() => setShowBreakdown((v) => !v)}
                  >
                    {showBreakdown ? "Ocultar grupos" : "Ver grupos"}
                  </button>
                  <button type="button" className={secondaryBtn} onClick={() => void handleCopySummary()}>
                    <ClipboardCopy className="h-3.5 w-3.5" />
                    Copiar resumo
                  </button>
                </div>
              </div>

              <div className="grid gap-2.5 grid-cols-2 lg:grid-cols-4">
                <div className="rounded-lg border bg-card p-3">
                  <div className="text-xs text-muted-foreground">Entradas selecionadas</div>
                  <div className="text-lg font-semibold text-success">{brl(summary.totalIn)}</div>
                </div>
                <div className="rounded-lg border bg-card p-3">
                  <div className="text-xs text-muted-foreground">Saídas operacionais</div>
                  <div className="text-lg font-semibold text-destructive">{brl(summary.totalOut)}</div>
                </div>
                <div className="rounded-lg border bg-card p-3">
                  <div className="text-xs text-muted-foreground">Saldo líquido do extrato</div>
                  <div
                    className={`text-lg font-semibold ${
                      summary.netBalance >= 0 ? "text-success" : "text-destructive"
                    }`}
                  >
                    {brl(summary.netBalance)}
                  </div>
                </div>
                <div className="rounded-lg border bg-card p-3">
                  <div className="text-xs text-muted-foreground">
                    {summary.totalFees > 0 ? "Taxas Maquininha" : "Reservas / Transferências"}
                  </div>
                  <div className="text-lg font-semibold">
                    {summary.totalFees > 0
                      ? brl(summary.totalFees)
                      : brl(summary.totalReserve + summary.totalNeutral)}
                  </div>
                  {summary.duplicateCount > 0 && (
                    <div className="text-[11px] text-amber-600 dark:text-amber-400">
                      {summary.duplicateCount} possível(is) duplicidade(s)
                    </div>
                  )}
                </div>
              </div>

              {showBreakdown && summary.byEntryKind.length > 0 && (
                <div className="rounded-lg border bg-card p-3">
                  <div className="text-xs font-medium text-muted-foreground mb-2">
                    Totais agrupados por Grupo do Orçamento ME (apenas itens selecionados)
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {summary.byEntryKind.map((g) => {
                      const pct = summary.totalIn > 0 ? (g.total / summary.totalIn) * 100 : 0;
                      return (
                        <div
                          key={g.key}
                          className="rounded-md border bg-background px-2.5 py-2 flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="font-medium truncate" title={g.label}>
                              {g.label}
                            </div>
                            <div className="text-muted-foreground">
                              {g.count} lançamento(s)
                              {summary.totalIn > 0 && g.type !== "Entrada" ? ` • ${pct.toFixed(1)}% da receita` : ""}
                            </div>
                          </div>
                          <div
                            className={`font-semibold whitespace-nowrap ${
                              g.type === "Entrada"
                                ? "text-success"
                                : g.type === "Saída"
                                  ? "text-destructive"
                                  : "text-foreground"
                            }`}
                          >
                            {brl(g.total)}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Filter & Bulk Controls */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(["Todos", "Entradas", "Saídas", "Duplicados", "Selecionados"] as RowFilter[]).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setRowFilter(f)}
                      className={`rounded-full px-2.5 py-1 text-xs border cursor-pointer ${
                        rowFilter === f ? "bg-secondary font-medium" : "bg-background hover:bg-muted"
                      }`}
                    >
                      {f}
                      {f === "Duplicados" && summary.duplicateCount > 0 ? ` (${summary.duplicateCount})` : ""}
                      {f === "Selecionados" ? ` (${summary.selectedCount})` : ""}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="Filtrar descrição..."
                      className="rounded-md border bg-background pl-8 pr-2.5 py-1 text-xs w-44"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                    />
                  </div>
                  <button
                    type="button"
                    className={secondaryBtn}
                    onClick={() =>
                      setItems((prev) => prev.map((i) => ({ ...i, selected: !i.isDuplicate })))
                    }
                  >
                    <CheckSquare className="h-3.5 w-3.5" />
                    Selecionar novos
                  </button>
                  <button
                    type="button"
                    className={secondaryBtn}
                    onClick={() => setItems((prev) => prev.map((i) => ({ ...i, selected: false })))}
                  >
                    <Square className="h-3.5 w-3.5" />
                    Desmarcar
                  </button>
                </div>
              </div>

              {/* Interactive Review Table */}
              <div className="rounded-lg border bg-card max-h-80 overflow-auto">
                <table className="w-full text-xs">
                  <thead className="bg-muted text-muted-foreground sticky top-0 z-10">
                    <tr>
                      <th className="px-2 py-2 text-center w-8">Ok</th>
                      <th className="px-2 py-2 text-left">Data</th>
                      <th className="px-2 py-2 text-left min-w-[180px]">Descrição</th>
                      <th className="px-2 py-2 text-left min-w-[200px]">Tipo no Orçamento ME</th>
                      <th className="px-2 py-2 text-left min-w-[130px]">Categoria</th>
                      <th className="px-2 py-2 text-left min-w-[110px]">Pagamento</th>
                      <th className="px-2 py-2 text-right whitespace-nowrap">Valor</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleItems.map((item) => {
                      const categoryOptions = TX_CATEGORIES.includes(item.category)
                        ? TX_CATEGORIES
                        : [item.category, ...TX_CATEGORIES];
                      const paymentOptions = paymentMethods.includes(item.payment)
                        ? paymentMethods
                        : [item.payment, ...paymentMethods];

                      return (
                        <tr
                          key={item.id}
                          className={`border-t ${!item.selected ? "opacity-50" : ""} ${
                            item.isDuplicate ? "bg-amber-500/5" : ""
                          }`}
                        >
                          <td className="px-2 py-1.5 text-center">
                            <input
                              type="checkbox"
                              aria-label={`Selecionar ${item.description}`}
                              checked={item.selected}
                              onChange={(e) => updateItem(item.id, { selected: e.target.checked })}
                            />
                          </td>
                          <td className="px-2 py-1.5 whitespace-nowrap">{fdate(item.date)}</td>
                          <td className="px-2 py-1.5">
                            <input
                              type="text"
                              className="w-full rounded border border-transparent hover:border-border focus:border-border bg-transparent px-1 py-0.5 text-xs font-medium"
                              value={item.description}
                              onChange={(e) => updateItem(item.id, { description: e.target.value })}
                            />
                            <div className="flex flex-wrap items-center gap-1 px-1 mt-0.5">
                              {item.isDuplicate && (
                                <span
                                  className="inline-flex items-center gap-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 px-1.5 py-0.2 text-[10px] font-medium"
                                  title={item.duplicateOf ? `Já existe: ${item.duplicateOf}` : "Já lançado"}
                                >
                                  Já lançado
                                </span>
                              )}
                              {item.matchedRule && (
                                <span className="rounded bg-muted text-muted-foreground px-1.5 py-0.2 text-[10px]">
                                  {item.matchedRule}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-2 py-1.5">
                            <select
                              className={compactSelect}
                              value={item.entryKind}
                              onChange={(e) =>
                                updateItemEntryKind(item.id, e.target.value as CashEntryKind)
                              }
                            >
                              {CASH_ENTRY_KINDS.map((k) => (
                                <option key={k} value={k}>
                                  {k}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="px-2 py-1.5">
                            <select
                              className={compactSelect}
                              value={item.category}
                              onChange={(e) => updateItem(item.id, { category: e.target.value })}
                            >
                              {categoryOptions.map((c) => (
                                <option key={c} value={c}>
                                  {c}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="px-2 py-1.5">
                            <select
                              className={compactSelect}
                              value={item.payment}
                              onChange={(e) => updateItem(item.id, { payment: e.target.value })}
                            >
                              {paymentOptions.map((p) => (
                                <option key={p} value={p}>
                                  {p}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="px-2 py-1.5 text-right whitespace-nowrap">
                            <div
                              className={`font-semibold ${
                                item.type === "Entrada"
                                  ? "text-success"
                                  : item.type === "Saída"
                                    ? "text-destructive"
                                    : "text-foreground"
                              }`}
                            >
                              {item.type === "Entrada" ? "+" : item.type === "Saída" ? "-" : ""}{" "}
                              {brl(
                                !splitFees && item.netAmount !== undefined && item.type === "Entrada"
                                  ? item.netAmount
                                  : item.amount,
                              )}
                            </div>
                            {item.feeAmount !== undefined && item.feeAmount > 0 && (
                              <div className="text-[10px] text-muted-foreground">
                                Taxa: {brl(item.feeAmount)}
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                    {visibleItems.length === 0 && (
                      <tr>
                        <td colSpan={7} className="px-4 py-6 text-center text-muted-foreground">
                          Nenhum lançamento corresponde ao filtro atual.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        <DialogFooter className="gap-2">
          <button
            type="button"
            className="rounded-md border bg-background px-4 py-2 text-sm font-medium hover:bg-muted cursor-pointer"
            onClick={() => onOpenChange(false)}
          >
            Fechar
          </button>
          <button
            type="button"
            disabled={txToCreateCount === 0}
            className={primaryBtn}
            onClick={handleConfirmImport}
          >
            <Upload className="h-4 w-4" />
            Importar {txToCreateCount > 0 ? `${txToCreateCount} lançamento(s) no Caixa` : ""}
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
