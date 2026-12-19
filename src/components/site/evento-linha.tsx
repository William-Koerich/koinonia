import { ArrowRightIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { PUBLICO_LABEL } from "@/components/site/evento-card";
import type { EventoDoSite } from "@/lib/data/site";
import { formatarData, formatarHora, formatarValorEvento, LOCALE, TIME_ZONE } from "@/lib/format";
import { descreverFaixas } from "@/lib/ingressos";
import { urlDoStorage } from "@/lib/storage";
import { Stagger, StaggerItem } from "./fx/reveal";

const dia = new Intl.DateTimeFormat(LOCALE, { day: "2-digit", timeZone: TIME_ZONE });
const mes = new Intl.DateTimeFormat(LOCALE, { month: "short", timeZone: TIME_ZONE });
const semana = new Intl.DateTimeFormat(LOCALE, { weekday: "long", timeZone: TIME_ZONE });

/** Lista editorial de eventos: data grande, título, detalhes discretos */
export function ListaEventos({ eventos, detalhada = false }: { eventos: EventoDoSite[]; detalhada?: boolean }) {
  return (
    <Stagger className="border-t border-border">
      {eventos.map((e) => {
        const inicio = new Date(e.inicio);
        const imagem = detalhada ? urlDoStorage(e.imagem_path) : null;
        const faixas = descreverFaixas(e.valor === null ? null : Number(e.valor), {
          gratisAte: e.gratis_ate_idade,
          meiaAte: e.meia_ate_idade,
        });
        return (
          <StaggerItem key={e.id}>
            <article className="grid grid-cols-[4.5rem_1fr] gap-5 border-b border-border py-8 sm:grid-cols-[6rem_1fr_auto] sm:items-center sm:gap-8">
              <div>
                <p className="font-display text-5xl leading-none sm:text-6xl">{dia.format(inicio)}</p>
                <p className="mt-1 text-xs tracking-[0.2em] text-muted-foreground uppercase">
                  {mes.format(inicio).replace(".", "")}
                </p>
              </div>
              <div className="min-w-0">
                <h3 className="font-display text-3xl leading-tight">{e.titulo}</h3>
                <p className="mt-1 text-sm text-muted-foreground first-letter:uppercase">
                  {semana.format(inicio)}, {formatarHora(e.inicio)} · {e.logradouro}, {e.numero} — {e.bairro}
                </p>
                {detalhada && e.descricao && <p className="mt-3 max-w-2xl text-muted-foreground">{e.descricao}</p>}
                {imagem && (
                  <div className="relative mt-5 aspect-video max-w-xl overflow-hidden rounded-xl bg-muted">
                    <Image src={imagem} alt={`Arte do evento ${e.titulo}`} fill sizes="(min-width: 640px) 36rem, 100vw" className="object-cover" />
                  </div>
                )}
              </div>
              <div className="col-start-2 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm sm:col-start-auto sm:flex-col sm:items-end">
                <p>
                  <span className={e.valor === null ? "text-destaque" : undefined}>{formatarValorEvento(e.valor)}</span>
                  <span className="text-muted-foreground"> · {PUBLICO_LABEL[e.publico]}</span>
                </p>
                {faixas && <p className="max-w-56 text-xs text-muted-foreground sm:text-right">{faixas}</p>}
                {e.inscricoes_ate && (
                  <p className="text-xs text-muted-foreground sm:text-right">
                    {e.inscricoesEncerradas ? "Inscrições encerradas" : `Inscrições até ${formatarData(e.inscricoes_ate)}`}
                  </p>
                )}
                {/* sem login, o proxy leva ao /entrar e depois volta para a inscrição */}
                <Link
                  href={`/app/eventos/${e.id}`}
                  className="group inline-flex items-center gap-1.5 border-b border-current pb-0.5 font-medium"
                >
                  {e.inscricoesEncerradas ? "Ver evento" : "Inscrever-se"}
                  <ArrowRightIcon className="size-3.5 transition-transform group-hover:translate-x-0.5" />
                </Link>
              </div>
            </article>
          </StaggerItem>
        );
      })}
    </Stagger>
  );
}
