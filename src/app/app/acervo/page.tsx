import { ChartNoAxesColumnIcon, ImagesIcon, PlusIcon } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { capaDoAlbum } from "@/components/acervo/album-fotos";
import { EmptyState } from "@/components/app/empty-state";
import { PageHeader } from "@/components/app/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { requireProfile } from "@/lib/auth";
import { formatarData } from "@/lib/format";
import { isLideranca } from "@/lib/permissions";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Acervo" };

export default async function AcervoPage() {
  const profile = await requireProfile();
  const gerencia = isLideranca(profile.role);

  const supabase = await createClient();
  const { data: albuns, error } = await supabase
    .from("koinonia_acervo_albuns")
    .select("id, titulo, data, publico, drive_pasta_id")
    .order("data", { ascending: false });
  if (error) throw new Error(error.message);
  const capas = await Promise.all(albuns.map((a) => capaDoAlbum(a.drive_pasta_id)));

  return (
    <>
      <PageHeader titulo="Acervo" descricao="Fotos dos cultos, eventos e encontros da igreja.">
        {gerencia && (
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline">
              <Link href="/app/acervo/registros">
                <ChartNoAxesColumnIcon /> Acessos e downloads
              </Link>
            </Button>
            <Button asChild>
              <Link href="/app/acervo/novo">
                <PlusIcon /> Novo álbum
              </Link>
            </Button>
          </div>
        )}
      </PageHeader>

      {albuns.length === 0 ? (
        <EmptyState
          icone={ImagesIcon}
          titulo="Nenhum álbum ainda"
          descricao={gerencia ? "Crie um álbum com o link da pasta de fotos do Google Drive." : undefined}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {albuns.map((album, i) => (
            <Link
              key={album.id}
              href={`/app/acervo/${album.id}`}
              className="group overflow-hidden rounded-xl bg-card ring-1 ring-foreground/10 transition-shadow hover:shadow-md"
            >
              <div className="relative flex aspect-3/2 items-center justify-center bg-muted">
                {capas[i] ? (
                  <Image
                    src={capas[i]}
                    alt=""
                    fill
                    sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                    className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                ) : (
                  <ImagesIcon className="size-8 text-muted-foreground" />
                )}
              </div>
              <div className="space-y-1 p-4">
                <p className="font-medium">{album.titulo}</p>
                <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                  {formatarData(album.data)}
                  {gerencia && (
                    <Badge variant={album.publico ? "default" : "secondary"}>
                      {album.publico ? "No site" : "Só membros"}
                    </Badge>
                  )}
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
