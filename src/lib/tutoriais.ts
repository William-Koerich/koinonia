import { ROLES_LIDERANCA } from "@/lib/permissions";
import { supabaseUrl } from "@/lib/supabase/env";
import type { Role } from "@/lib/types";

/** Versão dos arquivos no bucket: aumente ao reenviar vídeos para furar o cache */
const VERSAO = 1;
const BUCKET = "koinonia-tutoriais";

export type Tutorial = {
  /** Nome do arquivo no bucket (sem extensão): <id>.mp4 e <id>.jpg */
  id: string;
  titulo: string;
  /** Duração em segundos */
  duracao: number;
  /** Papéis que veem o vídeo; ausente = todos */
  papeis?: Role[];
};

export type Topico = { id: string; titulo: string; descricao: string; videos: Tutorial[] };

const LIDERANCA = ROLES_LIDERANCA;
const USUARIOS: Role[] = ["ADMIN", "PASTOR"];

export const TOPICOS: Topico[] = [
  {
    id: "primeiros-passos",
    titulo: "Primeiros passos",
    descricao: "Criar a conta, instalar o app no celular e manter seus dados em dia.",
    videos: [
      { id: "01-criar-conta", titulo: "Criar sua conta e entrar", duracao: 45 },
      { id: "30-instalar-iphone-safari", titulo: "Instalar o app no iPhone pelo Safari", duracao: 57 },
      { id: "31-instalar-iphone-chrome", titulo: "Instalar o app no iPhone pelo Chrome", duracao: 49 },
      { id: "32-instalar-android-chrome", titulo: "Instalar o app no Android pelo Chrome", duracao: 54 },
      { id: "33-instalar-android-outros", titulo: "Instalar no Android: Samsung Internet e outros", duracao: 48 },
      { id: "02-instalar-notificacoes", titulo: "Instalar o app e ativar as notificações", duracao: 52 },
      { id: "03-meu-perfil", titulo: "Atualizar seu perfil e trocar a senha", duracao: 35 },
    ],
  },
  {
    id: "escalas",
    titulo: "Escalas",
    descricao: "Responder quando for escalado, avisar indisponibilidade e montar as escalas.",
    videos: [
      { id: "04-confirmar-escala", titulo: "Confirmar ou recusar sua escala", duracao: 37 },
      { id: "05-indisponibilidade", titulo: "Avisar quando você não pode servir", duracao: 33 },
      { id: "06-pedir-troca", titulo: "Pedir troca de escala", duracao: 41 },
      { id: "17-criar-escala", titulo: "Criar uma escala e escalar pessoas", duracao: 49, papeis: LIDERANCA },
      { id: "18-acompanhar-escala", titulo: "Acompanhar respostas, trocas e ensaio", duracao: 50, papeis: LIDERANCA },
    ],
  },
  {
    id: "eventos",
    titulo: "Eventos",
    descricao: "Inscrição, ingresso com QR Code e organização dos eventos.",
    videos: [
      { id: "07-inscrever-evento", titulo: "Inscrever-se em um evento", duracao: 50 },
      { id: "08-qr-code-evento", titulo: "Usar o QR Code na entrada do evento", duracao: 37 },
      { id: "20-criar-evento", titulo: "Criar um evento", duracao: 53, papeis: LIDERANCA },
      { id: "21-inscritos-checkin", titulo: "Gerenciar inscritos e fazer o check-in", duracao: 43, papeis: LIDERANCA },
    ],
  },
  {
    id: "cantina",
    titulo: "Cantina",
    descricao: "Reservar seu prato e, para a equipe, montar o cardápio e receber.",
    videos: [
      { id: "09-reservar-cantina", titulo: "Reservar na cantina", duracao: 35 },
      { id: "12-cardapio-cantina", titulo: "Montar o cardápio da cantina", duracao: 40 },
      { id: "13-receber-cantina", titulo: "Receber pagamentos e vender na cantina", duracao: 45 },
      { id: "19-criar-cantina", titulo: "Criar uma cantina", duracao: 31, papeis: LIDERANCA },
    ],
  },
  {
    id: "visitantes",
    titulo: "Visitantes",
    descricao: "Receber quem chega pela primeira vez e acompanhar cada visitante.",
    videos: [
      { id: "14-visitantes-porta", titulo: "Cadastrar visitantes na Porta Principal", duracao: 39 },
      { id: "15-acompanhar-visitante", titulo: "Acompanhar um visitante", duracao: 41 },
      { id: "24-cuidar-visitantes", titulo: "Cuidar dos visitantes", duracao: 43, papeis: LIDERANCA },
    ],
  },
  {
    id: "gcs-ministerios",
    titulo: "GCs e ministérios",
    descricao: "Participar de um GC e de um ministério, e organizar as equipes.",
    videos: [
      { id: "10-gc-e-ministerio", titulo: "Escolher seu GC e participar de um ministério", duracao: 39 },
      { id: "16-aprovar-pedidos-ministerio", titulo: "Cuidar da equipe do seu ministério", duracao: 35, papeis: LIDERANCA },
      { id: "25-gcs", titulo: "Criar e organizar os GCs", duracao: 32, papeis: LIDERANCA },
      { id: "26-ministerios", titulo: "Criar ministérios e definir líderes", duracao: 33, papeis: LIDERANCA },
    ],
  },
  {
    id: "avisos-acervo",
    titulo: "Avisos, notificações e acervo",
    descricao: "Ficar por dentro dos avisos e das fotos, e comunicar a igreja.",
    videos: [
      { id: "11-avisos-acervo", titulo: "Avisos e fotos do Acervo", duracao: 34 },
      { id: "22-publicar-aviso", titulo: "Publicar um aviso", duracao: 35, papeis: LIDERANCA },
      { id: "23-notificacoes", titulo: "Enviar notificações e regras automáticas", duracao: 39, papeis: LIDERANCA },
      { id: "27-acervo", titulo: "Criar um álbum no Acervo", duracao: 43, papeis: LIDERANCA },
    ],
  },
  {
    id: "site-usuarios",
    titulo: "Site e usuários",
    descricao: "Atualizar o site da igreja e cuidar das contas de acesso.",
    videos: [
      { id: "28-conteudo-site", titulo: "Editar o conteúdo do site", duracao: 31, papeis: LIDERANCA },
      { id: "29-usuarios", titulo: "Gerenciar os usuários", duracao: 37, papeis: USUARIOS },
    ],
  },
];

/** Tópicos com só os vídeos que o papel pode ver (tópicos vazios saem) */
export function topicosPara(role: Role): Topico[] {
  return TOPICOS.map((t) => ({ ...t, videos: t.videos.filter((v) => !v.papeis || v.papeis.includes(role)) })).filter(
    (t) => t.videos.length > 0,
  );
}

export function urlVideo(id: string): string {
  return `${supabaseUrl}/storage/v1/object/public/${BUCKET}/${id}.mp4?v=${VERSAO}`;
}

export function urlCapa(id: string): string {
  return `${supabaseUrl}/storage/v1/object/public/${BUCKET}/${id}.jpg?v=${VERSAO}`;
}

export function formatarDuracao(segundos: number): string {
  const s = Math.round(segundos);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
