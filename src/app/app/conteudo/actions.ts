"use server";

import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { autorizar, SEM_PERMISSAO } from "@/lib/actions";
import { TAGS } from "@/lib/cache-tags";
import { erroValidacao, mensagemErroBanco } from "@/lib/errors";
import { flash } from "@/lib/flash";
import { ROLES_LIDERANCA } from "@/lib/permissions";
import { STORAGE_BUCKET } from "@/lib/storage";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/types";
import {
  contribuicaoSchema,
  pastorSchema,
  projetoSchema,
  type ContribuicaoInput,
  type PastorInput,
  type ProjetoInput,
} from "@/lib/validation/conteudo";

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** Apaga do bucket a imagem que deixou de ser usada (falha aqui não impede o salvamento) */
async function removerImagem(supabase: Supabase, path: string | null | undefined) {
  if (path) await removerImagens(supabase, [path]);
}

async function removerImagens(supabase: Supabase, paths: string[]) {
  if (paths.length) await supabase.storage.from(STORAGE_BUCKET).remove(paths);
}

// ---------------------------------------------------------------- pastores

export async function salvarPastor(id: string | null, input: PastorInput): Promise<ActionResult> {
  if (!(await autorizar(...ROLES_LIDERANCA))) return { ok: false, error: SEM_PERMISSAO };

  const parsed = pastorSchema.safeParse(input);
  if (!parsed.success) return erroValidacao(parsed.error);

  const supabase = await createClient();
  let fotoAntiga: string | null = null;
  if (id) {
    const { data } = await supabase.from("koinonia_pastores").select("foto_path").eq("id", id).maybeSingle();
    fotoAntiga = data?.foto_path ?? null;
  }

  const { error } = id
    ? await supabase.from("koinonia_pastores").update(parsed.data).eq("id", id)
    : await supabase.from("koinonia_pastores").insert(parsed.data);
  if (error) return { ok: false, error: mensagemErroBanco(error) };

  if (fotoAntiga !== parsed.data.foto_path) await removerImagem(supabase, fotoAntiga);

  updateTag(TAGS.pastores);
  revalidatePath("/app/conteudo/pastores");
  await flash(id ? "Pastor atualizado." : "Pastor adicionado ao site.");
  redirect("/app/conteudo/pastores");
}

export async function excluirPastor(id: string): Promise<ActionResult> {
  if (!(await autorizar(...ROLES_LIDERANCA))) return { ok: false, error: SEM_PERMISSAO };

  const supabase = await createClient();
  const { data, error } = await supabase.from("koinonia_pastores").delete().eq("id", id).select("foto_path").maybeSingle();
  if (error) return { ok: false, error: mensagemErroBanco(error) };
  await removerImagem(supabase, data?.foto_path);

  updateTag(TAGS.pastores);
  revalidatePath("/app/conteudo/pastores");
  return { ok: true, message: "Pastor removido do site." };
}

// ---------------------------------------------------------------- projetos

export async function salvarProjeto(id: string | null, input: ProjetoInput): Promise<ActionResult> {
  if (!(await autorizar(...ROLES_LIDERANCA))) return { ok: false, error: SEM_PERMISSAO };

  const parsed = projetoSchema.safeParse(input);
  if (!parsed.success) return erroValidacao(parsed.error);

  const { imagens, capa, ...campos } = parsed.data;
  // a capa fica em imagem_path (listagem e Open Graph); sem escolha, vale a primeira
  const dados = { ...campos, imagem_path: capa ?? imagens[0] ?? null };

  const supabase = await createClient();
  const antigas = id ? await imagensDoProjeto(supabase, id) : [];

  const { data: salvo, error } = id
    ? await supabase.from("koinonia_projetos").update(dados).eq("id", id).select("id").single()
    : await supabase.from("koinonia_projetos").insert(dados).select("id").single();
  if (error) {
    if (error.code === "23505") {
      return { ok: false, error: "Já existe um projeto com esse endereço.", fieldErrors: { slug: ["Endereço já usado por outro projeto."] } };
    }
    return { ok: false, error: mensagemErroBanco(error) };
  }

  // galeria: regrava na ordem atual
  const { error: erroLimpar } = await supabase.from("koinonia_projeto_imagens").delete().eq("projeto_id", salvo.id);
  if (erroLimpar) return { ok: false, error: mensagemErroBanco(erroLimpar) };
  if (imagens.length) {
    const { error: erroGaleria } = await supabase
      .from("koinonia_projeto_imagens")
      .insert(imagens.map((path, ordem) => ({ projeto_id: salvo.id, path, ordem })));
    if (erroGaleria) return { ok: false, error: mensagemErroBanco(erroGaleria) };
  }

  // apaga do bucket as imagens que saíram da galeria
  await removerImagens(supabase, antigas.filter((path) => !imagens.includes(path)));

  updateTag(TAGS.projetos);
  revalidatePath("/app/conteudo/projetos");
  await flash(id ? "Projeto atualizado." : "Projeto criado.");
  redirect("/app/conteudo/projetos");
}

/** Caminhos da galeria + capa atual (inclui capas antigas fora da galeria) */
async function imagensDoProjeto(supabase: Supabase, id: string): Promise<string[]> {
  const [{ data: projeto }, { data: galeria }] = await Promise.all([
    supabase.from("koinonia_projetos").select("imagem_path").eq("id", id).maybeSingle(),
    supabase.from("koinonia_projeto_imagens").select("path").eq("projeto_id", id),
  ]);
  const caminhos = new Set(galeria?.map((g) => g.path));
  if (projeto?.imagem_path) caminhos.add(projeto.imagem_path);
  return [...caminhos];
}

export async function excluirProjeto(id: string): Promise<ActionResult> {
  if (!(await autorizar(...ROLES_LIDERANCA))) return { ok: false, error: SEM_PERMISSAO };

  const supabase = await createClient();
  const imagens = await imagensDoProjeto(supabase, id);
  // a galeria sai junto (on delete cascade)
  const { error } = await supabase.from("koinonia_projetos").delete().eq("id", id);
  if (error) return { ok: false, error: mensagemErroBanco(error) };
  await removerImagens(supabase, imagens);

  updateTag(TAGS.projetos);
  revalidatePath("/app/conteudo/projetos");
  return { ok: true, message: "Projeto excluído." };
}

// ---------------------------------------------------------------- contribuição

export async function salvarContribuicao(input: ContribuicaoInput): Promise<ActionResult> {
  if (!(await autorizar("ADMIN", "PASTOR"))) return { ok: false, error: SEM_PERMISSAO };

  const parsed = contribuicaoSchema.safeParse(input);
  if (!parsed.success) return erroValidacao(parsed.error);

  const supabase = await createClient();
  const { error } = await supabase
    .from("koinonia_configuracoes_contribuicao")
    .upsert({ id: true, ...parsed.data });
  if (error) return { ok: false, error: mensagemErroBanco(error) };

  updateTag(TAGS.contribuicao);
  return { ok: true, message: "Dados de contribuição atualizados no site." };
}
