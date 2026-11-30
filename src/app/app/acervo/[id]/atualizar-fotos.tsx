"use client";

import { Loader2Icon, RefreshCwIcon } from "lucide-react";
import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { atualizarFotos } from "../actions";

/** Busca de novo as fotos da pasta (sem esperar o cache de 1h) */
export function AtualizarFotos({ pastaId }: { pastaId: string }) {
  const [pending, startTransition] = useTransition();

  return (
    <Button
      variant="outline"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const result = await atualizarFotos(pastaId);
          if (result.ok) toast.success(result.message);
          else toast.error(result.error);
        })
      }
    >
      {pending ? <Loader2Icon className="animate-spin" /> : <RefreshCwIcon />} Atualizar fotos
    </Button>
  );
}
