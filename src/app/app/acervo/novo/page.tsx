import type { Metadata } from "next";
import { PageHeader } from "@/components/app/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { requireRole } from "@/lib/auth";
import { hojeISO } from "@/lib/format";
import { ALBUM_VAZIO } from "@/lib/validation/acervo";
import { AlbumForm } from "../album-form";

export const metadata: Metadata = { title: "Novo álbum" };

export default async function NovoAlbumPage() {
  await requireRole("ADMIN", "PASTOR");

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader titulo="Novo álbum" descricao="As fotos ficam no Google Drive; aqui vai só o link da pasta." />
      <Card>
        <CardContent>
          <AlbumForm valores={{ ...ALBUM_VAZIO, data: hojeISO() }} />
        </CardContent>
      </Card>
    </div>
  );
}
