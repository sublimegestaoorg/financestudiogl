import { describe, expect, it } from "vitest";
import {
  DEFAULT_ACCOUNTS,
  DEFAULT_PAYMENT_METHODS,
  type Staff,
  type Tx,
} from "@/lib/store";
import {
  parseStatement,
  statementItemsToTransactions,
  summarizeStatement,
} from "@/lib/statement-parser";

const staff: Staff[] = [
  { name: "Agatha", role: "Profissional Parceira", salary: 0, rate: 0.6, advance: 0, isPartner: true },
  { name: "Lauane", role: "Profissional Parceira", salary: 0, rate: 0.6, advance: 0, isPartner: true },
];

const existing: Tx[] = [
  {
    id: "TR-001",
    date: "2026-11-03",
    type: "Entrada",
    category: "Serviços",
    description: "Pix recebido — Maria Silva",
    amount: 150,
    payment: "PIX",
    status: "Concluído",
  },
];

describe("statement-parser (Inter, Stone, Ton, OFX)", () => {
  it("parses Banco Inter CSV with metadata header, auto-classifies ME groups and flags duplicates", () => {
    const interCsv = [
      "Extrato Conta Corrente",
      "Conta ;12345678-9",
      "Período ;01/11/2026 a 30/11/2026",
      "Saldo: ;2.500,00",
      "",
      "Data Lançamento;Histórico;Descrição;Valor;Saldo",
      "03/11/2026;Pix recebido;Maria Silva;150,00;2.650,00",
      "04/11/2026;Pix recebido;Carla Mendes;320,00;2.970,00",
      "05/11/2026;Pagamento efetuado;Enel Energia;-280,50;2.689,50",
      "06/11/2026;Pix enviado;Agatha Santos;-180,00;2.509,50",
      "07/11/2026;Pagamento boleto;DAS Simples Nacional;-450,00;2.059,50",
      "08/11/2026;Compra no débito;Distribuidora Wella Cosmeticos;-520,00;1.539,50",
      "09/11/2026;Aplicação;Meu Porquinho CDB;-300,00;1.239,50",
    ].join("\n");

    const parsed = parseStatement(interCsv, {
      source: "auto",
      accounts: DEFAULT_ACCOUNTS,
      paymentMethods: DEFAULT_PAYMENT_METHODS,
      staff,
      existingTransactions: existing,
    });

    expect(parsed.detectedSource).toBe("inter");
    expect(parsed.detectedFormat).toBe("csv");
    expect(parsed.suggestedAccount).toBe("Banco Inter");
    expect(parsed.items).toHaveLength(7);

    // Item 0 matches existing TR-001 (2026-11-03, 150, Entrada)
    expect(parsed.items[0]?.isDuplicate).toBe(true);
    expect(parsed.items[0]?.selected).toBe(false);

    // Item 1: Carla Mendes -> Entrada
    expect(parsed.items[1]?.entryKind).toBe("Entrada - Cliente/Maquininha");
    expect(parsed.items[1]?.payment).toBe("PIX");

    // Item 2: Enel -> Conta Fixa
    expect(parsed.items[2]?.entryKind).toBe("Saída - Conta Fixa do Salão");

    // Item 3: Agatha -> Repasse Parceira
    expect(parsed.items[3]?.entryKind).toBe("Saída - Repasse Parceira");

    // Item 4: DAS -> Imposto/Taxa
    expect(parsed.items[4]?.entryKind).toBe("Saída - Imposto/Taxa Maquininha");

    // Item 5: Wella -> Compra de Produtos
    expect(parsed.items[5]?.entryKind).toBe("Saída - Compra de Produtos (NF-e)");

    // Item 6: CDB -> Reserva
    expect(parsed.items[6]?.entryKind).toBe("Reserva - Guardar no Baú/CDB");

    const sum = summarizeStatement(parsed.items, true);
    expect(sum.selectedCount).toBe(6);
    expect(sum.duplicateCount).toBe(1);
    expect(sum.totalIn).toBe(320);
    expect(sum.totalOut).toBe(1430.5);
    expect(sum.totalReserve).toBe(300);
    expect(sum.netBalance).toBe(-1110.5);
  });

  it("parses Stone sales CSV, skips canceled sales, and splits MDR fees when enabled", () => {
    const stoneCsv = [
      "DATA DA VENDA;PRODUTO;BANDEIRA;PARCELAS;VALOR BRUTO;DESCONTO DE MDR;VALOR LIQUIDO;STATUS",
      "10/11/2026;Crédito;Mastercard;3;300,00;-15,00;285,00;Aprovada",
      "10/11/2026;Débito;Visa;1;100,00;-1,99;98,01;Aprovada",
      "10/11/2026;Crédito;Elo;2;200,00;-10,00;190,00;Cancelada",
    ].join("\n");

    const parsed = parseStatement(stoneCsv, {
      source: "auto",
      accounts: DEFAULT_ACCOUNTS,
      paymentMethods: DEFAULT_PAYMENT_METHODS,
      staff,
      existingTransactions: [],
    });

    expect(parsed.detectedSource).toBe("stone");
    expect(parsed.skippedCanceled).toBe(1);
    expect(parsed.items).toHaveLength(2);
    expect(parsed.items[0]?.amount).toBe(300);
    expect(parsed.items[0]?.feeAmount).toBe(15);
    expect(parsed.items[0]?.netAmount).toBe(285);

    const sumSplit = summarizeStatement(parsed.items, true);
    expect(sumSplit.totalIn).toBe(400);
    expect(sumSplit.totalOut).toBe(16.99);
    expect(sumSplit.totalFees).toBe(16.99);
    expect(sumSplit.netBalance).toBe(383.01);

    const txsSplit = statementItemsToTransactions(parsed.items, { splitFees: true });
    expect(txsSplit).toHaveLength(4); // 2 gross entries + 2 fee entries

    const txsNet = statementItemsToTransactions(parsed.items, { splitFees: false });
    expect(txsNet).toHaveLength(2);
    expect(txsNet[0]?.amount).toBe(285);
    expect(txsNet[1]?.amount).toBe(98.01);
  });

  it("parses Ton CSV and detects Stone / Ton account", () => {
    const tonCsv = [
      "Data;Meio de Pagamento;Bandeira;Parcelas;Valor Bruto;Taxa;Valor Líquido;Status",
      "12/11/2026;Crédito;Visa;2;250,00;12,50;237,50;Aprovada",
      "12/11/2026;PIX;;1;80,00;0,00;80,00;Aprovada",
    ].join("\n");

    const parsed = parseStatement(tonCsv, {
      source: "ton",
      accounts: DEFAULT_ACCOUNTS,
      paymentMethods: DEFAULT_PAYMENT_METHODS,
      staff,
      existingTransactions: [],
    });

    expect(parsed.detectedSource).toBe("ton");
    expect(parsed.suggestedAccount).toBe("Stone / Ton");
    expect(parsed.items).toHaveLength(2);
    expect(parsed.items[0]?.payment).toBe("Cartão Crédito");
    expect(parsed.items[1]?.payment).toBe("PIX");
  });

  it("parses OFX statement from Banco Inter (BANKID 077)", () => {
    const ofx = `
<OFX>
  <BANKMSGSRSV1>
    <STMTTRNRS>
      <STMTRS>
        <BANKACCTFROM>
          <BANKID>077</BANKID>
        </BANKACCTFROM>
        <BANKTRANLIST>
          <STMTTRN>
            <TRNTYPE>CREDIT
            <DTPOSTED>20261115100000[-3:BRT]
            <TRNAMT>220.00
            <MEMO>PIX RECEBIDO ANA PAULA
          </STMTTRN>
          <STMTTRN>
            <TRNTYPE>DEBIT
            <DTPOSTED>20261116100000[-3:BRT]
            <TRNAMT>-1000.00
            <MEMO>PAGAMENTO ALUGUEL ESTUDIO
          </STMTTRN>
        </BANKTRANLIST>
      </STMTRS>
    </STMTTRNRS>
  </BANKMSGSRSV1>
</OFX>`;

    const parsed = parseStatement(ofx, {
      source: "auto",
      accounts: DEFAULT_ACCOUNTS,
      paymentMethods: DEFAULT_PAYMENT_METHODS,
      staff,
      existingTransactions: [],
    });

    expect(parsed.detectedFormat).toBe("ofx");
    expect(parsed.detectedSource).toBe("inter");
    expect(parsed.items).toHaveLength(2);
    expect(parsed.items[0]?.date).toBe("2026-11-15");
    expect(parsed.items[0]?.amount).toBe(220);
    expect(parsed.items[1]?.entryKind).toBe("Saída - Conta Fixa do Salão");
  });
});
