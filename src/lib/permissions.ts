import type { Profile, Role } from "./types";

// Espelha as regras da RLS para decidir o que mostrar na interface.
// A garantia de verdade é sempre o banco: isto só esconde o que não é permitido.

export const ROLE_LABEL: Record<Role, string> = {
  ADMIN: "Administrador",
  PASTOR: "Pastor",
  TESOUREIRO: "Tesoureiro",
  LIDER_MINISTERIO: "Líder de ministério",
  MEMBRO: "Membro",
};

export function isAdmin(role: Role): boolean {
  return role === "ADMIN";
}

export function isAdminOrPastor(role: Role): boolean {
  return role === "ADMIN" || role === "PASTOR";
}

/** Papéis que sempre acessam o financeiro; os demais, só com acesso_financeiro marcado */
export const ROLES_FINANCEIRO: Role[] = ["ADMIN", "TESOUREIRO"];

/** Quem acessa o financeiro (espelha koinonia_pode_financeiro() no banco) */
export function podeFinanceiro(profile: Pick<Profile, "role" | "ativo" | "acesso_financeiro">): boolean {
  return profile.ativo && (ROLES_FINANCEIRO.includes(profile.role) || profile.acesso_financeiro);
}

/**
 * Liderança: gerencia escalas, eventos, avisos, cantina, GCs, ministérios,
 * visitantes, notificações, acervo e conteúdo do site (espelha
 * koinonia_is_lideranca() no banco). Financeiro e usuários ficam de fora.
 */
export const ROLES_LIDERANCA: Role[] = ["ADMIN", "PASTOR", "LIDER_MINISTERIO"];

export function isLideranca(role: Role): boolean {
  return ROLES_LIDERANCA.includes(role);
}

/** Quem vê e cadastra visitantes (espelha koinonia_pode_visitantes() no banco) */
export const ROLES_VISITANTES: Role[] = ROLES_LIDERANCA;
