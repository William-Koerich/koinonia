"use client";

import Link from "next/link";
import { Controller, FormProvider } from "react-hook-form";
import { EnderecoFields } from "@/components/forms/endereco-fields";
import { ImagemUpload } from "@/components/forms/imagem-upload";
import { MoedaInput } from "@/components/forms/moeda-input";
import { PessoaCombobox, type PessoaOpcao } from "@/components/forms/pessoa-combobox";
import { SubmitButton } from "@/components/forms/submit-button";
import { useActionForm } from "@/components/forms/use-action-form";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldSeparator } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { TIPOS_CHAVE_PIX } from "@/lib/validation/conteudo";
import { eventoSchema, PUBLICOS, type EventoInput } from "@/lib/validation/evento";
import { salvarEvento } from "./actions";

const SEM_TIPO = "igreja";

export function EventoForm({
  id,
  valores,
  pessoas,
}: {
  id?: string;
  valores: EventoInput;
  pessoas: PessoaOpcao[];
}) {
  const { form, pending, onSubmit } = useActionForm({
    schema: eventoSchema,
    defaultValues: valores,
    action: (v) => salvarEvento(id ?? null, v),
  });
  const { errors } = form.formState;
  const pago = form.watch("valor") !== "";

  return (
    <FormProvider {...form}>
      <form onSubmit={onSubmit} noValidate>
        <FieldGroup>
          <Field data-invalid={!!errors.titulo}>
            <FieldLabel htmlFor="titulo">Título</FieldLabel>
            <Input id="titulo" aria-invalid={!!errors.titulo} {...form.register("titulo")} />
            <FieldError errors={[errors.titulo]} />
          </Field>

          <Field data-invalid={!!errors.descricao}>
            <FieldLabel htmlFor="descricao">Descrição</FieldLabel>
            <Textarea id="descricao" rows={3} placeholder="Opcional" {...form.register("descricao")} />
            <FieldError errors={[errors.descricao]} />
          </Field>

          <Field>
            <FieldLabel>Imagem</FieldLabel>
            <Controller
              control={form.control}
              name="imagem_path"
              render={({ field }) => (
                <ImagemUpload pasta="eventos" proporcao="aspect-video" value={field.value} onChange={field.onChange} />
              )}
            />
            <FieldDescription>Opcional: cartaz ou arte de divulgação. Horizontal, JPG, PNG ou WebP até 5 MB.</FieldDescription>
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field data-invalid={!!errors.inicio}>
              <FieldLabel htmlFor="inicio">Início</FieldLabel>
              <Input id="inicio" type="datetime-local" aria-invalid={!!errors.inicio} {...form.register("inicio")} />
              <FieldError errors={[errors.inicio]} />
            </Field>
            <Field data-invalid={!!errors.fim}>
              <FieldLabel htmlFor="fim">Término</FieldLabel>
              <Input id="fim" type="datetime-local" aria-invalid={!!errors.fim} {...form.register("fim")} />
              <FieldError errors={[errors.fim]} />
            </Field>
          </div>
          <FieldDescription className="-mt-4">Horário de Brasília.</FieldDescription>

          <Field data-invalid={!!errors.inscricoes_ate}>
            <FieldLabel htmlFor="inscricoes_ate">Data limite para inscrição</FieldLabel>
            <Input
              id="inscricoes_ate"
              type="date"
              className="sm:max-w-48"
              aria-invalid={!!errors.inscricoes_ate}
              {...form.register("inscricoes_ate")}
            />
            <FieldDescription>
              Opcional: último dia para se inscrever e pagar. Depois dele, só administradores e o responsável pelo
              evento incluem pessoas. Em branco, as inscrições ficam abertas até o término.
            </FieldDescription>
            <FieldError errors={[errors.inscricoes_ate]} />
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field data-invalid={!!errors.valor}>
              <FieldLabel htmlFor="valor">Valor</FieldLabel>
              <Controller
                control={form.control}
                name="valor"
                render={({ field }) => (
                  <MoedaInput
                    id="valor"
                    value={field.value}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    placeholder="Gratuito"
                    invalido={!!errors.valor}
                  />
                )}
              />
              <FieldDescription>Deixe vazio para evento gratuito.</FieldDescription>
              <FieldError errors={[errors.valor]} />
            </Field>
            <Field data-invalid={!!errors.publico}>
              <FieldLabel htmlFor="publico">Público</FieldLabel>
              <Controller
                control={form.control}
                name="publico"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id="publico" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {PUBLICOS.map((p) => (
                        <SelectItem key={p.value} value={p.value}>
                          {p.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              <FieldError errors={[errors.publico]} />
            </Field>
          </div>

          {pago && (
            <div className="space-y-2">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field data-invalid={!!errors.gratis_ate_idade}>
                  <FieldLabel htmlFor="gratis_ate_idade">Não pagante até (idade)</FieldLabel>
                  <Input
                    id="gratis_ate_idade"
                    inputMode="numeric"
                    placeholder="Ex.: 5"
                    aria-invalid={!!errors.gratis_ate_idade}
                    {...form.register("gratis_ate_idade")}
                  />
                  <FieldError errors={[errors.gratis_ate_idade]} />
                </Field>
                <Field data-invalid={!!errors.meia_ate_idade}>
                  <FieldLabel htmlFor="meia_ate_idade">Meia entrada até (idade)</FieldLabel>
                  <Input
                    id="meia_ate_idade"
                    inputMode="numeric"
                    placeholder="Ex.: 12"
                    aria-invalid={!!errors.meia_ate_idade}
                    {...form.register("meia_ate_idade")}
                  />
                  <FieldError errors={[errors.meia_ate_idade]} />
                </Field>
              </div>
              <FieldDescription>
                Opcionais. Com a idade preenchida, quem se inscreve escolhe quantos ingressos são inteira, meia ou não
                pagante. Em branco, o evento não tem essa opção.
              </FieldDescription>
            </div>
          )}

          <Field data-invalid={!!errors.vagas}>
            <FieldLabel htmlFor="vagas">Vagas</FieldLabel>
            <Input
              id="vagas"
              type="number"
              inputMode="numeric"
              min={1}
              placeholder="Sem limite"
              className="sm:max-w-48"
              aria-invalid={!!errors.vagas}
              {...form.register("vagas")}
            />
            <FieldDescription>
              Opcional. Quando lotar, as próximas inscrições entram numa fila de espera e são chamadas na ordem
              quando alguém desistir.
            </FieldDescription>
            <FieldError errors={[errors.vagas]} />
          </Field>

          <Field data-invalid={!!errors.responsavel_id}>
            <FieldLabel htmlFor="responsavel_id">Responsável</FieldLabel>
            <Controller
              control={form.control}
              name="responsavel_id"
              render={({ field }) => (
                <PessoaCombobox
                  id="responsavel_id"
                  pessoas={pessoas}
                  value={field.value || null}
                  onChange={(v) => field.onChange(v ?? "")}
                  invalido={!!errors.responsavel_id}
                />
              )}
            />
            <FieldError errors={[errors.responsavel_id]} />
          </Field>

          <FieldSeparator>Pagamento (PIX)</FieldSeparator>
          <FieldDescription className="-mt-2">
            Opcional. Preencha se o pagamento deste evento vai para uma chave diferente da igreja — sem isso, a
            inscrição mostra o PIX cadastrado em Conteúdo do site → Contribuição. A chave só aparece para membros
            logados.
          </FieldDescription>
          <div className="grid gap-4 sm:grid-cols-[1fr_2fr]">
            <Field data-invalid={!!errors.pix_tipo}>
              <FieldLabel htmlFor="pix_tipo">Tipo da chave</FieldLabel>
              <Controller
                control={form.control}
                name="pix_tipo"
                render={({ field }) => (
                  <Select value={field.value || SEM_TIPO} onValueChange={(v) => field.onChange(v === SEM_TIPO ? "" : v)}>
                    <SelectTrigger id="pix_tipo" className="w-full" aria-invalid={!!errors.pix_tipo}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={SEM_TIPO}>Usar PIX da igreja</SelectItem>
                      {TIPOS_CHAVE_PIX.map((t) => (
                        <SelectItem key={t.value} value={t.value}>
                          {t.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              <FieldError errors={[errors.pix_tipo]} />
            </Field>
            <Field data-invalid={!!errors.pix_chave}>
              <FieldLabel htmlFor="pix_chave">Chave PIX do evento</FieldLabel>
              <Input id="pix_chave" aria-invalid={!!errors.pix_chave} {...form.register("pix_chave")} />
              <FieldError errors={[errors.pix_chave]} />
            </Field>
          </div>
          <Field data-invalid={!!errors.pix_recebedor}>
            <FieldLabel htmlFor="pix_recebedor">Nome do recebedor</FieldLabel>
            <Input
              id="pix_recebedor"
              maxLength={25}
              placeholder="Como aparece no app do banco (até 25 caracteres)"
              {...form.register("pix_recebedor")}
            />
            <FieldError errors={[errors.pix_recebedor]} />
          </Field>

          <FieldSeparator>Local</FieldSeparator>
          <EnderecoFields />

          <div className="flex gap-2">
            <SubmitButton pending={pending}>Salvar</SubmitButton>
            <Button asChild variant="outline">
              <Link href="/app/eventos">Cancelar</Link>
            </Button>
          </div>
        </FieldGroup>
      </form>
    </FormProvider>
  );
}
