import { ArrowLeftIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AlbumFotos, capaDoAlbum } from "@/components/acervo/album-fotos";
import { PageHero } from "@/components/site/section";
import { Tela } from "@/components/site/tela";
import { getAlbumPublico, getAlbunsPublicos } from "@/lib/data/site";
import { formatarDataLonga } from "@/lib/format";
import { imagens } from "@/lib/imagens";

const UUID = /^[0-9a-f-]{36}$/i;

export async function generateStaticParams() {
  const albuns = await getAlbunsPublicos();
  // Com Cache Components a lista não pode ser vazia; o placeholder cai no notFound()
  return albuns.length ? albuns.map((a) => ({ id: a.id })) : [{ id: "__vazio__" }];
}

export async function generateMetadata({ params }: PageProps<"/acervo/[id]">): Promise<Metadata> {
  const { id } = await params;
  const album = UUID.test(id) ? await getAlbumPublico(id) : null;
  if (!album) return { title: "Álbum não encontrado" };

  const capa = await capaDoAlbum(album.drive_pasta_id);
  return {
    title: album.titulo,
    description: album.descricao ?? `Fotos de ${formatarDataLonga(album.data)}.`,
    openGraph: { title: album.titulo, images: capa ? [capa] : undefined },
  };
}

export default function AlbumPage({ params }: PageProps<"/acervo/[id]">) {
  return (
    // params é aguardado dentro do Suspense para álbuns novos servirem o shell na hora
    <Suspense fallback={<Tela fundo="tinta"><span /></Tela>}>
      <AlbumConteudo params={params} />
    </Suspense>
  );
}

async function AlbumConteudo({ params }: Pick<PageProps<"/acervo/[id]">, "params">) {
  const { id } = await params;
  const album = UUID.test(id) ? await getAlbumPublico(id) : null;
  if (!album) notFound();
  const capa = await capaDoAlbum(album.drive_pasta_id);

  return (
    <>
      <PageHero
        rotulo={formatarDataLonga(album.data)}
        titulo={album.titulo}
        descricao={album.descricao ?? undefined}
        imagem={capa ?? imagens.paginaGrupo}
      />
      <Tela fundo="branco">
        <AlbumFotos albumId={album.id} pastaId={album.drive_pasta_id} titulo={album.titulo} origem="site" />
        <Link href="/acervo" className="mt-14 inline-flex items-center gap-2 border-b border-current pb-1 text-sm font-medium">
          <ArrowLeftIcon className="size-4" /> Todos os álbuns
        </Link>
      </Tela>
    </>
  );
}
