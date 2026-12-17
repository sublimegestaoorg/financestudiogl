import { useEffect, useState, type FormEvent } from "react";
import { Trash2 } from "lucide-react";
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
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  CASH_ENTRY_KINDS,
  DEFAULT_ACCOUNTS,
  INVOICE_STATUSES,
  brl,
  entryKindMeta,
  installmentDetails,
  nextStockCode,
  resolveEntryKind,
  todayLocal,
  type CashEntryKind,
  type InvoiceStatus,
  type Item,
  type Service,
  type Staff,
  type Tx,
  type Withdrawal,
} from "@/lib/store";
import { InstallmentFields } from "@/components/studio/installment-fields";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";

export const TX_CATEGORIES = [
  "Serviços",
  "Venda Produtos",
  "Insumos/Produtos",
  "Despesas Fixas",
  "Impostos/Taxas",
  "Infraestrutura",
  "Marketing",
  "Comissão",
  "Pró-Labore",
  "Alimentação",
  "Transporte",
  "Investimento",
  "Reserva PJ",
  "Distribuição de Lucros",
  "Transferência Interna",
];

export const TX_STATUSES = ["Concluído", "Pago", "Pendente", "Cancelado"];

export const DEFAULT_STOCK_CATEGORIES = [
  "Colorimetria",
  "Tratamento Capilar",
  "Nail Care",
  "Descartáveis",
  "Home Care",
];

const fieldClass = "w-full rounded-md border bg-background px-3 py-2 text-sm";
const labelClass = "block text-xs font-medium text-muted-foreground mb-1";
const primaryBtn =
  "rounded-md bg-primary text-primary-foreground px-4 py-2 text-sm font-medium hover:opacity-90 cursor-pointer";
const secondaryBtn =
  "rounded-md border bg-background px-4 py-2 text-sm font-medium hover:bg-muted cursor-pointer";

export function ConfirmDeleteDialog({
  open,
  onOpenChange,
  title,
  description,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  onConfirm: () => void;
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            onClick={(e) => {
              e.preventDefault();
              onConfirm();
              onOpenChange(false);
            }}
          >
            Excluir
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function TransactionEditDialog({
  tx,
  open,
  onOpenChange,
  paymentMethods,
  accounts = DEFAULT_ACCOUNTS,
  onSave,
}: {
  tx: Tx | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  paymentMethods: string[];
  accounts?: string[];
  onSave: (id: string, updated: Omit<Tx, "id">) => void;
}) {
  const [date, setDate] = useState("");
  const [entryKind, setEntryKind] = useState<CashEntryKind>("Entrada - Cliente/Maquininha");
  const [type, setType] = useState<Tx["type"]>("Entrada");
  const [category, setCategory] = useState("Serviços");
  const [account, setAccount] = useState(DEFAULT_ACCOUNTS[0] ?? "Stone / Ton");
  const [hasInvoice, setHasInvoice] = useState<InvoiceStatus>("Não se aplica");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [payment, setPayment] = useState("");
  const [status, setStatus] = useState("Concluído");
  const [parcelled, setParcelled] = useState(false);
  const [months, setMonths] = useState("");

  useEffect(() => {
    if (open && tx) {
      setDate(tx.date);
      setEntryKind(resolveEntryKind(tx));
      setType(tx.type);
      setCategory(tx.category);
      setAccount(tx.account || accounts[0] || "Stone / Ton");
      setHasInvoice(tx.hasInvoice || entryKindMeta(resolveEntryKind(tx)).defaultInvoice);
      setDescription(tx.description);
      setAmount(String(tx.amount));
      setPayment(tx.payment);
      setStatus(tx.status || "Concluído");
      setParcelled(Boolean(tx.installmentMonthsRemaining));
      setMonths(tx.installmentMonthsRemaining ? String(tx.installmentMonthsRemaining) : "");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, tx]);

  const categories =
    category && !TX_CATEGORIES.includes(category) ? [category, ...TX_CATEGORIES] : TX_CATEGORIES;
  const payments =
    payment && !paymentMethods.includes(payment) ? [payment, ...paymentMethods] : paymentMethods;
  const accountOptions =
    account && !accounts.includes(account) ? [account, ...accounts] : accounts;
  const statuses = status && !TX_STATUSES.includes(status) ? [status, ...TX_STATUSES] : TX_STATUSES;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!tx) return;
    if (!date) {
      toast.error("Informe a data do lançamento.");
      return;
    }
    if (!description.trim()) {
      toast.error("Preencha a descrição do lançamento.");
      return;
    }
    const parsedAmount = Number(amount);
    if (!(parsedAmount > 0)) {
      toast.error("Informe um valor maior que zero.");
      return;
    }
    if (!payment.trim()) {
      toast.error("Selecione a forma de pagamento.");
      return;
    }
    let installment: Pick<Tx, "installmentMonthsRemaining">;
    try { installment = installmentDetails(parcelled, months); }
    catch (error) { toast.error(error instanceof Error ? error.message : "Confira os meses restantes."); return; }
    onSave(tx.id, {
      ...installment,
      date,
      type,
      category,
      entryKind,
      account,
      hasInvoice,
      description: description.trim(),
      amount: parsedAmount,
      payment,
      status,
    });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Editar lançamento</DialogTitle>
          <DialogDescription>Atualize os dados da movimentação no Caixa Diário.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div>
            <label className={labelClass} htmlFor="tx-edit-kind">Tipo de lançamento (ME / Simples Nacional)</label>
            <select
              id="tx-edit-kind"
              className={fieldClass}
              value={entryKind}
              onChange={(e) => {
                const next = e.target.value as CashEntryKind;
                const meta = entryKindMeta(next);
                setEntryKind(next);
                setType(meta.type);
                setCategory(meta.category);
                setHasInvoice(meta.defaultInvoice);
              }}
            >
              {CASH_ENTRY_KINDS.map((k) => (
                <option key={k} value={k}>{k}</option>
              ))}
            </select>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className={labelClass} htmlFor="tx-edit-date">Data</label>
              <input
                id="tx-edit-date"
                type="date"
                className={fieldClass}
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="tx-edit-account">Conta</label>
              <select
                id="tx-edit-account"
                className={fieldClass}
                value={account}
                onChange={(e) => setAccount(e.target.value)}
              >
                {accountOptions.map((a) => (
                  <option key={a} value={a}>{a}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass} htmlFor="tx-edit-category">Categoria</label>
              <select
                id="tx-edit-category"
                className={fieldClass}
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                {categories.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass} htmlFor="tx-edit-payment">Forma de pagamento</label>
              <select
                id="tx-edit-payment"
                className={fieldClass}
                value={payment}
                onChange={(e) => setPayment(e.target.value)}
              >
                {payments.length === 0 && <option value="">Sem formas cadastradas</option>}
                {payments.map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className={labelClass} htmlFor="tx-edit-description">Cliente / Fornecedor / Descrição</label>
            <input
              id="tx-edit-description"
              className={fieldClass}
              placeholder="Descrição do lançamento"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className={labelClass} htmlFor="tx-edit-amount">{parcelled ? "Valor da parcela (R$)" : "Valor (R$)"}</label>
              <input
                id="tx-edit-amount"
                type="number"
                step="0.01"
                min="0.01"
                className={fieldClass}
                placeholder="0,00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="tx-edit-invoice">Nota Fiscal?</label>
              <select
                id="tx-edit-invoice"
                className={fieldClass}
                value={hasInvoice}
                onChange={(e) => setHasInvoice(e.target.value as InvoiceStatus)}
              >
                {INVOICE_STATUSES.map((inv) => (
                  <option key={inv} value={inv}>{inv}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass} htmlFor="tx-edit-status">Status</label>
              <select
                id="tx-edit-status"
                className={fieldClass}
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                {statuses.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
          </div>
          <InstallmentFields id="tx-edit" parcelled={parcelled} months={months} onParcelledChange={setParcelled} onMonthsChange={setMonths} />
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit">
              Salvar alterações
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function StockItemDialog({
  item,
  open,
  onOpenChange,
  existingStock,
  onSave,
  onDelete,
}: {
  item: Item | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  existingStock: Item[];
  onSave: (originalCode: string | null, item: Item) => void;
  onDelete?: (item: Item) => void;
}) {
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [category, setCategory] = useState("");
  const [min, setMin] = useState("0");
  const [qty, setQty] = useState("0");
  const [cost, setCost] = useState("0");

  useEffect(() => {
    if (open) {
      if (item) {
        setCode(item.code);
        setName(item.name);
        setCategory(item.category);
        setMin(String(item.min));
        setQty(String(item.qty));
        setCost(String(item.cost));
      } else {
        setCode(nextStockCode(existingStock));
        setName("");
        setCategory("");
        setMin("2");
        setQty("0");
        setCost("");
      }
    }
    // Only reset the form when the dialog opens or the edited item changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, item]);

  const categorySuggestions = Array.from(
    new Set([...DEFAULT_STOCK_CATEGORIES, ...existingStock.map((i) => i.category).filter(Boolean)]),
  );

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      toast.error("Informe o nome do item.");
      return;
    }
    const finalCode = code.trim() || nextStockCode(existingStock);
    const duplicateCode = existingStock.some(
      (i) => i.code.toLowerCase() === finalCode.toLowerCase() && i.code !== item?.code,
    );
    if (duplicateCode) {
      toast.error("Já existe um item com esse código.");
      return;
    }
    const parsedMin = Number(min);
    const parsedQty = Number(qty);
    const parsedCost = Number(cost);
    if (Number.isNaN(parsedMin) || parsedMin < 0) {
      toast.error("A quantidade mínima não pode ser negativa.");
      return;
    }
    if (Number.isNaN(parsedQty) || parsedQty < 0) {
      toast.error("A quantidade atual não pode ser negativa.");
      return;
    }
    if (Number.isNaN(parsedCost) || parsedCost < 0) {
      toast.error("O custo unitário não pode ser negativo.");
      return;
    }
    onSave(item ? item.code : null, {
      code: finalCode,
      name: trimmedName,
      category: category.trim() || "Geral",
      min: parsedMin,
      qty: parsedQty,
      cost: parsedCost,
    });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{item ? "Editar item do estoque" : "Novo item do estoque"}</DialogTitle>
          <DialogDescription>
            {item
              ? "Atualize os detalhes, quantidades ou custo unitário do produto."
              : "Cadastre um novo produto ou insumo no estoque do estúdio."}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className={labelClass} htmlFor="stock-code">Código</label>
              <input
                id="stock-code"
                className={fieldClass}
                placeholder="EST-019"
                value={code}
                onChange={(e) => setCode(e.target.value)}
              />
            </div>
            <div className="sm:col-span-2">
              <label className={labelClass} htmlFor="stock-category">Categoria</label>
              <input
                id="stock-category"
                list="stock-category-options"
                className={fieldClass}
                placeholder="Ex.: Colorimetria, Nail Care..."
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              />
              <datalist id="stock-category-options">
                {categorySuggestions.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>
          </div>
          <div>
            <label className={labelClass} htmlFor="stock-name">Nome do item</label>
            <input
              id="stock-name"
              className={fieldClass}
              placeholder="Ex.: Máscara Hidratação 500g"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className={labelClass} htmlFor="stock-min">Estoque mínimo</label>
              <input
                id="stock-min"
                type="number"
                min="0"
                step="1"
                className={fieldClass}
                value={min}
                onChange={(e) => setMin(e.target.value)}
                required
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="stock-qty">Quantidade atual</label>
              <input
                id="stock-qty"
                type="number"
                min="0"
                step="1"
                className={fieldClass}
                value={qty}
                onChange={(e) => setQty(e.target.value)}
                required
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="stock-cost">Custo un. (R$)</label>
              <input
                id="stock-cost"
                type="number"
                min="0"
                step="0.01"
                className={fieldClass}
                placeholder="0,00"
                value={cost}
                onChange={(e) => setCost(e.target.value)}
                required
              />
            </div>
          </div>
          <DialogFooter className="gap-2 sm:justify-between">
            {item && onDelete ? (
              <button
                type="button"
                className="inline-flex items-center justify-center gap-1.5 rounded-md border border-destructive/40 px-3 py-2 text-sm font-medium text-destructive hover:bg-destructive/10 cursor-pointer"
                onClick={() => {
                  onOpenChange(false);
                  onDelete(item);
                }}
              >
                <Trash2 className="h-4 w-4" />
                Excluir item
              </button>
            ) : (
              <span />
            )}
            <div className="flex flex-col-reverse sm:flex-row gap-2">
              <button type="button" className={secondaryBtn} onClick={() => onOpenChange(false)}>
                Cancelar
              </button>
              <button type="submit" className={primaryBtn}>
                {item ? "Salvar alterações" : "Adicionar item"}
              </button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function StaffDialog({
  member,
  open,
  onOpenChange,
  existingStaff,
  onSave,
}: {
  member: Staff | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  existingStaff: Staff[];
  onSave: (originalName: string | null, member: Staff) => void;
}) {
  const [name, setName] = useState("");
  const [role, setRole] = useState("");
  const [salary, setSalary] = useState("");
  const [ratePercent, setRatePercent] = useState("");
  const [advance, setAdvance] = useState("0");
  const [contractStatus, setContractStatus] = useState<"Assinado" | "Pendente">("Pendente");

  useEffect(() => {
    if (open) {
      if (member) {
        setName(member.name);
        setRole(member.role);
        setSalary(String(member.salary));
        setRatePercent(String(Number((member.rate * 100).toFixed(2))));
        setAdvance(String(member.advance));
        setContractStatus(member.contractStatus ?? "Pendente");
      } else {
        setName("");
        setRole("Profissional Parceira");
        setSalary("0");
        setRatePercent("60");
        setAdvance("0");
        setContractStatus("Pendente");
      }
    }
  }, [open, member]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      toast.error("Informe o nome do funcionário.");
      return;
    }
    const duplicate = existingStaff.some(
      (s) => s.name.toLowerCase() === trimmedName.toLowerCase() && s.name !== member?.name,
    );
    if (duplicate) {
      toast.error("Já existe um funcionário cadastrado com esse nome.");
      return;
    }
    const parsedSalary = Number(salary || 0);
    const parsedRate = Number(ratePercent || 0);
    const parsedAdvance = Number(advance || 0);
    if (Number.isNaN(parsedSalary) || parsedSalary < 0) {
      toast.error("O salário base não pode ser negativo.");
      return;
    }
    if (Number.isNaN(parsedRate) || parsedRate < 0 || parsedRate > 100) {
      toast.error("A comissão deve ficar entre 0% e 100%.");
      return;
    }
    if (Number.isNaN(parsedAdvance) || parsedAdvance < 0) {
      toast.error("Os adiantamentos não podem ser negativos.");
      return;
    }
    onSave(member ? member.name : null, {
      name: trimmedName,
      role: role.trim() || "Profissional Parceira",
      salary: parsedSalary,
      rate: parsedRate / 100,
      advance: parsedAdvance,
      contractStatus,
    });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{member ? "Editar funcionário" : "Novo funcionário"}</DialogTitle>
          <DialogDescription>
            {member
              ? "Atualize os dados cadastrais, salário, comissão e adiantamentos."
              : "Cadastre um novo membro da equipe para controle de folha e comissões."}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className={labelClass} htmlFor="staff-name">Nome completo</label>
              <input
                id="staff-name"
                className={fieldClass}
                placeholder="Ex.: Juliana Costa"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="staff-role">Cargo / Função</label>
              <input
                id="staff-role"
                className={fieldClass}
                placeholder="Ex.: Cabeleireira, Manicure..."
                value={role}
                onChange={(e) => setRole(e.target.value)}
              />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className={labelClass} htmlFor="staff-salary">Salário base (R$)</label>
              <input
                id="staff-salary"
                type="number"
                min="0"
                step="0.01"
                className={fieldClass}
                placeholder="0,00"
                value={salary}
                onChange={(e) => setSalary(e.target.value)}
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="staff-rate">Comissão (%)</label>
              <input
                id="staff-rate"
                type="number"
                min="0"
                max="100"
                step="0.1"
                className={fieldClass}
                placeholder="25"
                value={ratePercent}
                onChange={(e) => setRatePercent(e.target.value)}
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="staff-advance">Adiantamentos (R$)</label>
              <input
                id="staff-advance"
                type="number"
                min="0"
                step="0.01"
                className={fieldClass}
                placeholder="0,00"
                value={advance}
                onChange={(e) => setAdvance(e.target.value)}
              />
            </div>
          </div>
          <div>
            <label className={labelClass} htmlFor="staff-contract">Contrato Lei do Salão-Parceiro</label>
            <select
              id="staff-contract"
              className={fieldClass}
              value={contractStatus}
              onChange={(e) => setContractStatus(e.target.value as "Assinado" | "Pendente")}
            >
              <option value="Assinado">Assinado (abate base do DAS)</option>
              <option value="Pendente">Pendente</option>
            </select>
          </div>
          <DialogFooter className="gap-2">
            <button type="button" className={secondaryBtn} onClick={() => onOpenChange(false)}>
              Cancelar
            </button>
            <button type="submit" className={primaryBtn}>
              {member ? "Salvar alterações" : "Adicionar funcionário"}
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function ServiceEditDialog({
  service,
  index,
  open,
  onOpenChange,
  staffList,
  onSave,
}: {
  service: Service | null;
  index: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  staffList: Staff[];
  onSave: (index: number, updated: Service) => void;
}) {
  const [date, setDate] = useState("");
  const [staff, setStaff] = useState("");
  const [client, setClient] = useState("");
  const [serviceName, setServiceName] = useState("");
  const [amount, setAmount] = useState("");
  const [ratePercent, setRatePercent] = useState("");

  useEffect(() => {
    if (open && service) {
      setDate(service.date);
      setStaff(service.staff);
      setClient(service.client);
      setServiceName(service.service);
      setAmount(String(service.amount));
      setRatePercent(String(Number((service.rate * 100).toFixed(2))));
    }
  }, [open, service]);

  const staffOptions = Array.from(
    new Set([
      ...(staff ? [staff] : []),
      ...staffList.map((s) => s.name),
    ]),
  );

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!service || index < 0) return;
    if (!date) {
      toast.error("Informe a data do atendimento.");
      return;
    }
    if (!staff.trim()) {
      toast.error("Escolha a profissional.");
      return;
    }
    if (!serviceName.trim()) {
      toast.error("Preencha o serviço realizado.");
      return;
    }
    const parsedAmount = Number(amount);
    if (!(parsedAmount > 0)) {
      toast.error("Informe um valor maior que zero.");
      return;
    }
    const parsedRate = Number(ratePercent || 0);
    if (Number.isNaN(parsedRate) || parsedRate < 0 || parsedRate > 100) {
      toast.error("A comissão deve ficar entre 0% e 100%.");
      return;
    }
    onSave(index, {
      date,
      staff,
      client: client.trim(),
      service: serviceName.trim(),
      amount: parsedAmount,
      rate: parsedRate / 100,
    });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Editar atendimento</DialogTitle>
          <DialogDescription>Atualize os dados do atendimento e o percentual de comissão.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className={labelClass} htmlFor="srv-edit-date">Data</label>
              <input id="srv-edit-date" type="date" className={fieldClass} value={date} onChange={(e) => setDate(e.target.value)} required />
            </div>
            <div>
              <label className={labelClass} htmlFor="srv-edit-staff">Profissional</label>
              <select
                id="srv-edit-staff"
                className={fieldClass}
                value={staff}
                onChange={(e) => {
                  const nextStaff = e.target.value;
                  setStaff(nextStaff);
                  const found = staffList.find((s) => s.name === nextStaff);
                  if (found) setRatePercent(String(Number((found.rate * 100).toFixed(2))));
                }}
              >
                {staffOptions.map((name) => (
                  <option key={name} value={name}>{name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass} htmlFor="srv-edit-client">Cliente</label>
              <input id="srv-edit-client" className={fieldClass} value={client} onChange={(e) => setClient(e.target.value)} />
            </div>
            <div>
              <label className={labelClass} htmlFor="srv-edit-service">Serviço</label>
              <input id="srv-edit-service" className={fieldClass} value={serviceName} onChange={(e) => setServiceName(e.target.value)} required />
            </div>
            <div>
              <label className={labelClass} htmlFor="srv-edit-amount">Valor (R$)</label>
              <input id="srv-edit-amount" type="number" step="0.01" min="0.01" className={fieldClass} value={amount} onChange={(e) => setAmount(e.target.value)} required />
            </div>
            <div>
              <label className={labelClass} htmlFor="srv-edit-rate">Comissão (%)</label>
              <input id="srv-edit-rate" type="number" step="0.1" min="0" max="100" className={fieldClass} value={ratePercent} onChange={(e) => setRatePercent(e.target.value)} required />
            </div>
          </div>
          <DialogFooter className="gap-2">
            <button type="button" className={secondaryBtn} onClick={() => onOpenChange(false)}>
              Cancelar
            </button>
            <button type="submit" className={primaryBtn}>
              Salvar alterações
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function WithdrawalEditDialog({
  withdrawal,
  open,
  onOpenChange,
  paymentMethods,
  onSave,
}: {
  withdrawal: Withdrawal | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  paymentMethods: string[];
  onSave: (id: string, updated: Omit<Withdrawal, "id">) => void;
}) {
  const [date, setDate] = useState("");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [payment, setPayment] = useState("");

  useEffect(() => {
    if (open && withdrawal) {
      setDate(withdrawal.date);
      setDescription(withdrawal.description);
      setAmount(String(withdrawal.amount));
      setPayment(withdrawal.payment);
    }
  }, [open, withdrawal]);

  const payments =
    payment && !paymentMethods.includes(payment) ? [payment, ...paymentMethods] : paymentMethods;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!withdrawal) return;
    if (!date) {
      toast.error("Informe a data da retirada.");
      return;
    }
    const parsedAmount = Number(amount);
    if (!(parsedAmount > 0)) {
      toast.error("Informe um valor maior que zero.");
      return;
    }
    if (!payment.trim()) {
      toast.error("Selecione a forma de pagamento.");
      return;
    }
    onSave(withdrawal.id, {
      date,
      description: description.trim() || "Retirada de pró-labore",
      amount: parsedAmount,
      payment,
    });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Editar retirada de pró-labore</DialogTitle>
          <DialogDescription>Atualize a data, finalidade, valor ou forma de pagamento da retirada.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className={labelClass} htmlFor="wd-edit-date">Data</label>
              <input id="wd-edit-date" type="date" className={fieldClass} value={date} onChange={(e) => setDate(e.target.value)} required />
            </div>
            <div>
              <label className={labelClass} htmlFor="wd-edit-payment">Forma de pagamento</label>
              <select id="wd-edit-payment" className={fieldClass} value={payment} onChange={(e) => setPayment(e.target.value)}>
                {payments.length === 0 && <option value="">Sem formas cadastradas</option>}
                {payments.map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className={labelClass} htmlFor="wd-edit-desc">Finalidade</label>
            <input id="wd-edit-desc" className={fieldClass} value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>
          <div>
            <label className={labelClass} htmlFor="wd-edit-amount">Valor (R$)</label>
            <input id="wd-edit-amount" type="number" step="0.01" min="0.01" className={fieldClass} value={amount} onChange={(e) => setAmount(e.target.value)} required />
          </div>
          <DialogFooter className="gap-2">
            <button type="button" className={secondaryBtn} onClick={() => onOpenChange(false)}>
              Cancelar
            </button>
            <button type="submit" className={primaryBtn}>
              Salvar alterações
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function StockPurchaseDialog({
  item,
  open,
  onOpenChange,
  paymentMethods,
  onConfirm,
}: {
  item: Item | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  paymentMethods: string[];
  onConfirm: (params: {
    code: string;
    qty: number;
    unitCost: number;
    date: string;
    payment: string;
    syncCash: boolean;
  }) => void;
}) {
  const [date, setDate] = useState(() => todayLocal());
  const [qty, setQty] = useState("1");
  const [unitCost, setUnitCost] = useState("0");
  const [payment, setPayment] = useState(() => paymentMethods[0] ?? "PIX");
  const [syncCash, setSyncCash] = useState(true);

  useEffect(() => {
    if (open && item) {
      setDate(todayLocal());
      setQty(String(Math.max(1, item.min * 2 - item.qty)));
      setUnitCost(String(item.cost));
      setPayment(paymentMethods[0] ?? "PIX");
      setSyncCash(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, item]);

  const effectivePayment = paymentMethods.includes(payment) ? payment : (paymentMethods[0] ?? "PIX");
  const parsedQty = Math.max(0, Number(qty) || 0);
  const parsedCost = Math.max(0, Number(unitCost) || 0);
  const total = parsedQty * parsedCost;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!item) return;
    if (!(parsedQty >= 1 && Number.isInteger(parsedQty))) {
      toast.error("Informe uma quantidade inteira maior que zero.");
      return;
    }
    if (Number.isNaN(parsedCost) || parsedCost < 0) {
      toast.error("O custo unitário não pode ser negativo.");
      return;
    }
    if (syncCash && !effectivePayment) {
      toast.error("Selecione uma forma de pagamento.");
      return;
    }
    onConfirm({
      code: item.code,
      qty: parsedQty,
      unitCost: parsedCost,
      date,
      payment: effectivePayment,
      syncCash,
    });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Registrar compra de estoque</DialogTitle>
          <DialogDescription>
            {item
              ? `Repor "${item.name}" (atual: ${item.qty} un. / mínimo: ${item.min} un.).`
              : "Atualize o estoque e lance a despesa de insumos."}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className={labelClass} htmlFor="buy-date">Data</label>
              <input id="buy-date" type="date" className={fieldClass} value={date} onChange={(e) => setDate(e.target.value)} required />
            </div>
            <div>
              <label className={labelClass} htmlFor="buy-qty">Qtd. comprada</label>
              <input id="buy-qty" type="number" min="1" step="1" className={fieldClass} value={qty} onChange={(e) => setQty(e.target.value)} required />
            </div>
            <div>
              <label className={labelClass} htmlFor="buy-cost">Custo un. (R$)</label>
              <input id="buy-cost" type="number" min="0" step="0.01" className={fieldClass} value={unitCost} onChange={(e) => setUnitCost(e.target.value)} required />
            </div>
          </div>
          <div className="rounded-lg border bg-muted/40 px-3 py-2 text-sm flex items-center justify-between">
            <span className="text-muted-foreground">Total da compra</span>
            <strong className="text-foreground">{brl(total)}</strong>
          </div>
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <Checkbox id="buy-sync-cash" checked={syncCash} onCheckedChange={(c) => setSyncCash(c === true)} />
              <label htmlFor="buy-sync-cash" className="text-sm cursor-pointer">
                Lançar saída em Insumos/Produtos no Fluxo de Caixa
              </label>
            </div>
            {syncCash && (
              <div>
                <label className={labelClass} htmlFor="buy-payment">Forma de pagamento</label>
                <select id="buy-payment" className={fieldClass} value={effectivePayment} onChange={(e) => setPayment(e.target.value)}>
                  {paymentMethods.map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
              </div>
            )}
          </div>
          <DialogFooter className="gap-2">
            <button type="button" className={secondaryBtn} onClick={() => onOpenChange(false)}>
              Cancelar
            </button>
            <button type="submit" className={primaryBtn}>
              Confirmar compra
            </button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
