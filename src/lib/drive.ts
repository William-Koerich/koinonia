import "server-only";
import { cacheLife, cacheTag } from "next/cache";

/**
 * Fotos do acervo: ficam numa pasta do Google Drive compartilhada como
 * "qualquer pessoa com o link". A lista vem da API do Drive com uma chave de
 * API (GOOGLE_DRIVE_API_KEY, só no servidor) e as imagens são servidas pelo
 * próprio Google, sem passar pelo nosso Storage.
 */

export type FotoDrive = { id: string; nome: string };

export type FotosDrive =
  | { status: "ok"; fotos: FotoDrive[] }
  /** sem GOOGLE_DRIVE_API_KEY: mostra só o botão para abrir no Drive */
  | { status: "sem_chave" }
  /** pasta não encontrada ou não compartilhada publicamente */
  | { status: "erro" };

export function tagFotosDrive(pastaId: string) {
  return `acervo:${pastaId}`;
}

export function linkPastaDrive(pastaId: string) {
  return `https://drive.google.com/drive/folders/${pastaId}`;
}

/** Imagem de um arquivo público do Drive na largura pedida (o Google redimensiona) */
export function urlFotoDrive(id: string, largura: number) {
  return `https://lh3.googleusercontent.com/d/${id}=w${largura}`;
}

/** Baixa o arquivo original de uma foto pública do Drive */
export function urlDownloadDrive(id: string) {
  return `https://drive.google.com/uc?export=download&id=${id}`;
}

const POR_PAGINA = 1000;
const MAX_PAGINAS = 5;

export async function listarFotosDrive(pastaId: string): Promise<FotosDrive> {
  "use cache";
  cacheTag(tagFotosDrive(pastaId));
  // fotos novas na pasta aparecem sozinhas em até 1h (ou no "Atualizar fotos")
  cacheLife("hours");

  const chave = process.env.GOOGLE_DRIVE_API_KEY;
  if (!chave) return { status: "sem_chave" };

  const fotos: FotoDrive[] = [];
  let pagina: string | undefined;
  for (let i = 0; i < MAX_PAGINAS; i++) {
    const params = new URLSearchParams({
      q: `'${pastaId}' in parents and mimeType contains 'image/' and trashed = false`,
      fields: "nextPageToken, files(id, name)",
      orderBy: "name_natural",
      pageSize: String(POR_PAGINA),
      supportsAllDrives: "true",
      includeItemsFromAllDrives: "true",
      key: chave,
    });
    if (pagina) params.set("pageToken", pagina);

    const resposta = await fetch(`https://www.googleapis.com/drive/v3/files?${params}`);
    if (!resposta.ok) {
      console.error(`Drive: erro ${resposta.status} ao listar a pasta ${pastaId}`);
      return { status: "erro" };
    }
    const dados = (await resposta.json()) as { nextPageToken?: string; files?: { id: string; name: string }[] };
    fotos.push(...(dados.files ?? []).map((f) => ({ id: f.id, nome: f.name })));
    pagina = dados.nextPageToken;
    if (!pagina) break;
  }
  return { status: "ok", fotos };
}

/**
 * Confere (sem cache) se a pasta existe e está aberta para quem tem o link,
 * antes de salvar o álbum. Sem a chave, não há como conferir: aceita.
 */
export async function verificarPastaDrive(pastaId: string): Promise<"ok" | "inacessivel" | "nao_e_pasta"> {
  const chave = process.env.GOOGLE_DRIVE_API_KEY;
  if (!chave) return "ok";

  const params = new URLSearchParams({ fields: "mimeType", supportsAllDrives: "true", key: chave });
  const resposta = await fetch(`https://www.googleapis.com/drive/v3/files/${pastaId}?${params}`, { cache: "no-store" });
  if (!resposta.ok) return "inacessivel";
  const { mimeType } = (await resposta.json()) as { mimeType?: string };
  return mimeType === "application/vnd.google-apps.folder" ? "ok" : "nao_e_pasta";
}
