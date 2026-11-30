/**
 * Tempo de trabalho na AEP e na AET (0.3.346, banco v378, 30/11/2026 — pedido do João: "quero que faça o mesmo na AEP e
 * AET considerando o botão de iniciar, concluir e todos os outros que façam sentido"). É o tempo de campo da inspeção
 * (lib/inspecoes/campo.ts) com o laudo no lugar: sessões de uma pessoa, pausa sozinha com 30 min parada, deslocamento e
 * aguardando cliente à parte, concluir fecha as sessões e, sem o play, quem aponta e não é supervisor não edita.
 * Funções puras, testadas em tempo.test.ts.
 */

export type ModuloLaudo = "aep" | "aet";

/** Minutos que quem concluiu tem para desfazer sozinho (o mesmo da inspeção, v314). */
export const MINUTOS_DESFAZER_LAUDO = 10;

const norm = (s: string | null | undefined) =>
  (s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

/** Mesma regra do banco (laudo_sessao_pode): o responsável pela elaboração (pelo nome) ou quem criou o laudo. */
export function apontaTempoNoLaudo(
  rel: { responsavel_elaboracao?: string | null; usuario?: string | null },
  u: { nome?: string | null } | null | undefined,
  authUid: string | null | undefined,
): boolean {
  if (!u && !authUid) return false;
  const nome = norm(u?.nome);
  if (nome && norm(rel.responsavel_elaboracao) === nome) return true;
  return !!authUid && !!rel.usuario && rel.usuario === authUid;
}

/** Quem concluiu ainda pode desfazer (até 10 min, pelo e-mail gravado em concluido_por). */
export function podeDesfazerConclusao(
  rel: { status?: string | null; concluido_em?: string | null; concluido_por?: string | null },
  email: string | null | undefined,
  agora: number,
): boolean {
  if (rel.status !== "CONCLUIDO" || !rel.concluido_em || !rel.concluido_por || !email) return false;
  if (norm(rel.concluido_por) !== norm(email)) return false;
  // O relógio da tela anda de 30 em 30 s (e o do aparelho pode estar adiantado): logo depois de concluir, `agora` pode
  // ficar um pouco antes da conclusão. Isso conta como zero, não como recusa.
  const passou = agora - new Date(rel.concluido_em).getTime();
  return passou <= MINUTOS_DESFAZER_LAUDO * 60_000;
}

/** O status que o laudo volta a ter ao reabrir: a AEP tem "Em andamento"; a AET, só Rascunho. */
export const statusReaberto = (modulo: ModuloLaudo) => (modulo === "aep" ? "EM_ANDAMENTO" : "RASCUNHO");
