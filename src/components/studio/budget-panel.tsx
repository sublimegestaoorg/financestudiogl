import { useEffect, useState, type FormEvent } from "react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Pencil, PiggyBank, ShieldCheck, TrendingUp, Wallet } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  STUDIO_CNPJ,
  brl,
  budgetSummary,
  getBudgetTargets,
  pct,
  type BudgetTargets,
  type Data,
} from "@/lib/store";

const fieldClass = "w-full rounded-md border bg-background px-3 py-2 text-sm";
const labelClass = "block text-xs font-medium text-muted-foreground mb-1";
const primaryBtn =
  "inline-flex items-center justify-center gap-1.5 rounded-md bg-primary text-primary-foreground px-4 py-2 text-sm font-medium hover:opacity-90 cursor-pointer";
const secondaryBtn =
  "inline-flex items-center justify-center gap-1.5 rounded-md border bg-card px-3 py-1.5 text-sm font-medium hover:bg-muted cursor-pointer";

const shortVal = (v: number) => (Math.abs(v) >= 1000 ? `${(v / 1000).toFixed(1)}k` : String(Math.round(v)));

function BudgetTargetsDialog({
  open,
  onOpenChange,
  targets,
  cnpj,
  onSave,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  targets: BudgetTargets;
  cnpj: string;
  onSave: (next: BudgetTargets, nextCnpj: string) => void;
}) {
  const [revenue, setRevenue] = useState("");
  const [partnerTransfer, setPartnerTransfer] = useState("");
  const [taxesAndFees, setTaxesAndFees] = useState("");
  const [fixedCosts, setFixedCosts] = useState("");
  const [productsNfe, setProductsNfe] = useState("");
  const [proLaboreInss, setProLaboreInss] = useState("");
  const [reservePct, setReservePct] = useState("");
  const [dasPct, setDasPct] = useState("");
  const [cnpjVal, setCnpjVal] = useState("");

  useEffect(() => {
    if (!open) return;
    setRevenue(String(targets.revenue));
    setPartnerTransfer(String(targets.partnerTransfer));
    setTaxesAndFees(String(targets.taxesAndFees));
    setFixedCosts(String(targets.fixedCosts));
    setProductsNfe(String(targets.productsNfe));
    setProLaboreInss(String(targets.proLaboreInss));
    setReservePct(String(Math.round(targets.reserveRate * 100)));
    setDasPct(String(Number((targets.dasRate * 100).toFixed(2))));
    setCnpjVal(cnpj);
  }, [open, targets, cnpj]);

  const parsedReserve = Math.min(100, Math.max(0, Number(reservePct) || 0));
  const profitDistPct = 100 - parsedReserve;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const next: BudgetTargets = {
      revenue: Math.max(0, Number(revenue) || 0),
      partnerTransfer: Math.max(0, Number(partnerTransfer) || 0),
      taxesAndFees: Math.max(0, Number(taxesAndFees) || 0),
      fixedCosts: Math.max(0, Number(fixedCosts) || 0),
      productsNfe: Math.max(0, Number(productsNfe) || 0),
      proLaboreInss: Math.max(0, Number(proLaboreInss) || 0),
      reserveRate: parsedReserve / 100,
      profitDistRate: profitDistPct / 100,
      dasRate: Math.min(1, Math.max(0, (Number(dasPct) || 0) / 100)),
    };
    if (!(next.revenue > 0)) {
      toast.error("Informe uma meta de faturamento maior que zero.");
      return;
    }
    onSave(next, cnpjVal.trim() || STUDIO_CNPJ);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Editar metas do orçamento mensal</DialogTitle>
          <DialogDescription>
            Ajuste as metas mensais ideais, a divisão da sobra líquida (Reserva PJ / Lucro Livre PF) e a alíquota do DAS.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className={labelClass} htmlFor="bg-rev">(+) Meta de Faturamento Bruto (R$)</label>
              <input id="bg-rev" type="number" step="0.01" min="1" className={fieldClass} value={revenue} onChange={(e) => setRevenue(e.target.value)} required />
            </div>
            <div>
              <label className={labelClass} htmlFor="bg-cnpj">CNPJ do Estúdio</label>
              <input id="bg-cnpj" className={fieldClass} value={cnpjVal} onChange={(e) => setCnpjVal(e.target.value)} />
            </div>
            <div>
              <label className={labelClass} htmlFor="bg-partner">(-) Repasse Parceiras (R$)</label>
              <input id="bg-partner" type="number" step="0.01" min="0" className={fieldClass} value={partnerTransfer} onChange={(e) => setPartnerTransfer(e.target.value)} />
            </div>
            <div>
              <label className={labelClass} htmlFor="bg-taxes">(-) Impostos e Taxas DAS/Stone (R$)</label>
              <input id="bg-taxes" type="number" step="0.01" min="0" className={fieldClass} value={taxesAndFees} onChange={(e) => setTaxesAndFees(e.target.value)} />
            </div>
            <div>
              <label className={labelClass} htmlFor="bg-fixed">(-) Contas Fixas do Salão (R$)</label>
              <input id="bg-fixed" type="number" step="0.01" min="0" className={fieldClass} value={fixedCosts} onChange={(e) => setFixedCosts(e.target.value)} />
            </div>
            <div>
              <label className={labelClass} htmlFor="bg-prod">(-) Produtos e Cosméticos NF-e (R$)</label>
              <input id="bg-prod" type="number" step="0.01" min="0" className={fieldClass} value={productsNfe} onChange={(e) => setProductsNfe(e.target.value)} />
            </div>
            <div>
              <label className={labelClass} htmlFor="bg-pl">(-) Pró-labore + INSS (R$)</label>
              <input id="bg-pl" type="number" step="0.01" min="0" className={fieldClass} value={proLaboreInss} onChange={(e) => setProLaboreInss(e.target.value)} />
            </div>
            <div>
              <label className={labelClass} htmlFor="bg-das">Alíquota estimada DAS (%)</label>
              <input id="bg-das" type="number" step="0.1" min="0" max="50" className={fieldClass} value={dasPct} onChange={(e) => setDasPct(e.target.value)} />
            </div>
          </div>

          <div className="rounded-lg border bg-muted/40 p-3 grid gap-3 sm:grid-cols-2 items-center">
            <div>
              <label className={labelClass} htmlFor="bg-reserve">Reserva do Salão PJ (% da Sobra)</label>
              <input id="bg-reserve" type="number" step="1" min="0" max="100" className={fieldClass} value={reservePct} onChange={(e) => setReservePct(e.target.value)} />
            </div>
            <div className="text-sm text-muted-foreground">
              Distribuição de Lucros Livre PF: <strong className="text-foreground">{profitDistPct}%</strong> da sobra líquida
            </div>
          </div>

          <DialogFooter className="gap-2">
            <button type="button" className={secondaryBtn} onClick={() => onOpenChange(false)}>
              Cancelar
            </button>
            <button type="submit" className={primaryBtn}>
              Salvar metas
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function BudgetOverviewPanel({
  data,
  scoped,
  setData,
}: {
  data: Data;
  scoped: Data;
  setData: (f: (d: Data) => Data) => void;
}) {
  const [editOpen, setEditOpen] = useState(false);
  const b = budgetSummary(scoped);
  const targets = getBudgetTargets(data);
  const cnpj = data.cnpj || STUDIO_CNPJ;

  const chartData = [
    { name: "Faturamento", Ideal: b.targets.revenue, Realizado: b.revenue },
    { name: "Parceiras", Ideal: b.targets.partnerTransfer, Realizado: b.lines[1]?.actual ?? 0 },
    { name: "Impostos", Ideal: b.targets.taxesAndFees, Realizado: b.lines[2]?.actual ?? 0 },
    { name: "Contas Fixas", Ideal: b.targets.fixedCosts, Realizado: b.lines[3]?.actual ?? 0 },
    { name: "Produtos", Ideal: b.targets.productsNfe, Realizado: b.lines[4]?.actual ?? 0 },
    { name: "Pró-Labore", Ideal: b.targets.proLaboreInss, Realizado: b.lines[5]?.actual ?? 0 },
    { name: "Sobra Líq.", Ideal: b.netTarget, Realizado: b.netActual },
  ];

  return (
    <div className="space-y-6">
      {/* Banner ME / Simples Nacional */}
      <div className="rounded-xl border bg-card p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary">
              <ShieldCheck className="h-3.5 w-3.5" />
              ME / Simples Nacional
            </span>
            <span className="text-xs text-muted-foreground">CNPJ: {cnpj}</span>
          </div>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Tudo o que você lança no <strong>Caixa Diário</strong> atualiza automaticamente o orçamento, a sobra líquida e a divisão 30%/70%.
          </p>
        </div>
        <button type="button" onClick={() => setEditOpen(true)} className={secondaryBtn}>
          <Pencil className="h-4 w-4" />
          Editar metas do orçamento
        </button>
      </div>

      {/* 4 Cards Executivos */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border bg-card p-5">
          <div className="flex items-center justify-between text-xs uppercase tracking-wider text-muted-foreground">
            <span>Faturamento Bruto</span>
            <TrendingUp className="h-4 w-4 text-success" />
          </div>
          <p className="mt-2 font-display text-3xl font-semibold text-primary">{brl(b.revenue)}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Meta {brl(b.targets.revenue)} · {pct(b.targets.revenue > 0 ? b.revenue / b.targets.revenue : 0)} atingido
          </p>
        </div>
        <div className="rounded-xl border bg-card p-5">
          <div className="flex items-center justify-between text-xs uppercase tracking-wider text-muted-foreground">
            <span>Saídas Operacionais</span>
            <Wallet className="h-4 w-4 text-destructive" />
          </div>
          <p className="mt-2 font-display text-3xl font-semibold text-destructive">{brl(b.totalOutActual)}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Orçamento previsto: {brl(b.totalOutTarget)}
          </p>
        </div>
        <div className="rounded-xl border bg-card p-5">
          <div className="flex items-center justify-between text-xs uppercase tracking-wider text-muted-foreground">
            <span>Sobra Líquida do Salão</span>
            <PiggyBank className="h-4 w-4 text-primary" />
          </div>
          <p className={`mt-2 font-display text-3xl font-semibold ${b.netActual >= 0 ? "text-success" : "text-destructive"}`}>
            {brl(b.netActual)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Meta ideal: {brl(b.netTarget)}
          </p>
        </div>
        <div className="rounded-xl border bg-card p-5">
          <p className="text-xs uppercase tracking-wider text-muted-foreground">
            Divisão ({Math.round(targets.reserveRate * 100)}% PJ / {Math.round(targets.profitDistRate * 100)}% PF)
          </p>
          <p className="mt-2 font-display text-2xl font-semibold text-primary">
            {brl(b.profitDist.recommendedFromActual)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Lucro livre PF · Reserva PJ: {brl(b.reserve.recommendedFromActual)}
          </p>
        </div>
      </div>

      {/* Tabela 1 — Resumo do Mês: Meta Ideal x Realizado */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-2xl font-semibold">
            1. Resumo do Mês: Meta Ideal × Realizado (Base {brl(b.targets.revenue)})
          </h3>
        </div>
        <div className="rounded-xl border bg-card overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted text-muted-foreground">
              <tr>
                <th className="px-3 py-2.5 text-left font-medium">Categoria</th>
                <th className="px-3 py-2.5 text-right font-medium whitespace-nowrap">Meta Ideal</th>
                <th className="px-3 py-2.5 text-right font-medium whitespace-nowrap">Realizado</th>
                <th className="px-3 py-2.5 text-right font-medium whitespace-nowrap">Falta / Sobra</th>
                <th className="px-3 py-2.5 text-right font-medium whitespace-nowrap">% Fatur.</th>
                <th className="px-3 py-2.5 text-left font-medium">Regra de Ouro</th>
              </tr>
            </thead>
            <tbody>
              {b.lines.map((line) => (
                <tr key={line.key} className={`border-t ${line.sign === "+" ? "bg-success/5" : ""}`}>
                  <td className="px-3 py-2.5 font-medium whitespace-nowrap">{line.label}</td>
                  <td className="px-3 py-2.5 text-right whitespace-nowrap">{brl(line.target)}</td>
                  <td className={`px-3 py-2.5 text-right whitespace-nowrap font-medium ${line.sign === "+" ? "text-success" : ""}`}>
                    {brl(line.actual)}
                  </td>
                  <td
                    className={`px-3 py-2.5 text-right whitespace-nowrap ${
                      line.diff < 0 ? "text-destructive" : "text-success"
                    }`}
                  >
                    {brl(line.diff)}
                  </td>
                  <td className="px-3 py-2.5 text-right whitespace-nowrap text-muted-foreground">
                    {pct(line.pctOfRevenue)}
                  </td>
                  <td className="px-3 py-2.5 text-xs text-muted-foreground min-w-52">{line.rule}</td>
                </tr>
              ))}
              <tr className="border-t-2 bg-secondary/60 font-semibold">
                <td className="px-3 py-3 whitespace-nowrap">{b.surplusLine.label}</td>
                <td className="px-3 py-3 text-right whitespace-nowrap">{brl(b.surplusLine.target)}</td>
                <td className={`px-3 py-3 text-right whitespace-nowrap ${b.surplusLine.actual >= 0 ? "text-success" : "text-destructive"}`}>
                  {brl(b.surplusLine.actual)}
                </td>
                <td className={`px-3 py-3 text-right whitespace-nowrap ${b.surplusLine.diff >= 0 ? "text-success" : "text-destructive"}`}>
                  {brl(b.surplusLine.diff)}
                </td>
                <td className="px-3 py-3 text-right whitespace-nowrap">{pct(b.surplusLine.pctOfRevenue)}</td>
                <td className="px-3 py-3 text-xs font-normal text-muted-foreground">{b.surplusLine.rule}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Tabela 2 — Divisão da Sobra Líquida (30% / 70%) e Neutros */}
      <section className="space-y-3">
        <h3 className="text-2xl font-semibold">
          2. Divisão da Sobra Líquida ({Math.round(targets.reserveRate * 100)}% / {Math.round(targets.profitDistRate * 100)}%) e Movimentações Não Tributáveis
        </h3>
        <div className="rounded-xl border bg-card overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted text-muted-foreground">
              <tr>
                <th className="px-3 py-2.5 text-left font-medium">Destino / Tipo Especial</th>
                <th className="px-3 py-2.5 text-right font-medium whitespace-nowrap">Meta Ideal</th>
                <th className="px-3 py-2.5 text-right font-medium whitespace-nowrap">Realizado</th>
                <th className="px-3 py-2.5 text-right font-medium whitespace-nowrap">Diferença</th>
                <th className="px-3 py-2.5 text-left font-medium">Como Fazer na Prática</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-t bg-sky-50/60 dark:bg-sky-950/25">
                <td className="px-3 py-2.5 font-medium">Reserva do Salão (Baú do Ton / CDB PJ)</td>
                <td className="px-3 py-2.5 text-right whitespace-nowrap">{brl(b.reserve.target)}</td>
                <td className="px-3 py-2.5 text-right whitespace-nowrap font-medium">{brl(b.reserve.actual)}</td>
                <td className={`px-3 py-2.5 text-right whitespace-nowrap ${b.reserve.diff < 0 ? "text-destructive" : "text-success"}`}>
                  {brl(b.reserve.diff)}
                </td>
                <td className="px-3 py-2.5 text-xs text-muted-foreground">
                  {Math.round(targets.reserveRate * 100)}% da sobra ficam guardados no CNPJ para emergências e melhorias
                </td>
              </tr>
              <tr className="border-t bg-success/5">
                <td className="px-3 py-2.5 font-medium">Distribuição de Lucros Livre (Conta PF Geisa)</td>
                <td className="px-3 py-2.5 text-right whitespace-nowrap">{brl(b.profitDist.target)}</td>
                <td className="px-3 py-2.5 text-right whitespace-nowrap font-medium text-success">{brl(b.profitDist.actual)}</td>
                <td className={`px-3 py-2.5 text-right whitespace-nowrap ${b.profitDist.diff < 0 ? "text-destructive" : "text-success"}`}>
                  {brl(b.profitDist.diff)}
                </td>
                <td className="px-3 py-2.5 text-xs text-muted-foreground">
                  {Math.round(targets.profitDistRate * 100)}% da sobra transferidos no dia 20 para conta pessoal (isento de IR)
                </td>
              </tr>
              <tr className="border-t">
                <td className="px-3 py-2.5 font-medium">Transferências Internas / Aportes (Não Tributáveis)</td>
                <td className="px-3 py-2.5 text-right whitespace-nowrap">{brl(0)}</td>
                <td className="px-3 py-2.5 text-right whitespace-nowrap">{brl(b.neutral.actual)}</td>
                <td className="px-3 py-2.5 text-right whitespace-nowrap text-muted-foreground">{brl(0)}</td>
                <td className="px-3 py-2.5 text-xs text-muted-foreground">
                  PagBank &lt;-&gt; Stone ou aporte de sócio (contador exclui do imposto)
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Gráfico Orçamento Ideal vs. Realizado */}
      <div className="rounded-xl border bg-card p-5">
        <h3 className="text-xl font-semibold mb-3">Orçamento Ideal vs. Realizado (R$)</h3>
        <div className="h-72">
          <ResponsiveContainer>
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis dataKey="name" stroke="var(--muted-foreground)" fontSize={12} />
              <YAxis tickFormatter={shortVal} stroke="var(--muted-foreground)" fontSize={12} />
              <Tooltip
                formatter={(v: number) => brl(v)}
                contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8 }}
              />
              <Legend />
              <Bar dataKey="Ideal" name="Meta Ideal" fill="var(--chart-2)" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Realizado" name="Realizado" fill="var(--chart-1)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <BudgetTargetsDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        targets={targets}
        cnpj={cnpj}
        onSave={(nextTargets, nextCnpj) => {
          setData((d) => ({
            ...d,
            budgetTargets: nextTargets,
            serviceGoal: nextTargets.revenue,
            safeRate: nextTargets.profitDistRate,
            cnpj: nextCnpj,
          }));
          toast.success("Metas do orçamento atualizadas.");
        }}
      />
    </div>
  );
}
