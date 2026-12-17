import { useEffect, useState, type FormEvent } from "react";
import { CheckCircle2, Clock, Pencil, Plus, RotateCcw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { ConfirmDeleteDialog } from "@/components/studio/dialogs";
import {
  CASH_ENTRY_KINDS,
  INVOICE_STATUSES,
  addFixedBill,
  brl,
  deleteFixedBill,
  entryKindMeta,
  fdate,
  formatYearMonth,
  getAccounts,
  getFixedBills,
  getPaymentMethods,
  payFixedBillForMonth,
  todayLocal,
  unpayFixedBillForMonth,
  updateFixedBill,
  type CashEntryKind,
  type Data,
  type FixedBill,
  type InvoiceStatus,
} from "@/lib/store";

const fieldClass = "w-full rounded-md border bg-background px-3 py-2 text-sm";
const labelClass = "block text-xs font-medium text-muted-foreground mb-1";
const primaryBtn =
  "inline-flex items-center justify-center gap-1.5 rounded-md bg-primary text-primary-foreground px-4 py-2 text-sm font-medium hover:opacity-90 cursor-pointer";
const secondaryBtn =
  "inline-flex items-center justify-center gap-1.5 rounded-md border bg-card px-3 py-1.5 text-sm font-medium hover:bg-muted cursor-pointer";

function FixedBillDialog({
  open,
  onOpenChange,
  bill,
  accounts,
  onSave,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  bill: FixedBill | null;
  accounts: string[];
  onSave: (id: string | null, next: Omit<FixedBill, "id" | "paymentsByMonth">) => void;
}) {
  const [name, setName] = useState("");
  const [dueDay, setDueDay] = useState("5");
  const [expectedAmount, setExpectedAmount] = useState("");
  const [notes, setNotes] = useState("");
  const [entryKind, setEntryKind] = useState<CashEntryKind>("Saída - Conta Fixa do Salão");
  const [defaultAccount, setDefaultAccount] = useState(() => accounts[0] ?? "Stone / Ton");
  const [defaultInvoice, setDefaultInvoice] = useState<InvoiceStatus>("Sim (NF-e / Recibo)");

  useEffect(() => {
    if (!open) return;
    if (bill) {
      setName(bill.name);
      setDueDay(String(bill.dueDay));
      setExpectedAmount(String(bill.expectedAmount));
      setNotes(bill.notes);
      setEntryKind(bill.entryKind);
      setDefaultAccount(bill.defaultAccount);
      setDefaultInvoice(bill.defaultInvoice);
    } else {
      setName("");
      setDueDay("10");
      setExpectedAmount("");
      setNotes("");
      setEntryKind("Saída - Conta Fixa do Salão");
      setDefaultAccount(accounts[0] ?? "Stone / Ton");
      setDefaultInvoice("Sim (NF-e / Recibo)");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, bill]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error("Informe o nome da conta ou obrigação.");
      return;
    }
    const day = Number(dueDay);
    if (!Number.isInteger(day) || day < 1 || day > 31) {
      toast.error("Informe um dia de vencimento entre 1 e 31.");
      return;
    }
    const amt = Number(expectedAmount);
    if (Number.isNaN(amt) || amt < 0) {
      toast.error("O valor previsto não pode ser negativo.");
      return;
    }
    onSave(bill ? bill.id : null, {
      name: name.trim(),
      dueDay: day,
      expectedAmount: amt,
      notes: notes.trim(),
      entryKind,
      defaultAccount,
      defaultInvoice,
    });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{bill ? "Editar conta fixa / obrigação" : "Nova conta fixa / obrigação"}</DialogTitle>
          <DialogDescription>
            Cadastre despesas fixas, guias (DAS/INSS) ou transferências recorrentes para dar OK todo mês.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div>
            <label className={labelClass} htmlFor="bill-name">Conta / Obrigação</label>
            <input id="bill-name" className={fieldClass} placeholder="Ex.: Aluguel, Light, Contador..." value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className={labelClass} htmlFor="bill-day">Dia de vencimento</label>
              <input id="bill-day" type="number" min="1" max="31" step="1" className={fieldClass} value={dueDay} onChange={(e) => setDueDay(e.target.value)} required />
            </div>
            <div>
              <label className={labelClass} htmlFor="bill-amt">Valor previsto (R$)</label>
              <input id="bill-amt" type="number" min="0" step="0.01" className={fieldClass} value={expectedAmount} onChange={(e) => setExpectedAmount(e.target.value)} required />
            </div>
          </div>
          <div>
            <label className={labelClass} htmlFor="bill-kind">Tipo de lançamento no Caixa Diário</label>
            <select
              id="bill-kind"
              className={fieldClass}
              value={entryKind}
              onChange={(e) => {
                const next = e.target.value as CashEntryKind;
                setEntryKind(next);
                setDefaultInvoice(entryKindMeta(next).defaultInvoice);
              }}
            >
              {CASH_ENTRY_KINDS.filter((k) => !k.startsWith("Entrada")).map((k) => (
                <option key={k} value={k}>{k}</option>
              ))}
            </select>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className={labelClass} htmlFor="bill-acc">Conta padrão</label>
              <select id="bill-acc" className={fieldClass} value={defaultAccount} onChange={(e) => setDefaultAccount(e.target.value)}>
                {accounts.map((a) => (
                  <option key={a} value={a}>{a}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass} htmlFor="bill-nf">Nota Fiscal padrão</label>
              <select id="bill-nf" className={fieldClass} value={defaultInvoice} onChange={(e) => setDefaultInvoice(e.target.value as InvoiceStatus)}>
                {INVOICE_STATUSES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className={labelClass} htmlFor="bill-notes">Observação</label>
            <input id="bill-notes" className={fieldClass} placeholder="Ex.: Pagar direto da conta PJ Stone/Ton" value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
          <DialogFooter className="gap-2">
            <button type="button" className={secondaryBtn} onClick={() => onOpenChange(false)}>
              Cancelar
            </button>
            <button type="submit" className={primaryBtn}>
              {bill ? "Salvar alterações" : "Adicionar obrigação"}
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function PayBillDialog({
  bill,
  yearMonth,
  open,
  onOpenChange,
  accounts,
  paymentMethods,
  onConfirm,
}: {
  bill: FixedBill | null;
  yearMonth: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  accounts: string[];
  paymentMethods: string[];
  onConfirm: (params: {
    billId: string;
    yearMonth: string;
    amount: number;
    date: string;
    account: string;
    payment: string;
    hasInvoice: InvoiceStatus;
    syncCash: boolean;
  }) => void;
}) {
  const [date, setDate] = useState(() => todayLocal());
  const [amount, setAmount] = useState("");
  const [account, setAccount] = useState(() => accounts[0] ?? "Stone / Ton");
  const [payment, setPayment] = useState(() => paymentMethods[0] ?? "PIX");
  const [hasInvoice, setHasInvoice] = useState<InvoiceStatus>("Sim (NF-e / Recibo)");
  const [syncCash, setSyncCash] = useState(true);

  useEffect(() => {
    if (!open || !bill) return;
    const existing = bill.paymentsByMonth?.[yearMonth];
    setDate(existing?.date ?? todayLocal());
    setAmount(String(existing?.amount ?? bill.expectedAmount));
    setAccount(bill.defaultAccount || accounts[0] || "Stone / Ton");
    setPayment(paymentMethods[0] ?? "PIX");
    setHasInvoice(bill.defaultInvoice);
    setSyncCash(!existing);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, bill, yearMonth]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!bill) return;
    const amt = Number(amount);
    if (!(amt > 0)) {
      toast.error("Informe um valor pago maior que zero.");
      return;
    }
    onConfirm({
      billId: bill.id,
      yearMonth,
      amount: amt,
      date,
      account,
      payment,
      hasInvoice,
      syncCash,
    });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Dar OK / Registrar pagamento</DialogTitle>
          <DialogDescription>
            {bill ? `${bill.name} · Referência ${formatYearMonth(yearMonth)}` : ""}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className={labelClass} htmlFor="pay-bill-date">Data do pagamento</label>
              <input id="pay-bill-date" type="date" className={fieldClass} value={date} onChange={(e) => setDate(e.target.value)} required />
            </div>
            <div>
              <label className={labelClass} htmlFor="pay-bill-amt">Valor pago (R$)</label>
              <input id="pay-bill-amt" type="number" step="0.01" min="0.01" className={fieldClass} value={amount} onChange={(e) => setAmount(e.target.value)} required />
            </div>
            <div>
              <label className={labelClass} htmlFor="pay-bill-acc">Conta</label>
              <select id="pay-bill-acc" className={fieldClass} value={account} onChange={(e) => setAccount(e.target.value)}>
                {accounts.map((a) => (
                  <option key={a} value={a}>{a}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass} htmlFor="pay-bill-pay">Forma de pagamento</label>
              <select id="pay-bill-pay" className={fieldClass} value={payment} onChange={(e) => setPayment(e.target.value)}>
                {paymentMethods.map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className={labelClass} htmlFor="pay-bill-nf">Tem Nota Fiscal / Recibo?</label>
            <select id="pay-bill-nf" className={fieldClass} value={hasInvoice} onChange={(e) => setHasInvoice(e.target.value as InvoiceStatus)}>
              {INVOICE_STATUSES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-2">
            <Checkbox id="pay-bill-sync" checked={syncCash} onCheckedChange={(c) => setSyncCash(c === true)} />
            <label htmlFor="pay-bill-sync" className="text-sm cursor-pointer">
              Lançar automaticamente no Caixa Diário ({bill?.entryKind})
            </label>
          </div>
          <DialogFooter className="gap-2">
            <button type="button" className={secondaryBtn} onClick={() => onOpenChange(false)}>
              Cancelar
            </button>
            <button type="submit" className={primaryBtn}>
              Confirmar pagamento (OK)
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function FixedBillsTab({
  data,
  setData,
  selectedMonth,
}: {
  data: Data;
  setData: (f: (d: Data) => Data) => void;
  selectedMonth: string;
}) {
  const activeMonth = selectedMonth === "all" ? todayLocal().slice(0, 7) : selectedMonth;
  const bills = [...getFixedBills(data)].sort((a, b) => a.dueDay - b.dueDay);
  const accounts = getAccounts(data);
  const paymentMethods = getPaymentMethods(data);

  const [billDialogOpen, setBillDialogOpen] = useState(false);
  const [editingBill, setEditingBill] = useState<FixedBill | null>(null);
  const [payingBill, setPayingBill] = useState<FixedBill | null>(null);
  const [deletingBill, setDeletingBill] = useState<FixedBill | null>(null);

  const totalExpected = bills.reduce((a, b) => a + b.expectedAmount, 0);
  const paidBills = bills.filter((b) => Boolean(b.paymentsByMonth?.[activeMonth]));
  const totalPaid = bills.reduce((a, b) => a + (b.paymentsByMonth?.[activeMonth]?.amount ?? 0), 0);
  const remaining = Math.max(0, totalExpected - totalPaid);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border bg-card p-5">
          <p className="text-xs uppercase tracking-wider text-muted-foreground">Previsto ({formatYearMonth(activeMonth)})</p>
          <p className="mt-2 font-display text-3xl font-semibold text-primary">{brl(totalExpected)}</p>
          <p className="mt-1 text-xs text-muted-foreground">{bills.length} obrigação(ões) cadastrada(s)</p>
        </div>
        <div className="rounded-xl border bg-card p-5">
          <p className="text-xs uppercase tracking-wider text-muted-foreground">Total pago</p>
          <p className="mt-2 font-display text-3xl font-semibold text-success">{brl(totalPaid)}</p>
          <p className="mt-1 text-xs text-muted-foreground">{paidBills.length} de {bills.length} contas quitadas</p>
        </div>
        <div className="rounded-xl border bg-card p-5">
          <p className="text-xs uppercase tracking-wider text-muted-foreground">Falta pagar</p>
          <p className={`mt-2 font-display text-3xl font-semibold ${remaining > 0 ? "text-destructive" : "text-success"}`}>
            {brl(remaining)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {bills.length - paidBills.length} conta(s) pendente(s)
          </p>
        </div>
        <div className="rounded-xl border bg-card p-5">
          <p className="text-xs uppercase tracking-wider text-muted-foreground">Checklist do mês</p>
          <p className="mt-2 font-display text-3xl font-semibold text-primary">
            {paidBills.length}/{bills.length}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {paidBills.length === bills.length && bills.length > 0 ? "Tudo em dia!" : "Dê OK conforme pagar"}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-2xl font-semibold">Checklist Mensal de Contas Fixas e Obrigações</h3>
          <p className="text-sm text-muted-foreground">
            Dê OK em cada conta paga em <strong>{formatYearMonth(activeMonth)}</strong> — com opção de lançar direto no Caixa Diário.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditingBill(null);
            setBillDialogOpen(true);
          }}
          className={primaryBtn}
        >
          <Plus className="h-4 w-4" />
          Nova obrigação
        </button>
      </div>

      {bills.length === 0 ? (
        <div className="rounded-xl border bg-card p-6 text-center text-sm text-muted-foreground">
          Nenhuma conta fixa cadastrada. Clique em &quot;Nova obrigação&quot; para adicionar.
        </div>
      ) : (
        <div className="rounded-xl border bg-card overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted text-muted-foreground">
              <tr>
                <th className="px-3 py-2.5 text-left font-medium">Conta / Obrigação</th>
                <th className="px-3 py-2.5 text-left font-medium whitespace-nowrap">Vencimento</th>
                <th className="px-3 py-2.5 text-right font-medium whitespace-nowrap">Previsto</th>
                <th className="px-3 py-2.5 text-right font-medium whitespace-nowrap">Pago</th>
                <th className="px-3 py-2.5 text-left font-medium whitespace-nowrap">Status</th>
                <th className="px-3 py-2.5 text-left font-medium">Observação</th>
                <th className="px-3 py-2.5 text-right font-medium whitespace-nowrap sticky right-0 bg-muted">Ações</th>
              </tr>
            </thead>
            <tbody>
              {bills.map((bill) => {
                const paid = bill.paymentsByMonth?.[activeMonth];
                return (
                  <tr key={bill.id} className={`border-t ${paid ? "bg-success/5" : ""}`}>
                    <td className="px-3 py-2.5">
                      <div className="font-medium leading-snug">{bill.name}</div>
                      <div className="text-xs text-muted-foreground">{bill.entryKind}</div>
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap font-medium">
                      Dia {String(bill.dueDay).padStart(2, "0")}
                    </td>
                    <td className="px-3 py-2.5 text-right whitespace-nowrap">{brl(bill.expectedAmount)}</td>
                    <td className={`px-3 py-2.5 text-right whitespace-nowrap font-medium ${paid ? "text-success" : "text-muted-foreground"}`}>
                      {paid ? (
                        <div>
                          <div>{brl(paid.amount)}</div>
                          <div className="text-[11px] font-normal text-muted-foreground">{fdate(paid.date)}</div>
                        </div>
                      ) : (
                        brl(0)
                      )}
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      {paid ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-success/15 px-2.5 py-0.5 text-xs font-medium text-success">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Pago (OK)
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 px-2.5 py-0.5 text-xs font-medium">
                          <Clock className="h-3.5 w-3.5" />
                          A Pagar
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-xs text-muted-foreground min-w-44">{bill.notes}</td>
                    <td className="px-3 py-2.5 whitespace-nowrap text-right sticky right-0 bg-card">
                      <span className="inline-flex items-center gap-3">
                        {paid ? (
                          <button
                            type="button"
                            onClick={() => {
                              setData((d) => unpayFixedBillForMonth(d, bill.id, activeMonth));
                              toast.info("Conta marcada novamente como A Pagar.");
                            }}
                            className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground hover:underline cursor-pointer"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            Desfazer
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setPayingBill(bill)}
                            className="inline-flex items-center gap-1 text-xs font-medium text-success hover:underline cursor-pointer"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Dar OK
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setEditingBill(bill);
                            setBillDialogOpen(true);
                          }}
                          className="inline-flex items-center gap-1 text-xs text-primary hover:underline cursor-pointer"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Editar
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingBill(bill)}
                          className="inline-flex items-center gap-1 text-xs text-destructive hover:underline cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Excluir
                        </button>
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <FixedBillDialog
        open={billDialogOpen}
        onOpenChange={setBillDialogOpen}
        bill={editingBill}
        accounts={accounts}
        onSave={(id, next) => {
          if (id) {
            setData((d) => updateFixedBill(d, id, next));
            toast.success("Obrigação atualizada.");
          } else {
            setData((d) => addFixedBill(d, next));
            toast.success("Obrigação adicionada ao checklist.");
          }
        }}
      />

      <PayBillDialog
        bill={payingBill}
        yearMonth={activeMonth}
        open={Boolean(payingBill)}
        onOpenChange={(open) => !open && setPayingBill(null)}
        accounts={accounts}
        paymentMethods={paymentMethods}
        onConfirm={(params) => {
          setData((d) => payFixedBillForMonth(d, params));
          toast.success(
            params.syncCash
              ? "Conta marcada como paga e lançada no Caixa Diário!"
              : "Conta marcada como paga no checklist.",
          );
        }}
      />

      <ConfirmDeleteDialog
        open={Boolean(deletingBill)}
        onOpenChange={(open) => !open && setDeletingBill(null)}
        title={`Excluir "${deletingBill?.name ?? ""}"?`}
        description="Esta obrigação será removida do checklist mensal (lançamentos já feitos no Caixa Diário são mantidos)."
        onConfirm={() => {
          if (!deletingBill) return;
          setData((d) => deleteFixedBill(d, deletingBill.id));
          setDeletingBill(null);
          toast.success("Obrigação excluída.");
        }}
      />
    </div>
  );
}
