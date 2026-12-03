"use client";

import { useRef } from "react";

/** Vídeo leve para celular: só baixa ao tocar e pausa os outros vídeos da página */
export function VideoTutorial({ src, capa, titulo }: { src: string; capa: string; titulo: string }) {
  const ref = useRef<HTMLVideoElement>(null);

  function aoTocar() {
    for (const outro of document.querySelectorAll("video")) {
      if (outro !== ref.current && !outro.paused) outro.pause();
    }
  }

  return (
    <video
      ref={ref}
      src={src}
      poster={capa}
      controls
      playsInline
      preload="none"
      onPlay={aoTocar}
      aria-label={titulo}
      className="aspect-video w-full bg-muted object-contain"
    />
  );
}
