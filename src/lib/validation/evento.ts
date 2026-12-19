import { z } from "zod";
import { deInputDataHora, lerMoeda, paraInputDataHora } from "@/lib/format";
import { enderecoSchema, ENDERECO_VAZIO, textoObrigatorio, textoOpcional } from "./comum";

export const PUBLICOS = [
  { value: "todos", label: "Todos" },
  { value: "homens", label: "Homens" },
  { value: "mulheres", label: "Mulheres" },
] as const;

/** Idade de 0 a 17 anos; vazio = não se aplica (null) */
const idadeOpcional = z
  .string()
  .trim()
  .refine((v) => v === "" || (/^\d{1,2}$/.test(v) && Number(v) <= 17), "Informe uma idade de 0 a 17 anos.")
  .transform((v) => (v === "" ? null : Number(v)));

const dataHora = (rotulo: string) =>
  z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, `Informe ${rotulo}.`)
    .transform(deInputDataHora);

export const eventoSchema = enderecoSchema
  .extend({
    titulo: textoObrigatorio("o título").pipe(z.string().min(3, "Título muito curto.")),
    descricao: textoOpcional(2000),
    inicio: dataHora("a data e hora de início"),
    fim: dataHora("a data e hora de término"),
    // último dia para se inscrever e pagar; vazio = até o término do evento
    inscricoes_ate: z
      .string()
      .refine((v) => v === "" || /^\d{4}-\d{2}-\d{2}$/.test(v), "Informe uma data válida.")
      .transform((v) => v || null),
    // máscara "1.234,56"; vazio = evento gratuito (null)
    valor: z
      .string()
      .transform(lerMoeda)
      .refine((v) => v === null || v > 0, "O valor deve ser maior que zero (deixe vazio se for gratuito)."),
    responsavel_id: z.uuid("Selecione o responsável."),
    publico: z.enum(["todos", "homens", "mulheres"], { error: "Selecione o público." }),
    // limite de inscrições; vazio = sem limite. Lotou, as próximas vão para a fila de espera
    vagas: z
      .string()
      .trim()
      .refine((v) => v === "" || (/^\d+$/.test(v) && Number(v) > 0 && Number(v) <= 100000), "Informe um número de vagas válido.")
      .transform((v) => (v === "" ? null : Number(v))),
    // PIX próprio do evento (opcional; sem ele, vale o PIX da igreja)
    pix_chave: textoOpcional(100),
    pix_tipo: z
      .enum(["", "cnpj", "cpf", "email", "telefone", "aleatoria"])
      .transform((v) => (v === "" ? null : v)),
    pix_recebedor: textoOpcional(25),
    // cartaz/arte do evento no bucket do site (opcional)
    imagem_path: z
      .string()
      .nullable()
      .transform((v) => v || null),
    // evento pago: crianças até essa idade não pagam / pagam meia (vazio = não tem)
    gratis_ate_idade: idadeOpcional,
    meia_ate_idade: idadeOpcional,
  })
  .refine((e) => new Date(e.fim) > new Date(e.inicio), {
    message: "O término deve ser depois do início.",
    path: ["fim"],
  })
  .refine((e) => !e.inscricoes_ate || e.inscricoes_ate <= paraInputDataHora(e.fim).slice(0, 10), {
    message: "A data limite não pode ser depois do término do evento.",
    path: ["inscricoes_ate"],
  })
  .refine((e) => !e.pix_chave || e.pix_tipo, { message: "Selecione o tipo da chave.", path: ["pix_tipo"] })
  .refine((e) => e.meia_ate_idade === null || e.gratis_ate_idade === null || e.meia_ate_idade > e.gratis_ate_idade, {
    message: "A idade da meia entrada deve ser maior que a do não pagante.",
    path: ["meia_ate_idade"],
  })
  // evento gratuito não tem meia nem não pagante
  .transform((e) => (e.valor === null ? { ...e, gratis_ate_idade: null, meia_ate_idade: null } : e));

export type EventoInput = z.input<typeof eventoSchema>;

export const EVENTO_VAZIO: EventoInput = {
  ...ENDERECO_VAZIO,
  titulo: "",
  descricao: "",
  inicio: "",
  fim: "",
  inscricoes_ate: "",
  valor: "",
  responsavel_id: "",
  publico: "todos",
  vagas: "",
  pix_chave: "",
  pix_tipo: "",
  pix_recebedor: "",
  imagem_path: null,
  gratis_ate_idade: "",
  meia_ate_idade: "",
};
