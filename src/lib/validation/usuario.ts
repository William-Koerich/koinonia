import { z } from "zod";
import { emailSchema, novaSenhaSchema } from "./auth";
import { idOpcional } from "./comum";
import { perfilSchema } from "./perfil";

/**
 * Papéis que podem ser escolhidos manualmente. LIDER_MINISTERIO não aparece:
 * é atribuído automaticamente a quem lidera um ministério (trigger no banco).
 */
export const PAPEIS_ATRIBUIVEIS = [
  { value: "MEMBRO", label: "Membro" },
  // só o financeiro (entradas, contas, relatórios), sem gerenciar o resto
  { value: "TESOUREIRO", label: "Tesoureiro" },
  { value: "PASTOR", label: "Pastor" },
  { value: "ADMIN", label: "Administrador" },
] as const;

const papelSchema = z.enum(["MEMBRO", "TESOUREIRO", "PASTOR", "ADMIN"], { error: "Selecione o papel." });

export const usuarioEdicaoSchema = perfilSchema.extend({
  gc_id: idOpcional,
  ativo: z.boolean(),
  role: papelSchema,
  // financeiro para quem não é ADMIN nem TESOUREIRO (ex.: o pastor que é tesoureiro)
  acesso_financeiro: z.boolean(),
});

export type UsuarioEdicaoInput = z.input<typeof usuarioEdicaoSchema>;

export const novoUsuarioSchema = perfilSchema.extend({
  email: emailSchema,
  senha: novaSenhaSchema,
  gc_id: idOpcional,
  role: papelSchema,
});

export type NovoUsuarioInput = z.input<typeof novoUsuarioSchema>;
