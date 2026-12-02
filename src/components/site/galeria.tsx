"use client";

import { ChevronLeftIcon, ChevronRightIcon, DownloadIcon, XIcon } from "lucide-react";
import Image from "next/image";
import { useCallback, useEffect, useState } from "react";
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { Stagger, StaggerItem } from "./fx/reveal";

export type FotoGaleria = {
  id: string;
  /** imagem da grade */
  miniatura: string;
  /** imagem ampliada */
  grande: string;
  /** link para baixar o original (mostra o botão Baixar na foto ampliada) */
  download?: string;
};

/**
 * Grade de fotos (projetos e acervo); clicar abre a foto ampliada com
 * navegação. Fotos de fora (Drive) vêm já redimensionadas: `externas` pula o
 * otimizador de imagens do Next. Com muitas fotos, a entrada em cascata fica
 * lenta: `animada={false}` mostra a grade direto.
 */
export function Galeria({
  fotos,
  titulo,
  externas = false,
  animada = true,
  aoBaixar,
}: {
  fotos: FotoGaleria[];
  titulo: string;
  externas?: boolean;
  animada?: boolean;
  /** chamado ao tocar em Baixar (ex.: registrar o download) */
  aoBaixar?: (foto: FotoGaleria) => void;
}) {
  const [aberta, setAberta] = useState<number | null>(null);
  const total = fotos.length;
  const Grade = animada ? Stagger : "div";
  const Item = animada ? StaggerItem : "div";

  const navegar = useCallback(
    (passo: number) => setAberta((i) => (i === null ? i : (i + passo + total) % total)),
    [total],
  );

  // setas do teclado com a foto aberta
  useEffect(() => {
    if (aberta === null) return;
    function tecla(e: KeyboardEvent) {
      if (e.key === "ArrowRight") navegar(1);
      if (e.key === "ArrowLeft") navegar(-1);
    }
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [aberta, navegar]);

  return (
    <>
      <Grade className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3">
        {fotos.map((foto, i) => (
          <Item
            key={foto.id}
            // a primeira foto ganha destaque ocupando duas colunas
            className={cn(i === 0 && total > 2 && "col-span-2 row-span-2")}
          >
            <button
              type="button"
              onClick={() => setAberta(i)}
              className="group relative block aspect-square w-full overflow-hidden rounded-2xl bg-muted"
              aria-label={`Ampliar foto ${i + 1} de ${total}`}
            >
              <Image
                src={foto.miniatura}
                alt=""
                fill
                unoptimized={externas}
                sizes={i === 0 ? "(min-width: 768px) 66vw, 100vw" : "(min-width: 768px) 33vw, 50vw"}
                className="object-cover transition-transform duration-700 group-hover:scale-[1.04]"
              />
            </button>
          </Item>
        ))}
      </Grade>

      <Dialog open={aberta !== null} onOpenChange={(abrir) => !abrir && setAberta(null)}>
        <DialogContent
          showCloseButton={false}
          className="max-w-[min(96vw,1200px)] border-0 bg-transparent p-0 shadow-none sm:max-w-[min(96vw,1200px)]"
        >
          <DialogTitle className="sr-only">
            {titulo} — foto {(aberta ?? 0) + 1} de {total}
          </DialogTitle>
          {aberta !== null && (
            <div className="relative h-[80svh] w-full">
              <Image
                src={fotos[aberta].grande}
                alt=""
                fill
                unoptimized={externas}
                sizes="96vw"
                className="object-contain"
                priority
              />
            </div>
          )}
          <div className="flex items-center justify-between text-white">
            <button
              type="button"
              onClick={() => navegar(-1)}
              className="flex size-11 items-center justify-center rounded-full bg-white/10 hover:bg-white/20"
              aria-label="Foto anterior"
            >
              <ChevronLeftIcon />
            </button>
            <span className="text-sm tabular-nums">
              {(aberta ?? 0) + 1} / {total}
            </span>
            <div className="flex gap-2">
              {aberta !== null && fotos[aberta].download && (
                <a
                  href={fotos[aberta].download}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => aoBaixar?.(fotos[aberta])}
                  className="flex size-11 items-center justify-center rounded-full bg-white/10 hover:bg-white/20"
                  aria-label="Baixar foto"
                >
                  <DownloadIcon />
                </a>
              )}
              <button
                type="button"
                onClick={() => navegar(1)}
                className="flex size-11 items-center justify-center rounded-full bg-white/10 hover:bg-white/20"
                aria-label="Próxima foto"
              >
                <ChevronRightIcon />
              </button>
              <DialogClose className="flex size-11 items-center justify-center rounded-full bg-white/10 hover:bg-white/20">
                <XIcon />
                <span className="sr-only">Fechar</span>
              </DialogClose>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
