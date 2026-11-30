import { ExternalLinkIcon, ImagesIcon } from "lucide-react";
import { Galeria } from "@/components/site/galeria";
import { Button } from "@/components/ui/button";
import { linkPastaDrive, listarFotosDrive, urlFotoDrive } from "@/lib/drive";

/**
 * Fotos de um álbum do acervo, lidas da pasta do Drive. Sem a chave da API ou
 * com a pasta fechada, cai no botão para abrir a pasta direto no Drive.
 */
export async function AlbumFotos({ pastaId, titulo }: { pastaId: string; titulo: string }) {
  const resultado = await listarFotosDrive(pastaId);
  const abrirNoDrive = (
    <Button asChild variant="outline">
      <a href={linkPastaDrive(pastaId)} target="_blank" rel="noopener noreferrer">
        <ExternalLinkIcon /> Abrir no Google Drive
      </a>
    </Button>
  );

  if (resultado.status !== "ok" || resultado.fotos.length === 0) {
    return (
      <div className="flex flex-col items-center gap-4 rounded-2xl border border-dashed px-6 py-16 text-center">
        <ImagesIcon className="size-8 text-muted-foreground" />
        <p className="max-w-md text-muted-foreground">
          {resultado.status === "ok"
            ? "Ainda não há fotos nesta pasta."
            : "As fotos deste álbum estão no Google Drive."}
        </p>
        {abrirNoDrive}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {resultado.fotos.length === 1 ? "1 foto" : `${resultado.fotos.length} fotos`}
        </p>
        {abrirNoDrive}
      </div>
      <Galeria
        titulo={titulo}
        externas
        animada={resultado.fotos.length <= 12}
        fotos={resultado.fotos.map((f) => ({
          id: f.id,
          miniatura: urlFotoDrive(f.id, 800),
          grande: urlFotoDrive(f.id, 2000),
        }))}
      />
    </div>
  );
}

/** Primeira foto da pasta, para a capa do álbum (null sem chave, sem fotos ou com erro) */
export async function capaDoAlbum(pastaId: string): Promise<string | null> {
  const resultado = await listarFotosDrive(pastaId);
  return resultado.status === "ok" && resultado.fotos[0] ? urlFotoDrive(resultado.fotos[0].id, 1000) : null;
}
