import { AlertTriangle, CheckCircle2, FileCheck2 } from "lucide-react";
import { toast } from "sonner";
import {
  brl,
  partnerDasSummary,
  pct,
  toggleStaffContract,
  type Data,
} from "@/lib/store";

export function PartnerDasCalculator({
  scoped,
  setData,
  selectedStaff,
}: {
  scoped: Data;
  setData: (f: (d: Data) => Data) => void;
  selectedStaff: string;
}) {
  const das = partnerDasSummary(scoped);
  const rows =
    selectedStaff === "Todos" ? das.rows : das.rows.filter((r) => r.name === selectedStaff);

  return (
    <section className="rounded-xl border bg-card p-5 mb-8 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <FileCheck2 className="h-5 w-5 text-primary" />
            <h3 className="text-2xl font-semibold">
              Calculadora Lei do Salão-Parceiro (Base DAS)
            </h3>
          </div>
          <p className="text-sm text-muted-foreground mt-0.5">
            Separa automaticamente a cota-parte da parceira e a parte do salão que compõe a base do Simples Nacional ({pct(das.dasRate)}).
          </p>
        </div>
        <div className="text-right text-xs">
          <div className="text-muted-foreground">Abatimento potencial na base DAS</div>
          <div className="text-lg font-semibold text-success">{brl(das.totalPartnerShare)}</div>
          <div className="text-muted-foreground">
            Economia estimada de DAS: <strong className="text-foreground">{brl(das.potentialDasSaved)}</strong>
          </div>
        </div>
      </div>

      {das.pendingContracts > 0 && (
        <div className="rounded-lg border border-amber-300/60 bg-amber-50/70 dark:bg-amber-950/30 dark:border-amber-800 px-3.5 py-2.5 text-xs flex items-center gap-2 text-amber-900 dark:text-amber-200">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>
            <strong>{das.pendingContracts} profissional(is)</strong> com contrato Salão-Parceiro pendente. Com o contrato assinado, o contador pode abater a cota-parte diretamente da base do DAS (Lei 13.352/2016).
          </span>
        </div>
      )}

      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhuma profissional cadastrada.</p>
      ) : (
        <div className="rounded-lg border overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted text-muted-foreground">
              <tr>
                <th className="px-3 py-2 text-left font-medium">Profissional Parceira</th>
                <th className="px-3 py-2 text-right font-medium whitespace-nowrap">Produzido no Período</th>
                <th className="px-3 py-2 text-right font-medium whitespace-nowrap">% Parceira</th>
                <th className="px-3 py-2 text-right font-medium whitespace-nowrap">Valor a Pagar (Parceira)</th>
                <th className="px-3 py-2 text-right font-medium whitespace-nowrap">Parte do Salão (Base DAS)</th>
                <th className="px-3 py-2 text-right font-medium whitespace-nowrap">Contrato Assinado?</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const signed = r.contractStatus === "Assinado";
                return (
                  <tr key={r.name} className="border-t">
                    <td className="px-3 py-2 font-medium whitespace-nowrap">{r.name}</td>
                    <td className="px-3 py-2 text-right whitespace-nowrap">{brl(r.produced)}</td>
                    <td className="px-3 py-2 text-right whitespace-nowrap text-muted-foreground">{pct(r.rate)}</td>
                    <td className="px-3 py-2 text-right whitespace-nowrap font-semibold text-primary">{brl(r.partnerShare)}</td>
                    <td className="px-3 py-2 text-right whitespace-nowrap">{brl(r.salonShare)}</td>
                    <td className="px-3 py-2 text-right whitespace-nowrap">
                      <button
                        type="button"
                        title="Clique para alternar o status do contrato"
                        onClick={() => {
                          setData((d) => toggleStaffContract(d, r.name));
                          toast.success(
                            signed
                              ? `Contrato de ${r.name} marcado como Pendente.`
                              : `Contrato de ${r.name} marcado como Assinado!`,
                          );
                        }}
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium cursor-pointer hover:opacity-80 ${
                          signed
                            ? "bg-success/15 text-success"
                            : "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                        }`}
                      >
                        {signed && <CheckCircle2 className="h-3 w-3" />}
                        {r.contractStatus}
                      </button>
                    </td>
                  </tr>
                );
              })}
              {selectedStaff === "Todos" && (
                <tr className="border-t-2 bg-secondary/50 font-semibold">
                  <td className="px-3 py-2.5">TOTAL PARCEIRAS</td>
                  <td className="px-3 py-2.5 text-right whitespace-nowrap">{brl(das.totalProduced)}</td>
                  <td className="px-3 py-2.5 text-right whitespace-nowrap">
                    {pct(das.totalProduced > 0 ? das.totalPartnerShare / das.totalProduced : 0)}
                  </td>
                  <td className="px-3 py-2.5 text-right whitespace-nowrap text-primary">{brl(das.totalPartnerShare)}</td>
                  <td className="px-3 py-2.5 text-right whitespace-nowrap">{brl(das.totalSalonShare)}</td>
                  <td className="px-3 py-2.5 text-right whitespace-nowrap text-xs text-success">
                    Abate {brl(das.signedAbatement)} com contrato
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
