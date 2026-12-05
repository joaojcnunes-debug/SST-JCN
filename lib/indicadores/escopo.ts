/**
 * Empresas que entram na conta: as vinculadas do Técnico e/ou as da unidade ativa.
 * `null` = sem filtro; `[]` = nenhuma empresa (contagem zero sem consultar).
 */
export function idsDoEscopo(
  vinculadas: readonly string[] | null,
  daUnidade: readonly string[] | null,
): string[] | null {
  if (!vinculadas && !daUnidade) return null;
  if (vinculadas && daUnidade) {
    const un = new Set(daUnidade);
    return vinculadas.filter((id) => un.has(id));
  }
  return [...(vinculadas ?? daUnidade ?? [])];
}
