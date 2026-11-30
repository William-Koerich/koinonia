import { ArrowRightIcon, ImagesIcon } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { capaDoAlbum } from "@/components/acervo/album-fotos";
import { Stagger, StaggerItem } from "@/components/site/fx/reveal";
import { EmptyState, PageHero, Section } from "@/components/site/section";
import { getAlbunsPublicos } from "@/lib/data/site";
import { formatarDataLonga } from "@/lib/format";
import { imagens } from "@/lib/imagens";

export const metadata: Metadata = {
  title: "Acervo",
  description: "Fotos dos cultos, eventos e momentos da igreja.",
};

export default async function AcervoPage() {
  const albuns = await getAlbunsPublicos();
  const capas = await Promise.all(albuns.map((a) => capaDoAlbum(a.drive_pasta_id)));

  return (
    <>
      <PageHero
        rotulo="Acervo"
        titulo="Momentos que guardamos."
        descricao="Fotos dos cultos, eventos e encontros da igreja."
        imagem={imagens.paginaGrupo}
      />
      <Section>
        {albuns.length === 0 ? (
          <EmptyState>Nenhum álbum publicado ainda.</EmptyState>
        ) : (
          <Stagger className="grid gap-x-8 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">
            {albuns.map((album, i) => (
              <StaggerItem key={album.id}>
                <Link href={`/acervo/${album.id}`} className="group block">
                  <div className="relative flex aspect-3/2 items-center justify-center overflow-hidden rounded-[2rem] bg-muted">
                    {capas[i] ? (
                      <Image
                        src={capas[i]}
                        alt=""
                        fill
                        sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                        className="object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                      />
                    ) : (
                      <ImagesIcon className="size-10 text-muted-foreground" />
                    )}
                  </div>
                  <p className="mt-5 text-xs tracking-[0.2em] text-destaque uppercase">{formatarDataLonga(album.data)}</p>
                  <h2 className="mt-1 flex items-center gap-3 font-display text-3xl">
                    {album.titulo}
                    <ArrowRightIcon className="size-5 opacity-0 transition-all duration-300 group-hover:translate-x-1 group-hover:opacity-100" />
                  </h2>
                  {album.descricao && <p className="mt-2 line-clamp-2 text-muted-foreground">{album.descricao}</p>}
                </Link>
              </StaggerItem>
            ))}
          </Stagger>
        )}
      </Section>
    </>
  );
}
