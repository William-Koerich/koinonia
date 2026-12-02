"use client";

import { useEffect, type ComponentProps } from "react";
import { Galeria, type FotoGaleria } from "@/components/site/galeria";
import { createClient } from "@/lib/supabase/client";

/**
 * Registro de acessos e downloads do acervo (koinonia_acervo_registrar).
 * Falha no registro nunca atrapalha quem está vendo as fotos.
 */

type Origem = "site" | "app";

function registrar(albumId: string, tipo: "acesso" | "download" | "drive", origem: Origem, fotoId?: string) {
  void createClient()
    .rpc("koinonia_acervo_registrar", { p_album_id: albumId, p_tipo: tipo, p_origem: origem, p_foto_id: fotoId })
    .then(({ error }) => error && console.warn("Acervo: registro não salvo", error.message));
}

/** Conta a abertura do álbum uma vez por sessão do navegador */
export function RegistrarAcesso({ albumId, origem }: { albumId: string; origem: Origem }) {
  useEffect(() => {
    const chave = `acervo:acesso:${albumId}`;
    try {
      if (sessionStorage.getItem(chave)) return;
      sessionStorage.setItem(chave, "1");
    } catch {
      // sem sessionStorage (modo privado restrito): registra assim mesmo
    }
    registrar(albumId, "acesso", origem);
  }, [albumId, origem]);
  return null;
}

/** Galeria do álbum que registra cada foto baixada */
export function AlbumGaleria({
  albumId,
  origem,
  titulo,
  fotos,
  animada,
}: {
  albumId: string;
  origem: Origem;
  titulo: string;
  fotos: FotoGaleria[];
  animada: boolean;
}) {
  return (
    <Galeria
      titulo={titulo}
      fotos={fotos}
      externas
      animada={animada}
      aoBaixar={(foto) => registrar(albumId, "download", origem, foto.id)}
    />
  );
}

/** Link "Abrir no Google Drive" que registra a abertura (aceita o asChild do Button) */
export function LinkDrive({
  albumId,
  origem,
  onClick,
  ...props
}: { albumId: string; origem: Origem } & ComponentProps<"a">) {
  return (
    <a
      {...props}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(e) => {
        onClick?.(e);
        registrar(albumId, "drive", origem);
      }}
    />
  );
}
