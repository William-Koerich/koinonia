"use client";

import { MinusIcon, PlusIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatarMoeda } from "@/lib/format";
import {
  descreverIngressos,
  MAX_INGRESSOS,
  totalIngressos,
  valorIngressos,
  type FaixasIdade,
  type Ingressos,
} from "@/lib/ingressos";

/**
 * Quantidade de ingressos da inscrição: inteira, meia e não pagante (só as
 * que o evento tem). Em evento gratuito, só o número de pessoas.
 */
export function IngressosSeletor({
  valor,
  faixas,
  value,
  onChange,
}: {
  valor: number | null;
  faixas: FaixasIdade;
  value: Ingressos;
  onChange: (v: Ingressos) => void;
}) {
  const total = totalIngressos(value);
  const linhas: { campo: keyof Ingressos; rotulo: string; detalhe: string }[] =
    valor === null
      ? [{ campo: "inteira", rotulo: "Pessoas", detalhe: "Contando você" }]
      : [
          {
            campo: "inteira",
            rotulo: "Inteira",
            detalhe: formatarMoeda(valor) + (faixas.meiaAte !== null || faixas.gratisAte !== null ? " · adultos" : ""),
          },
          ...(faixas.meiaAte !== null
            ? [
                {
                  campo: "meia" as const,
                  rotulo: "Meia entrada",
                  detalhe: `${formatarMoeda(Math.round((valor / 2) * 100) / 100)} · até ${faixas.meiaAte} anos`,
                },
              ]
            : []),
          ...(faixas.gratisAte !== null
            ? [
                {
                  campo: "gratis" as const,
                  rotulo: "Não pagante",
                  detalhe: `Grátis · até ${faixas.gratisAte} ${faixas.gratisAte === 1 ? "ano" : "anos"}`,
                },
              ]
            : []),
        ];
  const valorTotal = valorIngressos(valor, value);

  return (
    <div className="space-y-3">
      <ul className="divide-y rounded-lg border">
        {linhas.map((l) => {
          const qtd = value[l.campo];
          return (
            <li key={l.campo} className="flex items-center justify-between gap-3 px-3 py-2">
              <div>
                <p className="text-sm font-medium">{l.rotulo}</p>
                <p className="text-xs text-muted-foreground">{l.detalhe}</p>
              </div>
              <div className="flex items-center rounded-lg border">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`Menos ${l.rotulo.toLowerCase()}`}
                  disabled={qtd <= 0 || total <= 1}
                  onClick={() => onChange({ ...value, [l.campo]: qtd - 1 })}
                >
                  <MinusIcon />
                </Button>
                <span className="w-8 text-center font-medium tabular-nums" aria-live="polite">
                  {qtd}
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`Mais ${l.rotulo.toLowerCase()}`}
                  disabled={total >= MAX_INGRESSOS}
                  onClick={() => onChange({ ...value, [l.campo]: qtd + 1 })}
                >
                  <PlusIcon />
                </Button>
              </div>
            </li>
          );
        })}
      </ul>
      <p className="text-sm">
        {descreverIngressos(value, valor === null)}
        {valorTotal !== null && (
          <>
            {" · "}
            <span className="font-semibold">{valorTotal > 0 ? formatarMoeda(valorTotal) : "sem pagamento"}</span>
          </>
        )}
      </p>
    </div>
  );
}
