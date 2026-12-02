import { ArrowLeftIcon, ChartNoAxesColumnIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState } from "@/components/app/empty-state";
import { PageHeader } from "@/components/app/page-header";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireRole } from "@/lib/auth";
import { formatarData, formatarDataHora } from "@/lib/format";
import { ROLES_LIDERANCA } from "@/lib/permissions";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Acessos ao acervo" };

const TIPO = { acesso: "Abriu o álbum", download: "Baixou uma foto", drive: "Abriu no Google Drive" } as const;
const RECENTES = 100;

/** Acessos e downloads do acervo: totais por álbum e os registros mais recentes */
export default async function RegistrosAcervoPage({ searchParams }: PageProps<"/app/acervo/registros">) {
  await requireRole(...ROLES_LIDERANCA);
  const { album } = await searchParams;
  const albumId = typeof album === "string" && /^[0-9a-f-]{36}$/i.test(album) ? album : null;

  const supabase = await createClient();
  let recentes = supabase
    .from("koinonia_acervo_registros")
    .select(
      "id, tipo, origem, created_at, album:koinonia_acervo_albuns(titulo), pessoa:koinonia_perfis_basicos!koinonia_acervo_registros_profile_id_fkey(nome_completo)",
    )
    .order("created_at", { ascending: false })
    .limit(RECENTES);
  if (albumId) recentes = recentes.eq("album_id", albumId);

  const [{ data: resumo, error }, { data: registros, error: erroRegistros }] = await Promise.all([
    supabase.rpc("koinonia_acervo_resumo"),
    recentes,
  ]);
  if (error) throw new Error(error.message);
  if (erroRegistros) throw new Error(erroRegistros.message);
  const filtrado = albumId ? resumo.find((a) => a.album_id === albumId) : null;

  return (
    <>
      <Link href="/app/acervo" className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeftIcon className="size-4" /> Acervo
      </Link>
      <PageHeader
        titulo="Acessos e downloads"
        descricao="Quem abriu os álbuns e baixou fotos. Cada pessoa conta uma vez por álbum a cada visita; sem login, aparece como visitante do site."
      />

      {resumo.length === 0 ? (
        <EmptyState icone={ChartNoAxesColumnIcon} titulo="Nenhum álbum no acervo ainda" />
      ) : (
        <div className="space-y-10">
          <div className="overflow-x-auto rounded-xl border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Álbum</TableHead>
                  <TableHead className="text-right">Acessos</TableHead>
                  <TableHead className="text-right">Acessos (30 dias)</TableHead>
                  <TableHead className="text-right">Downloads</TableHead>
                  <TableHead className="text-right">Downloads (30 dias)</TableHead>
                  <TableHead className="text-right">Abriu no Drive</TableHead>
                  <TableHead className="text-right">Membros diferentes</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {resumo.map((a) => (
                  <TableRow key={a.album_id} className={a.album_id === albumId ? "bg-muted/60" : undefined}>
                    <TableCell>
                      <Link href={`/app/acervo/registros?album=${a.album_id}`} className="font-medium hover:underline">
                        {a.titulo}
                      </Link>
                      <p className="flex items-center gap-2 text-xs text-muted-foreground">
                        {formatarData(a.data)}
                        <Badge variant={a.publico ? "default" : "secondary"}>{a.publico ? "No site" : "Só membros"}</Badge>
                      </p>
                    </TableCell>
                    <TableCell className="text-right font-semibold tabular-nums">{a.acessos}</TableCell>
                    <TableCell className="text-right tabular-nums">{a.acessos_30d}</TableCell>
                    <TableCell className="text-right font-semibold tabular-nums">{a.downloads}</TableCell>
                    <TableCell className="text-right tabular-nums">{a.downloads_30d}</TableCell>
                    <TableCell className="text-right tabular-nums">{a.drive}</TableCell>
                    <TableCell className="text-right tabular-nums">{a.pessoas}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-heading text-xl font-semibold">
                {filtrado ? `Registros de “${filtrado.titulo}”` : "Registros recentes"}
              </h2>
              {albumId && (
                <Link href="/app/acervo/registros" className="text-sm underline">
                  Ver todos os álbuns
                </Link>
              )}
            </div>
            {registros.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nenhum acesso registrado ainda.</p>
            ) : (
              <div className="overflow-x-auto rounded-xl border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Quando</TableHead>
                      <TableHead>Quem</TableHead>
                      <TableHead>O quê</TableHead>
                      {!albumId && <TableHead>Álbum</TableHead>}
                      <TableHead>Onde</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {registros.map((r) => (
                      <TableRow key={r.id}>
                        <TableCell className="whitespace-nowrap tabular-nums">{formatarDataHora(r.created_at)}</TableCell>
                        <TableCell>
                          {r.pessoa?.nome_completo ?? <span className="text-muted-foreground">Visitante do site</span>}
                        </TableCell>
                        <TableCell>{TIPO[r.tipo as keyof typeof TIPO]}</TableCell>
                        {!albumId && <TableCell>{r.album?.titulo}</TableCell>}
                        <TableCell>{r.origem === "site" ? "Site" : "App"}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
            {registros.length === RECENTES && (
              <p className="text-xs text-muted-foreground">Mostrando os {RECENTES} registros mais recentes.</p>
            )}
          </section>
        </div>
      )}
    </>
  );
}
