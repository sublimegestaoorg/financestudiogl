import { describe, it, expect } from "vitest";
import { toCsv } from "@/lib/export";
import {
  DEFAULT_PAYMENT_METHODS,
  addFixedBill,
  addPaymentMethod,
  addStaff,
  addStaffPayout,
  addStockItem,
  availableMonths,
  availableYears,
  budgetSummary,
  buildShoppingListText,
  deleteFixedBill,
  deletePaymentMethod,
  deleteStaff,
  deleteStaffPayout,
  deleteStockItem,
  deleteTransaction,
  entryKindMeta,
  filterIndexedServices,
  filterStock,
  filterTransactions,
  getFixedBills,
  getPaymentMethods,
  getServiceGoal,
  getStaffPayouts,
  getWeekBounds,
  installmentDetails,
  monthly,
  nextStockCode,
  normalizeData,
  parseBatchTransactions,
  partnerDasSummary,
  payFixedBillForMonth,
  recordStockPurchase,
  scopeDataByMonth,
  staffTransferTotals,
  summary,
  todayLocal,
  toggleStaffContract,
  toggleTransactionPaid,
  unpayFixedBillForMonth,
  updatePaymentMethod,
  updateService,
  updateStaff,
  updateStaffPayout,
  updateStockItem,
  updateTransaction,
  updateWithdrawal,
  weeklyCommissionBreakdown,
  type Data,
} from "@/lib/store";

const base: Data = {
  transactions: [],
  stock: [],
  services: [],
  withdrawals: [],
  staff: [],
  safeRate: 0.5,
  paymentMethods: [...DEFAULT_PAYMENT_METHODS],
};

describe("regras financeiras", () => {
  it("registra 6 meses restantes em uma conta a pagar sem multiplicar a despesa", () => {
    const transaction = { id: "parcelada", date: "2026-11-24", type: "Saída" as const, category: "Despesas Fixas", description: "Equipamento", amount: 200, payment: "PIX", status: "Pendente", ...installmentDetails(true, "6") };
    const data = normalizeData({ ...base, transactions: [transaction] });
    expect(data.transactions[0]?.installmentMonthsRemaining).toBe(6);
    expect(summary(data).expenses).toBe(200);
    expect(data.transactions).toHaveLength(1);
  });

  it("registra 3 meses restantes em uma conta a receber sem multiplicar a receita", () => {
    const transaction = { id: "receber", date: "2026-11-24", type: "Entrada" as const, category: "Serviços", description: "Pacote", amount: 150, payment: "PIX", status: "Pendente", ...installmentDetails(true, "3") };
    expect(transaction.installmentMonthsRemaining).toBe(3);
    expect(summary({ ...base, transactions: [transaction] }).revenue).toBe(150);
  });

  it("permite atualizar os meses restantes e remover o parcelamento", () => {
    const transaction = { id: "editar", date: "2026-11-24", type: "Saída" as const, category: "Despesas Fixas", description: "Conta", amount: 100, payment: "PIX", status: "Pendente", ...installmentDetails(true, "6") };
    const data = updateTransaction({ ...base, transactions: [transaction] }, transaction.id, { ...transaction, ...installmentDetails(true, "5") });
    expect(data.transactions[0]?.installmentMonthsRemaining).toBe(5);
    const { installmentMonthsRemaining: _remaining, ...ordinary } = transaction;
    expect(updateTransaction(data, transaction.id, { ...ordinary, ...installmentDetails(false, "5") }).transactions[0]).not.toHaveProperty("installmentMonthsRemaining");
  });

  it("exige meses restantes inteiros e positivos apenas para contas parceladas", () => {
    for (const value of ["", "0", "-1", "1.5", "abc"]) expect(() => installmentDetails(true, value)).toThrow();
    expect(installmentDetails(false, "")).toEqual({});
    expect(installmentDetails(true, "1")).toEqual({ installmentMonthsRemaining: 1 });
  });

  it("teto de pró-labore é 50% do lucro", () => {
    const s = summary({
      ...base,
      transactions: [
        { id: "1", date: "2026-11-01", type: "Entrada", category: "Serviços", description: "", amount: 1000, payment: "", status: "" },
        { id: "2", date: "2026-11-01", type: "Saída", category: "Marketing", description: "", amount: 400, payment: "", status: "" },
      ],
    });
    expect(s.profit).toBe(600);
    expect(s.ceiling).toBe(300);
  });

  it("líquido da funcionária = salário + comissão - adiantamento", () => {
    const s = summary({
      ...base,
      staff: [{ name: "A", role: "", salary: 1800, rate: 0.25, advance: 200 }],
      services: [{ date: "2026-11-01", staff: "A", client: "", service: "", amount: 400, rate: 0.25 }],
    });
    expect(s.team[0]?.net).toBe(1700);
  });

  it("item com estoque atual <= mínimo é crítico", () => {
    expect(summary({ ...base, stock: [{ code: "x", name: "", category: "", min: 5, qty: 5, cost: 1 }] }).critical).toBe(1);
  });
});

describe("CRUD de lançamentos, estoque, funcionários e formas de pagamento", () => {
  it("edita e exclui lançamento no fluxo de caixa", () => {
    const d0: Data = {
      ...base,
      transactions: [
        { id: "TR-001", date: "2026-11-01", type: "Entrada", category: "Serviços", description: "Corte", amount: 120, payment: "PIX", status: "Concluído" },
      ],
    };
    const d1 = updateTransaction(d0, "TR-001", {
      date: "2026-11-02",
      type: "Saída",
      category: "Marketing",
      description: "Anúncio atualizado",
      amount: 250,
      payment: "Cartão Crédito",
      status: "Pago",
    });
    expect(d1.transactions[0]).toEqual({
      id: "TR-001",
      date: "2026-11-02",
      type: "Saída",
      category: "Marketing",
      description: "Anúncio atualizado",
      amount: 250,
      payment: "Cartão Crédito",
      status: "Pago",
    });
    expect(deleteTransaction(d1, "TR-001").transactions).toHaveLength(0);
  });

  it("adiciona, edita e exclui itens do estoque com código automático", () => {
    const d1 = addStockItem(base, { name: "Shampoo 1L", category: "Tratamento Capilar", min: 3, qty: 5, cost: 110 });
    expect(d1.stock[0]?.code).toBe("EST-001");
    expect(nextStockCode(d1.stock)).toBe("EST-002");

    const d2 = updateStockItem(d1, "EST-001", {
      code: "EST-010",
      name: "Shampoo Nutritivo 1L",
      category: "Home Care",
      min: 4,
      qty: 2,
      cost: 130,
    });
    expect(d2.stock[0]).toEqual({
      code: "EST-010",
      name: "Shampoo Nutritivo 1L",
      category: "Home Care",
      min: 4,
      qty: 2,
      cost: 130,
    });
    expect(deleteStockItem(d2, "EST-010").stock).toHaveLength(0);
  });

  it("adiciona, edita (propagando nome para atendimentos) e exclui funcionário", () => {
    const d1 = addStaff(base, { name: "Ana Paula", role: "Esteticista", salary: 2000, rate: 0.2, advance: 100 });
    const dWithService: Data = {
      ...d1,
      services: [{ date: "2026-11-10", staff: "Ana Paula", client: "Maria", service: "Limpeza de pele", amount: 200, rate: 0.2 }],
    };
    const d2 = updateStaff(dWithService, "Ana Paula", {
      name: "Ana Paula Lima",
      role: "Esteticista Sênior",
      salary: 2200,
      rate: 0.25,
      advance: 50,
    });
    expect(d2.staff[0]?.name).toBe("Ana Paula Lima");
    expect(d2.services[0]?.staff).toBe("Ana Paula Lima");
    expect(summary(d2).team[0]?.billed).toBe(200);

    const d3 = deleteStaff(d2, "Ana Paula Lima");
    expect(d3.staff).toHaveLength(0);
    expect(d3.services).toHaveLength(1);
  });

  it("adiciona, renomeia (propagando para lançamentos e retiradas) e exclui formas de pagamento", () => {
    const d0: Data = {
      ...base,
      transactions: [
        { id: "TR-1", date: "2026-11-01", type: "Entrada", category: "Serviços", description: "Escova", amount: 100, payment: "Link de Pagamento", status: "Concluído" },
      ],
      withdrawals: [
        { id: "PL-1", date: "2026-11-02", description: "Retirada", amount: 300, payment: "Link de Pagamento" },
      ],
    };
    const d1 = addPaymentMethod(d0, "Link de Pagamento");
    expect(getPaymentMethods(d1)).toContain("Link de Pagamento");
    // evita duplicado case-insensitive
    expect(getPaymentMethods(addPaymentMethod(d1, "link de pagamento")).length).toBe(getPaymentMethods(d1).length);

    const d2 = updatePaymentMethod(d1, "Link de Pagamento", "Cartão Link 2x");
    expect(getPaymentMethods(d2)).toContain("Cartão Link 2x");
    expect(getPaymentMethods(d2)).not.toContain("Link de Pagamento");
    expect(d2.transactions[0]?.payment).toBe("Cartão Link 2x");
    expect(d2.withdrawals[0]?.payment).toBe("Cartão Link 2x");

    const d3 = deletePaymentMethod(d2, "Cartão Link 2x");
    expect(getPaymentMethods(d3)).not.toContain("Cartão Link 2x");
  });

  it("normaliza dados legados sem paymentMethods preservando formas já utilizadas", () => {
    const legacy = normalizeData({
      transactions: [
        { id: "1", date: "2026-11-01", type: "Entrada", category: "Serviços", description: "Teste", amount: 50, payment: "PicPay", status: "Concluído" },
      ],
      withdrawals: [],
      stock: [],
      services: [],
      staff: [],
      safeRate: 0.5,
    });
    expect(getPaymentMethods(legacy)).toContain("PIX");
    expect(getPaymentMethods(legacy)).toContain("PicPay");
  });

  it("pesquisa e filtra lançamentos por texto sem acento, tipo, categoria, pagamento e período", () => {
    const txs = [
      { id: "1", date: "2026-11-03", type: "Entrada" as const, category: "Serviços", description: "Escova Médio - Bárbara Veiga", amount: 60, payment: "PIX", status: "Concluído" },
      { id: "2", date: "2026-11-05", type: "Saída" as const, category: "Comissão", description: "Comissão Camila", amount: 250, payment: "Transferência", status: "Pago" },
      { id: "3", date: "2026-11-10", type: "Entrada" as const, category: "Venda Produtos", description: "Kit Home Care", amount: 180, payment: "Cartão Crédito", status: "Concluído" },
    ];
    expect(filterTransactions(txs, { query: "barbara" }).map((t) => t.id)).toEqual(["1"]);
    expect(filterTransactions(txs, { query: "comissao" }).map((t) => t.id)).toEqual(["2"]);
    expect(filterTransactions(txs, { type: "Entrada", payment: "PIX" }).map((t) => t.id)).toEqual(["1"]);
    expect(filterTransactions(txs, { category: "Venda Produtos" }).map((t) => t.id)).toEqual(["3"]);
    expect(filterTransactions(txs, { dateFrom: "2026-11-04", dateTo: "2026-11-09" }).map((t) => t.id)).toEqual(["2"]);
  });

  it("filtra por mês/ano e calcula realizado vs pendente", () => {
    const d: Data = {
      ...base,
      serviceGoal: 15000,
      transactions: [
        { id: "1", date: "2025-11-10", type: "Entrada", category: "Serviços", description: "Ano passado", amount: 500, payment: "PIX", status: "Concluído" },
        { id: "2", date: "2026-11-03", type: "Entrada", category: "Serviços", description: "Pago", amount: 300, payment: "PIX", status: "Concluído" },
        { id: "3", date: "2026-11-05", type: "Entrada", category: "Serviços", description: "A receber", amount: 120, payment: "PIX", status: "Pendente", installmentMonthsRemaining: 2 },
        { id: "4", date: "2026-11-06", type: "Saída", category: "Despesas Fixas", description: "A pagar", amount: 80, payment: "Boleto", status: "Pendente" },
        { id: "5", date: "2026-11-07", type: "Saída", category: "Marketing", description: "Cancelado", amount: 999, payment: "PIX", status: "Cancelado" },
      ],
    };
    expect(getServiceGoal(d)).toBe(15000);
    expect(availableMonths(d)).toEqual(["2026-11", "2025-11"]);
    expect(availableYears(d)).toEqual(["2026", "2025"]);

    const nov26 = scopeDataByMonth(d, "2026-11");
    const s = summary(nov26);
    expect(s.revenue).toBe(420);
    expect(s.realizedRevenue).toBe(300);
    expect(s.pendingIn).toBe(120);
    expect(s.expenses).toBe(80);
    expect(s.realizedExpenses).toBe(0);
    expect(s.pendingOut).toBe(80);
    expect(s.pendingCount).toBe(2);

    expect(monthly(d, "2026")[10]?.inc).toBe(420);
    expect(monthly(d, "2025")[10]?.inc).toBe(500);

    expect(filterTransactions(nov26.transactions, { status: "Pendente" })).toHaveLength(2);
    expect(filterTransactions(nov26.transactions, { onlyInstallments: true }).map((t) => t.id)).toEqual(["3"]);

    const toggled = toggleTransactionPaid(nov26, "4");
    expect(toggled.transactions.find((t) => t.id === "4")?.status).toBe("Pago");
  });

  it("edita atendimento, edita retirada, filtra estoque e gera lista de compras", () => {
    const d0: Data = {
      ...base,
      services: [{ date: "2026-11-03", staff: "Camila", client: "Ana", service: "Escova", amount: 80, rate: 0.25 }],
      withdrawals: [{ id: "PL-1", date: "2026-11-05", description: "Quinzenal", amount: 300, payment: "PIX" }],
      stock: [
        { code: "EST-001", name: "Coloração Wella", category: "Colorimetria", min: 5, qty: 2, cost: 40 },
        { code: "EST-002", name: "Gel Vòlia", category: "Nail Care", min: 4, qty: 10, cost: 60 },
      ],
    };
    const d1 = updateService(d0, 0, { date: "2026-11-04", staff: "Camila", client: "Ana", service: "Escova + Hidratação", amount: 140, rate: 0.3 });
    expect(d1.services[0]?.amount).toBe(140);
    expect(d1.services[0]?.rate).toBe(0.3);

    const d2 = updateWithdrawal(d1, "PL-1", { date: "2026-11-06", description: "Atualizada", amount: 450, payment: "Dinheiro" });
    expect(d2.withdrawals[0]?.amount).toBe(450);
    expect(d2.withdrawals[0]?.payment).toBe("Dinheiro");

    expect(filterStock(d2.stock, { query: "coloracao" }).map((i) => i.code)).toEqual(["EST-001"]);
    expect(filterStock(d2.stock, { onlyCritical: true }).map((i) => i.code)).toEqual(["EST-001"]);
    const shopping = buildShoppingListText(d2.stock);
    expect(shopping).toContain("Coloração Wella");
    expect(shopping).toContain("comprar 8 un.");
  });

  it("interpreta importação em lote de blocos e linhas separadas por ponto e vírgula", () => {
    const raw = `descriçao Atendimento: Escova Médio - Margareth Santos de Souza
Serviços
via PIX
+ R$ 60,00
-------
descriçao Atendimento: Tratamentos Wella - Daiane Farias
Serviços
via Cartão Crédito
+ R$ 150,00`;

    const parsed = parseBatchTransactions(raw, {
      date: "2026-11-03",
      type: "Entrada",
      category: "Serviços",
      payment: "PIX",
      status: "Concluído",
      categories: ["Serviços", "Venda Produtos", "Comissão"],
      paymentMethods: [...DEFAULT_PAYMENT_METHODS],
    });
    expect(parsed).toHaveLength(2);
    expect(parsed[0]).toMatchObject({
      date: "2026-11-03",
      type: "Entrada",
      category: "Serviços",
      description: "Atendimento: Escova Médio - Margareth Santos de Souza",
      amount: 60,
      payment: "PIX",
    });
    expect(parsed[1]).toMatchObject({
      amount: 150,
      payment: "Cartão Crédito",
    });

    const csvParsed = parseBatchTransactions("Compra luvas; -85,50; Dinheiro; 04/11/2026", {
      date: "2026-11-03",
      type: "Entrada",
      category: "Insumos/Produtos",
      payment: "PIX",
      status: "Concluído",
      categories: ["Serviços", "Insumos/Produtos"],
      paymentMethods: [...DEFAULT_PAYMENT_METHODS],
    });
    expect(csvParsed[0]).toMatchObject({
      date: "2026-11-04",
      type: "Saída",
      amount: 85.5,
      payment: "Dinheiro",
    });

    const inlineNoSymbol = parseBatchTransactions("Escova Maria - 80,00", {
      date: "2026-11-03",
      type: "Entrada",
      category: "Serviços",
      payment: "PIX",
      status: "Concluído",
      categories: ["Serviços"],
      paymentMethods: [...DEFAULT_PAYMENT_METHODS],
    });
    expect(inlineNoSymbol[0]).toMatchObject({
      description: "Escova Maria",
      amount: 80,
    });
  });

  it("registra compra de estoque atualizando quantidade, custo e lançando saída no caixa", () => {
    const d0: Data = {
      ...base,
      stock: [{ code: "EST-001", name: "Coloração Wella", category: "Colorimetria", min: 5, qty: 2, cost: 40 }],
    };
    const d1 = recordStockPurchase(d0, {
      code: "EST-001",
      qty: 6,
      unitCost: 45,
      date: "2026-11-24",
      payment: "PIX",
      syncCash: true,
    });
    expect(d1.stock[0]?.qty).toBe(8);
    expect(d1.stock[0]?.cost).toBe(45);
    expect(d1.transactions).toHaveLength(1);
    expect(d1.transactions[0]).toMatchObject({
      type: "Saída",
      category: "Insumos/Produtos",
      amount: 270,
      payment: "PIX",
      status: "Pago",
    });

    const d2 = recordStockPurchase(d1, {
      code: "EST-001",
      qty: 2,
      unitCost: 45,
      date: "2026-11-24",
      payment: "PIX",
      syncCash: false,
    });
    expect(d2.stock[0]?.qty).toBe(10);
    expect(d2.transactions).toHaveLength(1);
  });

  it("formata data local corretamente, zera teto de pró-labore em prejuízo e gera CSV com BOM", () => {
    expect(todayLocal(new Date(2026, 10, 23, 23, 45, 0))).toBe("2026-11-23");

    const loss = summary({
      ...base,
      transactions: [
        { id: "1", date: "2026-11-01", type: "Saída", category: "Despesas Fixas", description: "Aluguel", amount: 500, payment: "PIX", status: "Pago" },
      ],
    });
    expect(loss.profit).toBe(-500);
    expect(loss.ceiling).toBe(0);

    const csv = toCsv(["Descrição", "Valor"], [['Kit "Luxo"; 1L', "120,00"]]);
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain('"Kit ""Luxo""; 1L";120,00');
  });

  it("filtra atendimentos por profissional/texto, calcula repasse semanal e gerencia pagamentos de comissão e salário", () => {
    const wb = getWeekBounds("2026-11-18"); // quarta-feira -> 16/11 a 22/11/2026
    expect(wb).toEqual({ start: "2026-11-16", end: "2026-11-22", label: "16/11 a 22/11/2026" });

    const d0: Data = {
      ...base,
      staff: [
        { name: "Camila Silva", role: "Cabeleireira", salary: 1800, rate: 0.25, advance: 200 },
        { name: "Larissa Santos", role: "Manicure", salary: 1500, rate: 0.3, advance: 0 },
      ],
      services: [
        { date: "2026-11-17", staff: "Camila Silva", client: "Bárbara", service: "Mechas", amount: 400, rate: 0.25 },
        { date: "2026-11-19", staff: "Camila Silva", client: "Patrícia", service: "Escova", amount: 200, rate: 0.25 },
        { date: "2026-11-18", staff: "Larissa Santos", client: "Beatriz", service: "Alongamento", amount: 200, rate: 0.3 },
      ],
    };

    const filtered = filterIndexedServices(d0.services, { query: "barbara", staff: "Camila Silva" });
    expect(filtered).toHaveLength(1);
    expect(filtered[0]?.index).toBe(0);

    // Antes do pagamento: Camila tem R$ 150 de comissão pendente na semana 16/11 a 22/11
    const weekBefore = weeklyCommissionBreakdown(d0.services, getStaffPayouts(d0), "Camila Silva");
    expect(weekBefore).toHaveLength(1);
    expect(weekBefore[0]).toMatchObject({ commission: 150, paid: 0, remaining: 150, status: "Pendente" });

    // Registra pagamento semanal de comissão com lançamento no caixa
    const d1 = addStaffPayout(
      d0,
      {
        date: "2026-11-21",
        staff: "Camila Silva",
        kind: "Comissão",
        periodType: "Semana",
        periodLabel: wb.label,
        periodStart: wb.start,
        periodEnd: wb.end,
        amount: 150,
        payment: "PIX",
      },
      true,
    );
    expect(getStaffPayouts(d1)).toHaveLength(1);
    expect(d1.transactions).toHaveLength(1);
    expect(d1.transactions[0]).toMatchObject({ type: "Saída", category: "Comissão", amount: 150 });

    const weekAfter = weeklyCommissionBreakdown(d1.services, getStaffPayouts(d1), "Camila Silva");
    expect(weekAfter[0]).toMatchObject({ commission: 150, paid: 150, remaining: 0, status: "Pago" });

    // Total a repassar de Camila no período: net = 1800 + 150 - 200 = 1750; já pago = 150; falta = 1600
    const transfer = staffTransferTotals("Camila Silva", 1750, getStaffPayouts(d1));
    expect(transfer.paidTotal).toBe(150);
    expect(transfer.remaining).toBe(1600);

    // Renomear profissional propaga para pagamentos registrados
    const payoutId = getStaffPayouts(d1)[0]?.id ?? "";
    const d2 = updateStaff(d1, "Camila Silva", { name: "Camila Souza", role: "Cabeleireira", salary: 1800, rate: 0.25, advance: 200 });
    expect(getStaffPayouts(d2)[0]?.staff).toBe("Camila Souza");

    // Editar e excluir pagamento
    const d3 = updateStaffPayout(d2, payoutId, {
      date: "2026-11-22",
      staff: "Camila Souza",
      kind: "Salário",
      periodType: "Mês",
      periodLabel: "Novembro/2026",
      periodStart: "2026-11-01",
      periodEnd: "2026-11-30",
      amount: 1600,
      payment: "PIX",
    });
    expect(getStaffPayouts(d3)[0]).toMatchObject({ kind: "Salário", periodType: "Mês", amount: 1600 });
    expect(getStaffPayouts(deleteStaffPayout(d3, payoutId))).toHaveLength(0);
  });

  it("reproduz os cálculos exatos da planilha ME/Simples Nacional (Orçamento, 30%/70%, Salão-Parceiro e Contas Fixas)", () => {
    const mk = (id: string, date: string, entryKind: Parameters<typeof entryKindMeta>[0], description: string, amount: number) => {
      const m = entryKindMeta(entryKind);
      return {
        id,
        date,
        type: m.type,
        category: m.category,
        description,
        amount,
        payment: "PIX",
        status: m.type === "Saída" ? "Pago" : "Concluído",
        account: "Stone / Ton",
        entryKind,
        hasInvoice: m.defaultInvoice,
      };
    };

    const d: Data = normalizeData({
      ...base,
      transactions: [
        mk("1", "2027-01-04", "Entrada - Cliente/Maquininha", "Atendimentos do dia", 1450),
        mk("2", "2027-01-05", "Saída - Conta Fixa do Salão", "Aluguel", 1000),
        mk("3", "2027-01-05", "Saída - Pró-labore / INSS Geisa", "Pró-labore mensal", 1621),
        mk("4", "2027-01-06", "Saída - Repasse Parceira", "Repasse semanal", 750),
        mk("5", "2027-01-08", "Saída - Conta Fixa do Salão", "Luz Light", 400),
        mk("6", "2027-01-10", "Saída - Compra de Produtos (NF-e)", "Alfa Hair", 850),
        mk("7", "2027-01-15", "Reserva - Guardar no Baú/CDB", "Reserva 30%", 2134.2),
        mk("8", "2027-01-20", "Saída - Imposto/Taxa Maquininha", "Guia DAS", 840),
        mk("9", "2027-01-20", "Retirada - Lucro Livre para Geisa PF", "Lucro Livre 70%", 4979.8),
      ],
      staff: [
        { name: "Agatha", role: "Parceira", salary: 0, rate: 0.6, advance: 0, contractStatus: "Pendente" },
        { name: "Lauane", role: "Parceira", salary: 0, rate: 0.6, advance: 0, contractStatus: "Pendente" },
        { name: "Luthiely", role: "Parceira", salary: 0, rate: 0.6, advance: 0, contractStatus: "Pendente" },
      ],
      services: [
        { date: "2027-01-10", staff: "Agatha", client: "C1", service: "S1", amount: 2000, rate: 0.6 },
        { date: "2027-01-10", staff: "Lauane", client: "C2", service: "S2", amount: 1500, rate: 0.6 },
        { date: "2027-01-10", staff: "Luthiely", client: "C3", service: "S3", amount: 1500, rate: 0.6 },
      ],
    });

    // Aba 1: Orçamento Ideal vs Realizado (Reserva e Lucro Livre não entram em despesas operacionais)
    const b = budgetSummary(d);
    expect(b.netTarget).toBe(7114);
    expect(b.netActual).toBe(-4011);
    expect(b.reserve.target).toBeCloseTo(2134.2, 2);
    expect(b.reserve.actual).toBeCloseTo(2134.2, 2);
    expect(b.profitDist.target).toBeCloseTo(4979.8, 2);
    expect(b.profitDist.actual).toBeCloseTo(4979.8, 2);
    expect(summary(d).revenue).toBe(1450);
    expect(summary(d).expenses).toBe(5461);

    // Aba 2: Filtros por Conta e NF-e
    expect(filterTransactions(d.transactions, { account: "Stone / Ton", hasInvoice: "Sim (NF-e / Recibo)" })).toHaveLength(6);

    // Aba 3: Calculadora Salão-Parceiro (Lei 13.352/2016)
    const das = partnerDasSummary(d);
    expect(das.totalProduced).toBe(5000);
    expect(das.totalPartnerShare).toBe(3000);
    expect(das.totalSalonShare).toBe(2000);
    expect(das.signedAbatement).toBe(0);
    const dSigned = toggleStaffContract(d, "Agatha");
    expect(partnerDasSummary(dSigned).signedAbatement).toBe(1200);

    // Aba 3: Checklist de Contas Fixas
    const dWithBill = addFixedBill(dSigned, {
      name: "Seguro Espaço",
      dueDay: 18,
      expectedAmount: 180,
      notes: "Mensal",
      entryKind: "Saída - Conta Fixa do Salão",
      defaultAccount: "Stone / Ton",
      defaultInvoice: "Sim (NF-e / Recibo)",
    });
    const addedBill = getFixedBills(dWithBill).find((x) => x.name === "Seguro Espaço");
    expect(addedBill).toBeDefined();
    const dPaid = payFixedBillForMonth(dWithBill, {
      billId: addedBill?.id ?? "",
      yearMonth: "2027-01",
      amount: 180,
      date: "2027-01-18",
      account: "Stone / Ton",
      payment: "PIX",
      hasInvoice: "Sim (NF-e / Recibo)",
      syncCash: true,
    });
    expect(getFixedBills(dPaid).find((x) => x.id === addedBill?.id)?.paymentsByMonth?.["2027-01"]?.amount).toBe(180);
    expect(dPaid.transactions).toHaveLength(10);
    const dUnpaid = unpayFixedBillForMonth(dPaid, addedBill?.id ?? "", "2027-01");
    expect(getFixedBills(dUnpaid).find((x) => x.id === addedBill?.id)?.paymentsByMonth?.["2027-01"]).toBeUndefined();
    expect(getFixedBills(deleteFixedBill(dUnpaid, addedBill?.id ?? "")).some((x) => x.name === "Seguro Espaço")).toBe(false);
  });
});
