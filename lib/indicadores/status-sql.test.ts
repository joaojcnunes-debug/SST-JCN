/**
 * A função SQL ind_status (migration dos indicadores) é ESPELHO de lib/indicadores/status.ts.
 * Este teste lê a migration e falha se as duas listas divergirem.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import * as S from "./status";

function acharMigration(): string {
  for (const pasta of ["supabase/historico", "supabase/migrations"]) {
    if (!existsSync(pasta)) continue;
    for (const nome of readdirSync(pasta)) {
      if (!nome.endsWith(".sql")) continue;
      const texto = readFileSync(join(pasta, nome), "utf8");
      if (texto.includes("function public.ind_status(")) return texto;
    }
  }
  throw new Error("migration com public.ind_status não encontrada");
}

function regrasDoSql(sql: string): Map<string, string[]> {
  const out = new Map<string, string[]>();
  const re = /when '([a-z_0-9]+)\.([a-z]+)'\s+then array\[([^\]]*)\]/g;
  for (const m of sql.matchAll(re)) {
    const valores = [...m[3].matchAll(/'([^']*)'/g)].map((v) => v[1]);
    out.set(`${m[1]}.${m[2]}`, valores);
  }
  return out;
}

const MAPA: Record<string, S.RegraStatus> = {
  inspecao: S.STATUS_INSPECAO,
  conformidade: S.STATUS_CONFORMIDADE,
  nao_conformidade: S.STATUS_NAO_CONFORMIDADE,
  nc_tratativa: S.STATUS_NC_TRATATIVA,
  apreciacao: S.STATUS_APRECIACAO,
  aep: S.STATUS_AEP,
  aet: S.STATUS_AET,
  drps: S.STATUS_DRPS,
  qps: S.STATUS_QPS,
  investigacao: S.STATUS_INVESTIGACAO,
  acao_5w2h: S.STATUS_ACAO_5W2H,
};

test("ind_status (SQL) = lib/indicadores/status.ts", () => {
  const sql = regrasDoSql(acharMigration());
  for (const [modulo, regra] of Object.entries(MAPA)) {
    const grupos: [string, readonly string[]][] = [
      ["pendente", regra.pendente],
      ["concluido", regra.concluido],
      ["cancelado", regra.cancelado],
      ["excluido", regra.excluido ? [regra.excluido] : []],
    ];
    for (const [grupo, esperado] of grupos) {
      assert.deepEqual(sql.get(`${modulo}.${grupo}`) ?? [], [...esperado], `${modulo}.${grupo}`);
    }
  }
  // nada no SQL que não exista no TS
  for (const chave of sql.keys()) assert.ok(MAPA[chave.split(".")[0]], `módulo só no SQL: ${chave}`);
});
