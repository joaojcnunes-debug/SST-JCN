"use client";

import { AlertTriangle, Info } from "lucide-react";
import type { Conquista } from "@/lib/apresentacao/secoesE4";
import type { SecaoConclusao, SecaoPrograma } from "@/lib/apresentacao/secoesE4b";
import type { Faixa } from "@/lib/apresentacao/periodo";
import { BarrasVerticais, CartaoGrafico, COR_ATENCAO, COR_PRINCIPAL, COR_SECUNDARIA, fmtNum, Numero } from "./Graficos";
import { ListaManual } from "./SecoesE4";

const COR_TERCEIRA = "#0ea5e9";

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

const valor = (v: number, unidade: string) => (unidade === "h" ? `${fmtNum(v)} h` : fmtNum(v, 0));

// ─── 13 · Evolução do Programa ────────────────────────────────────────────────────────────────────────────────────────

export function ConteudoPrograma({ d, mesFechado }: { d: SecaoPrograma; mesFechado: string }) {
  if (!d.inicio) return <Vazio texto="Nenhum registro ainda" />;
  const carregando = d.bancoCarregado ? undefined : "Carregando…";
  return (
    <>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
        <Numero titulo="No painel desde" valor={d.inicio} sub="1º registro (empresa, inspeção, documento ou uso)" />
        {d.totais.map((t) => (
          <Numero key={t.chave} titulo={t.titulo} valor={t.valor == null ? null : fmtNum(t.valor, 0)} sub="Desde o início" semDados={carregando} />
        ))}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <CartaoGrafico pergunta="Como o sistema chegou até aqui?" leitura="Marcos deduzidos dos próprios dados e as entregas publicadas nas Novidades.">
          <ol className="relative ml-2 space-y-3 border-l border-gray-200 pl-4">
            {d.marcos.map((m, i) => (
              <li key={i} className="relative">
                <span className="absolute -left-[21px] top-1.5 size-2.5 rounded-full bg-[var(--color-marca-primary)]" />
                <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-400 apresentando:text-sm">{m.quando}</p>
                <p className="text-sm font-semibold text-gray-900 apresentando:text-lg">{m.titulo}</p>
                <p className="text-xs text-gray-500 apresentando:text-sm">{m.evidencia}</p>
              </li>
            ))}
          </ol>
        </CartaoGrafico>
        <div className="grid gap-4 lg:col-span-2">
          <CartaoGrafico pergunta="Quanto o painel produziu por mês?" leitura="Inspeções concluídas, documentos concluídos e documentos associados.">
            <BarrasVerticais
              dados={d.meses}
              categoria="mes"
              casas={0}
              series={[
                { chave: "inspecoes", rotulo: "Inspeções", cor: COR_PRINCIPAL },
                { chave: "documentos", rotulo: "Documentos", cor: COR_SECUNDARIA },
                { chave: "associados", rotulo: "Associados", cor: COR_TERCEIRA },
              ]}
            />
          </CartaoGrafico>
          <CartaoGrafico pergunta="Quantas horas por mês?" leitura="Horas de uso do painel (Presença) e horas apontadas em documentos e campo.">
            <BarrasVerticais
              dados={d.meses}
              categoria="mes"
              unidade="h"
              series={[
                { chave: "horasAtivas", rotulo: "Uso do painel", cor: COR_PRINCIPAL },
                { chave: "horasApontadas", rotulo: "Apontadas", cor: COR_ATENCAO },
              ]}
            />
          </CartaoGrafico>
        </div>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <CartaoGrafico pergunta="Quem mexe no painel: pessoas ou o sistema?" leitura="Registros da Auditoria por mês: ações de pessoas × automáticas do servidor (agenda Google, SLA, gatilhos).">
          {d.bancoCarregado ? (
            <BarrasVerticais
              dados={d.meses}
              categoria="mes"
              casas={0}
              empilhado
              series={[
                { chave: "eventosPessoas", rotulo: "Pessoas", cor: COR_PRINCIPAL },
                { chave: "eventosAuto", rotulo: "Automático", cor: COR_SECUNDARIA },
              ]}
            />
          ) : (
            <Vazio texto="Carregando…" />
          )}
        </CartaoGrafico>
        <CartaoGrafico pergunta="Quantas pessoas usaram o painel?" leitura="Pessoas que entraram ao menos uma vez no mês (Presença) e empresas cadastradas.">
          {d.bancoCarregado ? (
            <BarrasVerticais
              dados={d.meses}
              categoria="mes"
              casas={0}
              series={[
                { chave: "pessoasAtivas", rotulo: "Pessoas ativas", cor: COR_PRINCIPAL },
                { chave: "empresasTotal", rotulo: "Empresas cadastradas", cor: COR_SECUNDARIA },
              ]}
            />
          ) : (
            <Vazio texto="Carregando…" />
          )}
        </CartaoGrafico>
      </div>

      <h3 className="mt-6 text-sm font-bold text-gray-900 apresentando:text-xl">Antes × agora</h3>
      <p className="text-xs text-gray-500 apresentando:text-base">O 1º mês completo com dado ao lado do último mês completo.</p>
      <div className="mt-2 grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">
        {d.antesAgora.map((a) => (
          <div key={a.chave} className="glass flex flex-col rounded-2xl p-4 apresentando:p-6">
            <p className="text-sm font-medium text-gray-600 apresentando:text-lg">{a.titulo}</p>
            {a.antes && a.agora ? (
              <>
                <p className="mt-1 flex items-baseline gap-2 tabular-nums">
                  <span className="text-lg text-gray-400 apresentando:text-2xl">{valor(a.antes.valor, a.unidade)}</span>
                  <span className="text-gray-300">→</span>
                  <span className="text-3xl font-black text-gray-900 apresentando:text-5xl">{valor(a.agora.valor, a.unidade)}</span>
                </p>
                <p className="mt-1 text-xs text-gray-500 apresentando:text-sm">
                  {a.antes.mes} → {a.agora.mes}
                  {a.variacao?.pct != null ? (
                    <b className={a.variacao.melhorou ? "ml-1 text-green-600" : a.variacao.melhorou === false ? "ml-1 text-amber-600" : "ml-1"}>
                      {a.variacao.sentido === "subiu" ? "▲" : a.variacao.sentido === "caiu" ? "▼" : "="} {fmtNum(Math.abs(a.variacao.pct))}%
                    </b>
                  ) : null}
                </p>
              </>
            ) : (
              <>
                <p className="mt-2 text-2xl font-semibold italic text-gray-400">Sem dados</p>
                <p className="mt-1 text-[11px] text-gray-400">{d.bancoCarregado || a.chave === "inspecoes" || a.chave === "documentos" || a.chave === "horas_apontadas" ? "Ainda não há dois meses completos para comparar" : "Carregando…"}</p>
              </>
            )}
          </div>
        ))}
      </div>

      <div className="mt-4">
        <CartaoGrafico pergunta="Como o Pulso de Segurança evoluiu?" leitura="Nota do Pulso no fechamento de cada mês (foto mensal, toda a carteira).">
          {d.pulso.length ? (
            <BarrasVerticais dados={d.pulso} categoria="mes" casas={0} series={[{ chave: "valor", rotulo: "Pulso", cor: COR_PRINCIPAL }]} altura={180} />
          ) : (
            <Vazio texto={`Sem dados: a foto mensal começa a ser gravada com o fechamento de ${mesFechado}`} />
          )}
        </CartaoGrafico>
      </div>
      <Nota>
        Esta seção não depende do período escolhido: vai do 1º registro até hoje (até 36 meses). Presença e Auditoria são do sistema todo; as demais séries seguem a unidade escolhida.
      </Nota>
    </>
  );
}

// ─── 14 · Conclusão ───────────────────────────────────────────────────────────────────────────────────────────────────

export function ConteudoConclusao({ d, proximos, podeGravar, faixa, unidade }: { d: SecaoConclusao; proximos: Conquista[] | null; podeGravar: boolean; faixa: Faixa; unidade: string }) {
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <CartaoGrafico className="lg:col-span-2" pergunta="O que o período mostrou?" leitura="Resumo montado com os números das seções anteriores.">
        {d.frases.length ? (
          <div className="space-y-2 text-base leading-relaxed text-gray-800 apresentando:text-2xl apresentando:leading-relaxed">
            {d.frases.map((f, i) => (
              <p key={i}>{f}</p>
            ))}
          </div>
        ) : (
          <Vazio texto="Carregando…" />
        )}
      </CartaoGrafico>
      <CartaoGrafico pergunta="Onde prestar atenção?" leitura="Detectado automaticamente.">
        {d.atencao.length ? (
          <ul className="space-y-2">
            {d.atencao.map((a) => (
              <li key={a.chave} className="flex items-start gap-2 rounded-xl bg-amber-50/70 p-3 apresentando:p-4">
                <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600 apresentando:size-6" />
                <div>
                  <p className="text-sm font-semibold text-gray-900 apresentando:text-lg">{a.titulo}</p>
                  <p className="text-xs text-gray-600 apresentando:text-base">{a.texto}</p>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <Vazio texto="Nenhum ponto de atenção" />
        )}
      </CartaoGrafico>
      <CartaoGrafico className="lg:col-span-3" pergunta="Próximos passos" leitura="Combinados para o próximo período (registrados antes da reunião).">
        {proximos == null ? (
          <Vazio texto="Carregando…" />
        ) : (
          <ListaManual itens={proximos} podeGravar={podeGravar} tipo="PROXIMOS_PASSOS" faixa={faixa} unidade={unidade} vazio="Nenhum próximo passo registrado para este período" />
        )}
      </CartaoGrafico>
    </div>
  );
}
