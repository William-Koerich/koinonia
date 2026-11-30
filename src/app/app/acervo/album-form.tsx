"use client";

import Link from "next/link";
import { Controller } from "react-hook-form";
import { SubmitButton } from "@/components/forms/submit-button";
import { useActionForm } from "@/components/forms/use-action-form";
import { Button } from "@/components/ui/button";
import { Field, FieldContent, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { albumSchema, type AlbumInput } from "@/lib/validation/acervo";
import { salvarAlbum } from "./actions";

export function AlbumForm({ id, valores }: { id?: string; valores: AlbumInput }) {
  const { form, pending, onSubmit } = useActionForm({
    schema: albumSchema,
    defaultValues: valores,
    action: (v) => salvarAlbum(id ?? null, v),
  });
  const { errors } = form.formState;

  return (
    <form onSubmit={onSubmit} noValidate>
      <FieldGroup>
        <div className="grid gap-4 sm:grid-cols-[1fr_12rem]">
          <Field data-invalid={!!errors.titulo}>
            <FieldLabel htmlFor="titulo">Título</FieldLabel>
            <Input id="titulo" placeholder="Ex.: Culto de domingo" aria-invalid={!!errors.titulo} {...form.register("titulo")} />
            <FieldError errors={[errors.titulo]} />
          </Field>
          <Field data-invalid={!!errors.data}>
            <FieldLabel htmlFor="data">Data</FieldLabel>
            <Input id="data" type="date" aria-invalid={!!errors.data} {...form.register("data")} />
            <FieldError errors={[errors.data]} />
          </Field>
        </div>

        <Field data-invalid={!!errors.drive_link}>
          <FieldLabel htmlFor="drive_link">Link da pasta do Google Drive</FieldLabel>
          <Input
            id="drive_link"
            inputMode="url"
            placeholder="https://drive.google.com/drive/folders/..."
            aria-invalid={!!errors.drive_link}
            {...form.register("drive_link")}
          />
          <FieldDescription>
            No Drive, clique com o botão direito na pasta → <strong>Compartilhar</strong> → em “Acesso geral”, escolha{" "}
            <strong>Qualquer pessoa com o link</strong> (leitor) → <strong>Copiar link</strong>. As fotos aparecem aqui
            direto da pasta; fotos novas entram sozinhas.
          </FieldDescription>
          <FieldError errors={[errors.drive_link]} />
        </Field>

        <Field data-invalid={!!errors.descricao}>
          <FieldLabel htmlFor="descricao">Descrição</FieldLabel>
          <Textarea id="descricao" rows={3} placeholder="Opcional" {...form.register("descricao")} />
          <FieldError errors={[errors.descricao]} />
        </Field>

        <Controller
          control={form.control}
          name="publico"
          render={({ field }) => (
            <Field orientation="horizontal">
              <FieldContent>
                <FieldLabel htmlFor="publico">Mostrar no site</FieldLabel>
                <FieldDescription>Desligado, só os membros veem (na área logada).</FieldDescription>
              </FieldContent>
              <Switch id="publico" checked={field.value} onCheckedChange={field.onChange} />
            </Field>
          )}
        />

        <div className="flex gap-2">
          <SubmitButton pending={pending}>Salvar</SubmitButton>
          <Button asChild variant="outline">
            <Link href={id ? `/app/acervo/${id}` : "/app/acervo"}>Cancelar</Link>
          </Button>
        </div>
      </FieldGroup>
    </form>
  );
}
