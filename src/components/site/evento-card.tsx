import { CalendarIcon, ClockIcon, MapPinIcon, UserIcon } from "lucide-react";
import Image from "next/image";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import type { EventoPublico } from "@/lib/data/site";
import { descreverFaixas, prazoVencido } from "@/lib/ingressos";
import { urlDoStorage } from "@/lib/storage";
import { formatarData, formatarDataLonga, formatarHora, formatarValorEvento } from "@/lib/format";
import type { Enums } from "@/lib/types";
import { cn } from "@/lib/utils";

export const PUBLICO_LABEL: Record<Enums<"koinonia_publico_evento">, string> = {
  homens: "Homens",
  mulheres: "Mulheres",
  todos: "Todos",
};

function quando(inicio: string, fim: string): string {
  const diaInicio = formatarDataLonga(inicio);
  const diaFim = formatarDataLonga(fim);
  return diaInicio === diaFim
    ? `${diaInicio}, ${formatarHora(inicio)} às ${formatarHora(fim)}`
    : `${diaInicio}, ${formatarHora(inicio)} até ${diaFim}, ${formatarHora(fim)}`;
}

export function EventoCard({
  evento,
  responsavel,
  children,
  className,
}: {
  evento: EventoPublico;
  /** Nome do responsável (só na área logada) */
  responsavel?: string | null;
  /** Ações no rodapé (ex.: editar/excluir) */
  children?: React.ReactNode;
  className?: string;
}) {
  const endereco = [
    `${evento.logradouro}, ${evento.numero}`,
    evento.complemento,
    `${evento.bairro} — ${evento.cidade}/${evento.uf}`,
  ]
    .filter(Boolean)
    .join(" · ");
  const imagem = urlDoStorage(evento.imagem_path);
  const faixas = descreverFaixas(evento.valor === null ? null : Number(evento.valor), {
    gratisAte: evento.gratis_ate_idade,
    meiaAte: evento.meia_ate_idade,
  });

  return (
    <Card className={cn("h-full", imagem && "overflow-hidden pt-0", className)}>
      {imagem && (
        <div className="relative aspect-video bg-muted">
          <Image src={imagem} alt="" fill sizes="(min-width: 768px) 33vw, 100vw" className="object-cover" />
        </div>
      )}
      <CardHeader>
        <div className="flex flex-wrap gap-2">
          <Badge variant={evento.valor === null ? "secondary" : "outline"}>
            {formatarValorEvento(evento.valor)}
          </Badge>
          <Badge variant="outline">{PUBLICO_LABEL[evento.publico]}</Badge>
        </div>
        <CardTitle className="text-lg">{evento.titulo}</CardTitle>
        {faixas && <p className="text-xs text-muted-foreground">{faixas}</p>}
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        <p className="flex gap-2">
          <CalendarIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
          <span className="first-letter:uppercase">{quando(evento.inicio, evento.fim)}</span>
        </p>
        {evento.inscricoes_ate && (
          <p className="flex gap-2">
            <ClockIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
            <span>
              {prazoVencido(evento.inscricoes_ate) ? "Inscrições encerradas em" : "Inscrições até"}{" "}
              {formatarData(evento.inscricoes_ate)}
            </span>
          </p>
        )}
        <p className="flex gap-2 text-muted-foreground">
          <MapPinIcon className="mt-0.5 size-4 shrink-0" />
          <span>{endereco}</span>
        </p>
        {responsavel && (
          <p className="flex gap-2 text-muted-foreground">
            <UserIcon className="mt-0.5 size-4 shrink-0" />
            <span>Responsável: {responsavel}</span>
          </p>
        )}
        {evento.descricao && <p className="text-muted-foreground">{evento.descricao}</p>}
      </CardContent>
      {children && <CardFooter className="mt-auto justify-end gap-1">{children}</CardFooter>}
    </Card>
  );
}
