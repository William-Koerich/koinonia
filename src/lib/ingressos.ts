import { formatarMoeda, hojeISO } from "@/lib/format";

/**
 * Ingressos de uma inscrição (o membro inscreve a família toda). Espelha
 * koinonia_evento_valor_inscricao() no banco: meia = metade do valor,
 * arredondada em centavos; não pagante não paga.
 */
export type Ingressos = { inteira: number; meia: number; gratis: number };

/** Faixas de idade do evento pago (null = o evento não tem essa opção) */
export type FaixasIdade = { gratisAte: number | null; meiaAte: number | null };

export const MAX_INGRESSOS = 20;

/** Data limite vencida (ela vale até o fim do dia, em Brasília); sem data = aberto */
export function prazoVencido(inscricoesAte: string | null) {
  return inscricoesAte !== null && hojeISO() > inscricoesAte;
}

export function totalIngressos(i: Ingressos) {
  return i.inteira + i.meia + i.gratis;
}

/** Valor da inscrição; null = evento gratuito */
export function valorIngressos(valor: number | null, i: Ingressos): number | null {
  if (valor === null) return null;
  return valor * i.inteira + Math.round((valor / 2) * 100) / 100 * i.meia;
}

/** "2 inteiras, 1 meia e 1 não pagante" (evento gratuito: "3 pessoas") */
export function descreverIngressos(i: Ingressos, gratuito = false): string {
  if (gratuito) {
    const n = totalIngressos(i);
    return `${n} ${n === 1 ? "pessoa" : "pessoas"}`;
  }
  const partes = [
    i.inteira && `${i.inteira} ${i.inteira === 1 ? "inteira" : "inteiras"}`,
    i.meia && `${i.meia} ${i.meia === 1 ? "meia" : "meias"}`,
    i.gratis && `${i.gratis} não ${i.gratis === 1 ? "pagante" : "pagantes"}`,
  ].filter(Boolean) as string[];
  return partes.length > 1 ? `${partes.slice(0, -1).join(", ")} e ${partes.at(-1)}` : (partes[0] ?? "");
}

/** "Até 5 anos não paga · até 12 anos paga meia (R$ 25,00)" */
export function descreverFaixas(valor: number | null, f: FaixasIdade): string | null {
  if (valor === null) return null;
  const partes = [
    f.gratisAte !== null && `até ${f.gratisAte} ${f.gratisAte === 1 ? "ano" : "anos"} não paga`,
    f.meiaAte !== null &&
      `até ${f.meiaAte} anos paga meia (${formatarMoeda(Math.round((valor / 2) * 100) / 100)})`,
  ].filter(Boolean) as string[];
  if (!partes.length) return null;
  const texto = partes.join(" · ");
  return texto[0].toUpperCase() + texto.slice(1);
}
