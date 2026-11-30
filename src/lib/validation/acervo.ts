import { z } from "zod";
import { textoObrigatorio, textoOpcional } from "./comum";

/**
 * ID da pasta a partir do link do Drive:
 * drive.google.com/drive/folders/ID, /drive/u/0/folders/ID, ?id=ID ou o ID puro
 */
export function extrairPastaDrive(link: string): string | null {
  const texto = link.trim();
  const id =
    texto.match(/\/folders\/([A-Za-z0-9_-]+)/)?.[1] ??
    texto.match(/[?&]id=([A-Za-z0-9_-]+)/)?.[1] ??
    (/^[A-Za-z0-9_-]+$/.test(texto) ? texto : null);
  return id && id.length >= 10 && id.length <= 100 ? id : null;
}

export const albumSchema = z
  .object({
    titulo: textoObrigatorio("o título"),
    data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Informe a data."),
    descricao: textoOpcional(1000),
    drive_link: z.string().trim().min(1, "Cole o link da pasta do Drive."),
    publico: z.boolean(),
  })
  .transform(({ drive_link, ...album }, ctx) => {
    const pasta = extrairPastaDrive(drive_link);
    if (!pasta) {
      ctx.addIssue({ code: "custom", message: "Link de pasta do Drive inválido.", path: ["drive_link"] });
      return z.NEVER;
    }
    return { ...album, drive_pasta_id: pasta };
  });

export type AlbumInput = z.input<typeof albumSchema>;

export const ALBUM_VAZIO: AlbumInput = { titulo: "", data: "", descricao: "", drive_link: "", publico: false };
