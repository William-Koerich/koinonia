import { z } from "zod";
import { somenteDigitos } from "@/lib/format";
import { textoOpcional } from "./comum";

const quantidade = z.number().int().min(0).max(20);

/** Ingressos da inscrição (a família toda); o banco confere o que o evento aceita */
export const ingressosSchema = z
  .object({ inteira: quantidade, meia: quantidade, gratis: quantidade })
  .refine((i) => i.inteira + i.meia + i.gratis >= 1, "Escolha pelo menos 1 ingresso.")
  .refine((i) => i.inteira + i.meia + i.gratis <= 20, "No máximo 20 ingressos por inscrição.");

export const INGRESSO_UNICO = { inteira: 1, meia: 0, gratis: 0 };

/**
 * Inscrição feita pelo responsável do evento: um membro que já tem conta ou
 * um convidado sem conta. `pago` = pagamento já recebido (entra confirmada).
 */
export const novoInscritoSchema = z
  .object({
    tipo: z.enum(["membro", "convidado"]),
    profile_id: z.string(),
    convidado_nome: z.string().trim().max(150, "Nome muito longo."),
    convidado_celular: z
      .string()
      .transform(somenteDigitos)
      .refine((v) => v === "" || v.length === 10 || v.length === 11, "Informe um telefone válido com DDD."),
    observacao: textoOpcional(500),
    pago: z.boolean(),
    ingressos: ingressosSchema,
  })
  .superRefine((d, ctx) => {
    if (d.tipo === "membro" && !z.uuid().safeParse(d.profile_id).success) {
      ctx.addIssue({ code: "custom", message: "Selecione a pessoa.", path: ["profile_id"] });
    }
    if (d.tipo === "convidado" && d.convidado_nome.length < 2) {
      ctx.addIssue({ code: "custom", message: "Informe o nome do convidado.", path: ["convidado_nome"] });
    }
  });

export type NovoInscritoInput = z.input<typeof novoInscritoSchema>;

export const NOVO_INSCRITO_VAZIO: NovoInscritoInput = {
  tipo: "convidado",
  profile_id: "",
  convidado_nome: "",
  convidado_celular: "",
  observacao: "",
  pago: false,
  ingressos: INGRESSO_UNICO,
};
