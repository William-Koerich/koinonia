import { ArrowLeftIcon, ChartNoAxesColumnIcon, PencilIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AlbumFotos } from "@/components/acervo/album-fotos";
import { ConfirmarExclusao } from "@/components/app/confirmar-exclusao";
import { PageHeader } from "@/components/app/page-header";
import { Button } from "@/components/ui/button";
import { requireProfile } from "@/lib/auth";
import { formatarDataLonga } from "@/lib/format";
import { isLideranca } from "@/lib/permissions";
import { createClient } from "@/lib/supabase/server";
import { excluirAlbum } from "../actions";
import { AtualizarFotos } from "./atualizar-fotos";

export const metadata: Metadata = { title: "Álbum" };

const UUID = /^[0-9a-f-]{36}$/i;

export default async function AlbumPage({ params }: PageProps<"/app/acervo/[id]">) {
  const profile = await requireProfile();
  const gerencia = isLideranca(profile.role);
  const { id } = await params;
  if (!UUID.test(id)) notFound();

  const supabase = await createClient();
  const { data: album } = await supabase
    .from("koinonia_acervo_albuns")
    .select("id, titulo, data, descricao, publico, drive_pasta_id")
    .eq("id", id)
    .maybeSingle();
  if (!album) notFound();

  return (
    <>
      <Link href="/app/acervo" className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeftIcon className="size-4" /> Acervo
      </Link>
      <PageHeader
        titulo={album.titulo}
        descricao={[formatarDataLonga(album.data), gerencia && (album.publico ? "aparece no site" : "só para membros")]
          .filter(Boolean)
          .join(" · ")}
      >
        {gerencia && (
          <div className="flex flex-wrap gap-2">
            <AtualizarFotos pastaId={album.drive_pasta_id} />
            <Button asChild variant="outline">
              <Link href={`/app/acervo/registros?album=${album.id}`}>
                <ChartNoAxesColumnIcon /> Acessos
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link href={`/app/acervo/${album.id}/editar`}>
                <PencilIcon /> Editar
              </Link>
            </Button>
            <ConfirmarExclusao
              titulo="Remover este álbum?"
              descricao="O álbum sai do acervo. As fotos continuam na pasta do Google Drive."
              acao={excluirAlbum.bind(null, album.id)}
            />
          </div>
        )}
      </PageHeader>

      {album.descricao && <p className="mb-6 max-w-3xl whitespace-pre-line text-muted-foreground">{album.descricao}</p>}
      <AlbumFotos albumId={album.id} pastaId={album.drive_pasta_id} titulo={album.titulo} origem="app" />
    </>
  );
}
