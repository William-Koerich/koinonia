"use server";

import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { autorizar, SEM_PERMISSAO } from "@/lib/actions";
import { TAGS } from "@/lib/cache-tags";
import { tagFotosDrive, verificarPastaDrive } from "@/lib/drive";
import { erroValidacao, mensagemErroBanco } from "@/lib/errors";
import { flash } from "@/lib/flash";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/types";
import { albumSchema, type AlbumInput } from "@/lib/validation/acervo";
import { ROLES_LIDERANCA } from "@/lib/permissions";

function revalidar() {
  updateTag(TAGS.acervo); // site público
  revalidatePath("/app/acervo", "layout");
}

export async function salvarAlbum(id: string | null, input: AlbumInput): Promise<ActionResult> {
  if (!(await autorizar(...ROLES_LIDERANCA))) return { ok: false, error: SEM_PERMISSAO };

  const parsed = albumSchema.safeParse(input);
  if (!parsed.success) return erroValidacao(parsed.error);

  const pasta = await verificarPastaDrive(parsed.data.drive_pasta_id);
  if (pasta === "inacessivel") {
    return {
      ok: false,
      error: "Não foi possível abrir esta pasta. No Drive, compartilhe como “Qualquer pessoa com o link” e tente de novo.",
    };
  }
  if (pasta === "nao_e_pasta") return { ok: false, error: "Este link é de um arquivo. Cole o link da pasta com as fotos." };

  const supabase = await createClient();
  const { data: salvo, error } = id
    ? await supabase.from("koinonia_acervo_albuns").update(parsed.data).eq("id", id).select("id").single()
    : await supabase.from("koinonia_acervo_albuns").insert(parsed.data).select("id").single();
  if (error) return { ok: false, error: mensagemErroBanco(error) };

  // a pasta pode ter sido compartilhada só agora: busca as fotos de novo
  updateTag(tagFotosDrive(parsed.data.drive_pasta_id));
  revalidar();
  await flash(id ? "Álbum atualizado." : "Álbum criado.");
  redirect(`/app/acervo/${salvo.id}`);
}

export async function excluirAlbum(id: string): Promise<ActionResult> {
  if (!(await autorizar(...ROLES_LIDERANCA))) return { ok: false, error: SEM_PERMISSAO };

  const supabase = await createClient();
  const { data, error } = await supabase.from("koinonia_acervo_albuns").delete().eq("id", id).select("id");
  if (error) return { ok: false, error: mensagemErroBanco(error) };
  if (!data.length) return { ok: false, error: SEM_PERMISSAO };

  revalidar();
  await flash("Álbum removido do acervo (as fotos continuam no Drive).");
  redirect("/app/acervo");
}

/** Busca de novo a lista de fotos da pasta (fotos novas aparecem sozinhas em até 1h) */
export async function atualizarFotos(pastaId: string): Promise<ActionResult> {
  if (!(await autorizar(...ROLES_LIDERANCA))) return { ok: false, error: SEM_PERMISSAO };

  updateTag(tagFotosDrive(pastaId));
  revalidar();
  return { ok: true, message: "Fotos atualizadas." };
}
