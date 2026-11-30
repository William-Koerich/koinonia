import type { Metadata } from "next";
import { Suspense } from "react";
import { AppSidebar } from "@/components/app/app-sidebar";
import { RegistrarServiceWorker } from "@/components/app/notificacoes-push";
import { Separator } from "@/components/ui/separator";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { Skeleton } from "@/components/ui/skeleton";
import { requireProfile } from "@/lib/auth";
import { podeFinanceiro } from "@/lib/permissions";
import { acessoVisitantes } from "@/lib/visitantes";

export const metadata: Metadata = {
  title: { default: "Minha área", template: "%s | Minha área" },
  robots: { index: false },
};

export default function AppLayout({ children }: LayoutProps<"/app">) {
  return (
    // A sessão é lida na requisição: o shell estático é só o esqueleto
    <Suspense fallback={<AppShellSkeleton />}>
      <AppShell>{children}</AppShell>
    </Suspense>
  );
}

async function AppShell({ children }: { children: React.ReactNode }) {
  const profile = await requireProfile();
  // o menu de Visitantes abre para quem está na Porta Principal no dia e para quem acompanha algum visitante
  const liberados = (await acessoVisitantes(profile)) ? ["/app/visitantes"] : [];
  // pastor (ou outro papel) com acesso ao financeiro liberado pelo administrador
  if (podeFinanceiro(profile)) liberados.push("/app/financeiro");

  return (
    <SidebarProvider>
      <RegistrarServiceWorker />
      <AppSidebar nome={profile.nome_completo} role={profile.role} liberados={liberados} />
      <SidebarInset>
        <header className="sticky top-0 z-10 flex h-14 items-center gap-2 border-b bg-background px-4">
          <SidebarTrigger className="-ml-1" />
          <Separator orientation="vertical" className="mr-2 h-4" />
          <span className="text-sm text-muted-foreground">Olá, {profile.nome_completo.split(" ")[0]}</span>
        </header>
        <div className="flex-1 p-4 md:p-6">{children}</div>
      </SidebarInset>
    </SidebarProvider>
  );
}

function AppShellSkeleton() {
  return (
    <div className="flex flex-1">
      <div className="hidden w-64 border-r bg-sidebar p-4 md:block">
        <Skeleton className="mb-6 h-6 w-32" />
        {Array.from({ length: 7 }, (_, i) => (
          <Skeleton key={i} className="mb-3 h-8 w-full" />
        ))}
      </div>
      <div className="flex-1">
        <div className="h-14 border-b" />
        <div className="space-y-4 p-6">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-32 w-full" />
        </div>
      </div>
    </div>
  );
}
