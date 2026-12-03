import type { Metadata } from "next";
import { PageHeader } from "@/components/app/page-header";
import { VideoTutorial } from "@/components/app/video-tutorial";
import { Badge } from "@/components/ui/badge";
import { requireProfile } from "@/lib/auth";
import { formatarDuracao, topicosPara, urlCapa, urlVideo } from "@/lib/tutoriais";

export const metadata: Metadata = { title: "Tutoriais" };

export default async function TutoriaisPage() {
  const profile = await requireProfile();
  const topicos = topicosPara(profile.role);

  return (
    <>
      <PageHeader
        titulo="Tutoriais"
        descricao="Vídeos curtos mostrando como usar cada parte do app. No celular, toque em tela cheia para ver melhor."
      />

      <nav aria-label="Tópicos" className="-mx-4 mb-8 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <ul className="flex w-max gap-2 sm:w-auto sm:flex-wrap">
          {topicos.map((t) => (
            <li key={t.id}>
              <a
                href={`#${t.id}`}
                className="inline-flex h-9 items-center rounded-full bg-muted px-4 text-sm font-medium whitespace-nowrap transition-colors hover:bg-accent"
              >
                {t.titulo}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <div className="space-y-12">
        {topicos.map((t) => (
          <section key={t.id} id={t.id} aria-labelledby={`${t.id}-titulo`} className="scroll-mt-20">
            <h2 id={`${t.id}-titulo`} className="font-heading text-xl font-bold">
              {t.titulo}
            </h2>
            <p className="mt-1 mb-4 text-sm text-muted-foreground">{t.descricao}</p>
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {t.videos.map((v) => (
                <article key={v.id} className="overflow-hidden rounded-xl bg-card ring-1 ring-foreground/10">
                  <VideoTutorial src={urlVideo(v.id)} capa={urlCapa(v.id)} titulo={v.titulo} />
                  <div className="flex items-start justify-between gap-3 p-4">
                    <p className="font-medium">{v.titulo}</p>
                    <div className="flex shrink-0 items-center gap-2 text-sm text-muted-foreground">
                      {v.papeis && <Badge variant="secondary">Liderança</Badge>}
                      {v.duracao > 0 && formatarDuracao(v.duracao)}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>
        ))}
      </div>
    </>
  );
}
