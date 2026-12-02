"use server";

import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { autorizar, SEM_PERMISSAO } from "@/lib/actions";
import { TAGS } from "@/lib/cache-tags";
import { erroValidacao, mensagemErroBanco } from "@/lib/errors";
import { flash } from "@/lib/flash";
import { formatarDataHora } from "@/lib/format";
import { STORAGE_BUCKET } from "@/lib/storage";
import { dispararPendentes, notificarCriacao } from "@/lib/notificacoes";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/types";
import { eventoSchema, type EventoInput } from "@/lib/validation/evento";
import { ROLES_LIDERANCA } from "@/lib/permissions";

export async function salvarEvento(id: string | null, input: EventoInput): Promise<ActionResult> {
  if (!(await autorizar(...ROLES_LIDERANCA))) return { ok: false, error: SEM_PERMISSAO };

  const parsed = eventoSchema.safeParse(input);
  if (!parsed.success) return erroValidacao(parsed.error);

  const supabase = await createClient();
  const imagemAntiga = id
    ? ((await supabase.from("koinonia_eventos").select("imagem_path").eq("id", id).maybeSingle()).data?.imagem_path ?? null)
    : null;
  const { data: salvo, error } = id
    ? await supabase.from("koinonia_eventos").update(parsed.data).eq("id", id).select("id").single()
    : await supabase.from("koinonia_eventos").insert(parsed.data).select("id").single();
  if (error) return { ok: false, error: mensagemErroBanco(error) };

  // a imagem trocada ou retirada sai do bucket (falha aqui não impede o salvamento)
  if (imagemAntiga && imagemAntiga !== parsed.data.imagem_path) {
    await supabase.storage.from(STORAGE_BUCKET).remove([imagemAntiga]);
  }

  if (!id) {
    const e = parsed.data;
    await notificarCriacao(supabase, "evento_ao_cadastrar", {
      titulo: `Novo evento: ${e.titulo}`,
      mensagem: `${formatarDataHora(e.inicio)} · ${e.logradouro}, ${e.bairro}`,
      url: `/app/eventos/${salvo.id}`,
      origem: "evento",
      publico: e.publico,
      chave: `evento:${salvo.id}:novo`,
    });
  }

  // mais vagas podem ter chamado gente da fila de espera (aviso por push)
  if (id) after(dispararPendentes);

  updateTag(TAGS.eventos); // site público
  revalidatePath("/app/eventos");
  await flash(id ? "Evento atualizado." : "Evento criado.");
  redirect("/app/eventos");
}

export async function excluirEvento(id: string): Promise<ActionResult> {
  if (!(await autorizar(...ROLES_LIDERANCA))) return { ok: false, error: SEM_PERMISSAO };

  const supabase = await createClient();
  const { data, error } = await supabase.from("koinonia_eventos").delete().eq("id", id).select("imagem_path").maybeSingle();
  if (error) return { ok: false, error: mensagemErroBanco(error) };
  if (data?.imagem_path) await supabase.storage.from(STORAGE_BUCKET).remove([data.imagem_path]);

  updateTag(TAGS.eventos);
  revalidatePath("/app/eventos");
  return { ok: true, message: "Evento excluído." };
}
