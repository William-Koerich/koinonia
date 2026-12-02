import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/app/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { requireRole } from "@/lib/auth";
import { linkPastaDrive } from "@/lib/drive";
import { createClient } from "@/lib/supabase/server";
import { AlbumForm } from "../../album-form";
import { ROLES_LIDERANCA } from "@/lib/permissions";

export const metadata: Metadata = { title: "Editar álbum" };

const UUID = /^[0-9a-f-]{36}$/i;

export default async function EditarAlbumPage({ params }: PageProps<"/app/acervo/[id]/editar">) {
  await requireRole(...ROLES_LIDERANCA);
  const { id } = await params;
  if (!UUID.test(id)) notFound();

  const supabase = await createClient();
  const { data: album } = await supabase.from("koinonia_acervo_albuns").select("*").eq("id", id).maybeSingle();
  if (!album) notFound();

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader titulo="Editar álbum" descricao={album.titulo} />
      <Card>
        <CardContent>
          <AlbumForm
            id={album.id}
            valores={{
              titulo: album.titulo,
              data: album.data,
              descricao: album.descricao ?? "",
              drive_link: linkPastaDrive(album.drive_pasta_id),
              publico: album.publico,
            }}
          />
        </CardContent>
      </Card>
    </div>
  );
}
