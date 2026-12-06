"use client";

import { useState } from "react";
import { Award, Info, Pencil, Plus, Trash2, Trophy } from "lucide-react";
import type { Conquista, SecaoConquistas, SecaoRecordes, SecaoTecnicos, TipoConquista } from "@/lib/apresentacao/secoesE4";
import { mesDoPeriodoRef, periodoRefDoMes } from "@/lib/apresentacao/secoesE4";
import { rotuloMesAbs } from "@/lib/dashboard/mes";
import type { Faixa } from "@/lib/apresentacao/periodo";
import { useExcluirConquista, useSalvarConquista } from "@/lib/hooks/useConquistas";
import { BarrasHorizontais, BarrasVerticais, CartaoGrafico, COR_PRINCIPAL, COR_SECUNDARIA, fmtNum, Numero } from "./Graficos";

const pl = (n: number, um: string, varios: string) => `${n.toLocaleString("pt-BR")} ${n === 1 ? um : varios}`;

function Nota({ children }: { children: React.ReactNode }) {
  return (
    <p className="mt-3 flex items-start gap-1.5 text-xs text-gray-500 apresentando:text-base">
      <Info className="mt-0.5 size-4 shrink-0" />
      <span>{children}</span>
    </p>
  );
}

function Vazio({ texto = "Sem dados" }: { texto?: string }) {
  return <p className="py-8 text-center text-sm italic text-gray-400 apresentando:text-lg">{texto}</p>;
}

// ─── 10 · Melhor mês e recordes ───────────────────────────────────────────────────────────────────────────────────────

const valorRecorde = (v: number | null, unidade: string) =>
  v == null ? null : unidade === "%" ? `${fmtNum(v)}%` : unidade === "h" ? (v < 1 ? `${Math.round(v * 60)} min` : `${fmtNum(v, 2)} h`) : fmtNum(v, 0);

export function ConteudoRecordes({ d }: { d: SecaoRecordes }) {
  const m = d.melhorMes;
  return (
    <>
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="glass flex flex-col justify-center rounded-2xl p-5 apresentando:p-8">
          <p className="flex items-center gap-2 text-sm font-medium text-gray-600 apresentando:text-lg">
            <Trophy className="size-4 text-amber-500 apresentando:size-6" /> Melhor mês dos últimos 12
          </p>
          {m ? (
            <>
              <p className="mt-1 text-4xl font-black tracking-tight text-gray-900 apresentando:text-6xl">{m.mes}</p>
              <p className="mt-1 text-sm text-gray-600 apresentando:text-xl">
                {pl(m.inspecoes, "inspeção", "inspeções")} + {pl(m.documentos, "documento", "documentos")} = <b>{fmtNum(m.total, 0)}</b>
              </p>
              <p className="mt-2 text-xs text-gray-500 apresentando:text-base">
                Mais inspeções: {d.melhorInspecoes ? `${d.melhorInspecoes.mes} (${fmtNum(d.melhorInspecoes.inspecoes, 0)})` : "Sem dados"} · Mais documentos:{" "}
                {d.melhorDocumentos ? `${d.melhorDocumentos.mes} (${fmtNum(d.melhorDocumentos.documentos, 0)})` : "Sem dados"}
              </p>
            </>
          ) : (
            <p className="mt-2 text-2xl font-semibold italic text-gray-400">Sem dados</p>
          )}
        </div>
        <CartaoGrafico className="lg:col-span-2" pergunta="Qual foi o melhor mês?" leitura="Inspeções e documentos concluídos por mês; o mês mais forte em destaque.">
          <BarrasVerticais
            dados={d.meses}
            categoria="mes"
            casas={0}
            empilhado
            destaque={m ? (x) => x.melhor : undefined}
            series={[
              { chave: "inspecoes", rotulo: "Inspeções", cor: COR_PRINCIPAL },
              { chave: "documentos", rotulo: "Documentos", cor: COR_SECUNDARIA },
            ]}
          />
        </CartaoGrafico>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {d.recordes.map((r) => (
          <Numero
            key={r.chave}
            titulo={r.titulo}
            valor={valorRecorde(r.valor, r.unidade)}
            semDados={r.semDados}
            sub={r.mes ? `${r.mes}${r.casos ? ` · ${pl(r.casos, "documento", "documentos")}` : ""}${r.noPeriodo && r.bateuAnterior ? " · recorde no período" : ""}` : undefined}
          />
        ))}
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Numero titulo="Técnico com mais visitas novas" valor={d.destaques.tecnico?.nome ?? null} sub={d.destaques.tecnico ? pl(d.destaques.tecnico.novas, "visita nova", "visitas novas") + " no período" : undefined} semDados="Nenhuma visita nova no período" />
        <Numero titulo="ADM com mais documentos" valor={d.destaques.adm?.nome ?? null} sub={d.destaques.adm ? pl(d.destaques.adm.total, "documento concluído", "documentos concluídos") + " no período" : undefined} semDados="Nenhum documento concluído no período" />
        <Numero titulo="Maior redução de pendências" valor={d.reducaoPendencias ? fmtNum(d.reducaoPendencias.valor, 0) : null} semDados="Começa a contar com a foto mensal das pendências" />
      </div>
      <Nota>Recordes de todo o histórico do sistema (até 36 meses). Tempo médio e % no prazo só contam meses com 3 ou mais documentos.</Nota>
    </>
  );
}

// ─── 11 · Conquistas ──────────────────────────────────────────────────────────────────────────────────────────────────

function mesesDaFaixa(f: Faixa) {
  const out: number[] = [];
  for (let m = f.fim; m >= f.ini; m--) out.push(m);
  return out;
}

/** Formulário simples (fica fora do modo apresentação e do PDF). Serve para conquistas e próximos passos. */
export function FormConquista({ tipo, faixa, unidade, editando, onFechar }: { tipo: TipoConquista; faixa: Faixa; unidade: string; editando?: Conquista | null; onFechar: () => void }) {
  const salvar = useSalvarConquista();
  const [mes, setMes] = useState(editando ? mesDoPeriodoRef(editando.periodo_ref) : faixa.fim);
  const [titulo, setTitulo] = useState(editando?.titulo ?? "");
  const [descricao, setDescricao] = useState(editando?.descricao ?? "");
  const [soUnidade, setSoUnidade] = useState(editando ? !!editando.unidade_id : !!unidade);
  const meses = mesesDaFaixa(faixa);
  if (!meses.includes(mes)) meses.unshift(mes);
  const conquista = tipo === "CONQUISTA";

  return (
    <form
      className="glass mt-4 space-y-3 rounded-2xl p-4 apresentando:hidden print:hidden"
      onSubmit={(ev) => {
        ev.preventDefault();
        if (!titulo.trim()) return;
        salvar.mutate(
          { id: editando?.id, tipo, periodo_ref: periodoRefDoMes(mes), unidade_id: soUnidade ? unidade || editando?.unidade_id || null : null, titulo, descricao: descricao || null },
          { onSuccess: onFechar },
        );
      }}
    >
      <div className="grid gap-3 sm:grid-cols-[1fr_160px]">
        <label className="text-xs font-medium text-gray-600">
          {conquista ? "Conquista" : "Próximo passo"}
          <input
            autoFocus
            required
            maxLength={160}
            value={titulo}
            onChange={(e) => setTitulo(e.target.value)}
            placeholder={conquista ? "Ex.: auditoria do cliente sem nenhuma autuação" : "Ex.: zerar documentos parados há mais de 30 dias"}
            className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900"
          />
        </label>
        <label className="text-xs font-medium text-gray-600">
          Mês
          <select value={mes} onChange={(e) => setMes(Number(e.target.value))} className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900">
            {meses.map((m) => (
              <option key={m} value={m}>
                {rotuloMesAbs(m, true)}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="block text-xs font-medium text-gray-600">
        Detalhe (opcional)
        <textarea value={descricao} maxLength={2000} rows={2} onChange={(e) => setDescricao(e.target.value)} className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900" />
      </label>
      <div className="flex flex-wrap items-center justify-between gap-2">
        {unidade ? (
          <label className="flex items-center gap-2 text-xs text-gray-600">
            <input type="checkbox" checked={soUnidade} onChange={(e) => setSoUnidade(e.target.checked)} /> Só desta unidade
          </label>
        ) : (
          <span className="text-xs text-gray-500">Vale para todas as unidades</span>
        )}
        <div className="flex gap-2">
          <button type="button" onClick={onFechar} className="rounded-lg px-3 py-1.5 text-sm text-gray-600 hover:bg-gray-100">
            Cancelar
          </button>
          <button type="submit" disabled={salvar.isPending || !titulo.trim()} className="rounded-lg bg-[var(--color-marca-primary)] px-3 py-1.5 text-sm font-semibold text-white disabled:opacity-50">
            {salvar.isPending ? "Salvando…" : "Salvar"}
          </button>
        </div>
      </div>
    </form>
  );
}

/** Lista de registros manuais (conquistas ou próximos passos), com editar/excluir para quem grava. */
export function ListaManual({ itens, podeGravar, tipo, faixa, unidade, vazio }: { itens: Conquista[]; podeGravar: boolean; tipo: TipoConquista; faixa: Faixa; unidade: string; vazio: string }) {
  const [editando, setEditando] = useState<Conquista | null>(null);
  const [novo, setNovo] = useState(false);
  const excluir = useExcluirConquista();
  const conquista = tipo === "CONQUISTA";
  return (
    <>
      {itens.length ? (
        <ul className="space-y-2">
          {itens.map((c) => (
            <li key={c.id} className="glass flex items-start gap-3 rounded-xl p-3 apresentando:p-5">
              {conquista ? <Award className="mt-0.5 size-5 shrink-0 text-amber-500 apresentando:size-7" /> : <span className="mt-1.5 size-2 shrink-0 rounded-full bg-[var(--color-marca-primary)]" />}
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-gray-900 apresentando:text-xl">{c.titulo}</p>
                {c.descricao && <p className="mt-0.5 whitespace-pre-line text-sm text-gray-600 apresentando:text-base">{c.descricao}</p>}
                <p className="mt-0.5 text-[11px] text-gray-400 apresentando:text-sm">{rotuloMesAbs(mesDoPeriodoRef(c.periodo_ref), true)}</p>
              </div>
              {podeGravar && (
                <div className="flex shrink-0 gap-1 apresentando:hidden print:hidden">
                  <button type="button" title="Editar" aria-label="Editar" onClick={() => { setNovo(false); setEditando(c); }} className="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700">
                    <Pencil className="size-4" />
                  </button>
                  <button
                    type="button"
                    title="Excluir"
                    aria-label="Excluir"
                    disabled={excluir.isPending}
                    onClick={() => {
                      if (window.confirm(`Excluir "${c.titulo}"?`)) excluir.mutate(c.id);
                    }}
                    className="rounded p-1 text-gray-400 hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <Vazio texto={vazio} />
      )}
      {podeGravar && !novo && !editando && (
        <button type="button" onClick={() => setNovo(true)} className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-dashed border-gray-300 px-3 py-1.5 text-sm font-medium text-gray-600 hover:bg-gray-50 apresentando:hidden print:hidden">
          <Plus className="size-4" /> {conquista ? "Registrar conquista" : "Adicionar próximo passo"}
        </button>
      )}
      {(novo || editando) && <FormConquista key={editando?.id ?? "novo"} tipo={tipo} faixa={faixa} unidade={unidade} editando={editando} onFechar={() => { setNovo(false); setEditando(null); }} />}
    </>
  );
}

export function ConteudoConquistas({ d, podeGravar, faixa, unidade }: { d: SecaoConquistas; podeGravar: boolean; faixa: Faixa; unidade: string }) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <CartaoGrafico pergunta="O que o sistema registrou?" leitura="Conquistas calculadas a partir dos números do período.">
        {d.automaticas.length ? (
          <ul className="space-y-2">
            {d.automaticas.map((a) => (
              <li key={a.chave} className="flex items-start gap-3 rounded-xl bg-amber-50/70 p-3 apresentando:p-5">
                <Trophy className="mt-0.5 size-5 shrink-0 text-amber-500 apresentando:size-7" />
                <div>
                  <p className="font-semibold text-gray-900 apresentando:text-xl">{a.titulo}</p>
                  <p className="text-sm text-gray-600 apresentando:text-base">{a.detalhe}</p>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <Vazio texto="Nenhuma conquista automática neste período" />
        )}
      </CartaoGrafico>
      <CartaoGrafico pergunta="O que a equipe quer destacar?" leitura="Conquistas que o sistema não mede (cliente novo, auditoria, elogio, certificação).">
        {d.manuais == null ? <Vazio texto="Carregando…" /> : <ListaManual itens={d.manuais} podeGravar={podeGravar} tipo="CONQUISTA" faixa={faixa} unidade={unidade} vazio="Nenhuma conquista registrada neste período" />}
      </CartaoGrafico>
    </div>
  );
}

// ─── 12 · Indicadores técnicos ────────────────────────────────────────────────────────────────────────────────────────

export function ConteudoTecnicos({ d }: { d: SecaoTecnicos }) {
  if (!d.status.length && !d.blocos.length) return <Vazio texto="Nenhum indicador técnico com dados neste período" />;
  return (
    <>
      {d.status.length > 0 && (
        <CartaoGrafico pergunta="Como estão os documentos de cada ferramenta?" leitura="Documentos do período por ferramenta: concluídos e em andamento.">
          <BarrasHorizontais
            dados={d.status}
            categoria="ferramenta"
            series={[
              { chave: "concluidos", rotulo: "Concluídos", cor: COR_PRINCIPAL },
              { chave: "andamento", rotulo: "Em andamento", cor: COR_SECUNDARIA },
            ]}
          />
        </CartaoGrafico>
      )}
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        {d.blocos.map((b) => (
          <CartaoGrafico key={b.chave} pergunta={b.titulo} leitura={b.leitura}>
            {b.numeros.length > 0 && (
              <div className="flex flex-wrap gap-x-6 gap-y-2">
                {b.numeros.map((n) => (
                  <div key={n.rotulo}>
                    <p className="text-2xl font-black tabular-nums text-gray-900 apresentando:text-4xl">{fmtNum(n.valor, 0)}</p>
                    <p className="text-xs text-gray-500 apresentando:text-sm">{n.rotulo}</p>
                  </div>
                ))}
              </div>
            )}
            {b.barras && b.barras.length > 0 && (
              <div className={b.numeros.length ? "mt-3" : ""}>
                <BarrasHorizontais dados={b.barras} categoria="rotulo" series={[{ chave: "valor", rotulo: "Quantidade", cor: COR_PRINCIPAL }]} />
              </div>
            )}
          </CartaoGrafico>
        ))}
      </div>
      <Nota>
        Números da função dos Indicadores de Segurança, no mesmo recorte. Só aparecem os indicadores com dados no período.
        {d.semResponsavel ? " Com colaborador, a análise de químicos fica de fora (não tem responsável cadastrado)." : ""}
      </Nota>
    </>
  );
}
