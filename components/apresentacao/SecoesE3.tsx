"use client";

import { Info } from "lucide-react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { BalaoGrafico } from "@/components/ui/BalaoGrafico";
import type { SecaoAtrasos, SecaoEvolucao, SecaoPendencias, SerieEvolucao } from "@/lib/apresentacao/secoesE3";
import { cn } from "@/lib/utils";
import { BarrasHorizontais, BarrasVerticais, CartaoGrafico, COR_ATENCAO, COR_PRINCIPAL, COR_SECUNDARIA, fmtNum, Numero, Rosca } from "./Graficos";

const COR_VENCIDO = "#dc2626";
const COR_BOM = "#16a34a";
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

// ─── 7 · Pendências ───────────────────────────────────────────────────────────────────────────────────────────────────

export function ConteudoPendencias({ d, colaborador }: { d: SecaoPendencias; colaborador: string }) {
  const k = d.kpis;
  const totalAberto = d.faixas.reduce((s, f) => s + f.total, 0);
  const antigas = d.faixas.slice(3).reduce((s, f) => s + f.total, 0);
  return (
    <>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <Numero titulo="Campo aberto" valor={k.campo.toLocaleString("pt-BR")} sub="Inspeções em rascunho ou em andamento" />
        <Numero titulo="Parado há mais de 30 dias" valor={k.parados.toLocaleString("pt-BR")} sub="Das abertas em campo" alerta={k.parados > 0} />
        <Numero titulo="Documento não iniciado" valor={k.naoIniciados.toLocaleString("pt-BR")} sub="Atribuído, campo concluído" />
        <Numero titulo="Em elaboração" valor={k.emElaboracao.toLocaleString("pt-BR")} />
        <Numero titulo="Críticas / urgentes" valor={k.criticas.toLocaleString("pt-BR")} sub="Prioridade efetiva" alerta={k.criticas > 0} />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <CartaoGrafico
          pergunta="Há quanto tempo está aberto?"
          leitura={totalAberto ? `${pl(totalAberto, "item aberto", "itens abertos")} hoje; ${pl(antigas, "está", "estão")} há mais de 30 dias.` : "Nenhum item aberto hoje."}
        >
          <BarrasVerticais dados={d.faixas} categoria="faixa" casas={0} series={[{ chave: "total", rotulo: "Itens abertos", cor: COR_PRINCIPAL }]} />
        </CartaoGrafico>
        <CartaoGrafico pergunta="Quem está com mais pendências?" leitura={d.pessoas.length ? "Campo aberto, documento não iniciado e em elaboração, por pessoa (hoje)." : undefined}>
          {d.pessoas.length ? (
            <BarrasHorizontais
              dados={d.pessoas}
              categoria="pessoa"
              series={[
                { chave: "campo", rotulo: "Campo aberto", cor: COR_SECUNDARIA },
                { chave: "naoIniciados", rotulo: "Doc. não iniciado", cor: COR_ATENCAO },
                { chave: "emElaboracao", rotulo: "Em elaboração", cor: COR_PRINCIPAL },
              ]}
            />
          ) : (
            <Vazio texto={colaborador ? "Este colaborador não tem pendências hoje" : "Nenhuma pendência hoje"} />
          )}
        </CartaoGrafico>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <CartaoGrafico pergunta="Em quais ferramentas?" leitura="Pendentes de hoje por card, com a mesma regra da página de Módulos.">
          {d.modulos ? (
            d.modulos.some((m) => (m.pendentes ?? 0) > 0) ? (
              <BarrasHorizontais dados={d.modulos.filter((m) => (m.pendentes ?? 0) > 0)} categoria="rotulo" series={[{ chave: "pendentes", rotulo: "Pendentes", cor: COR_PRINCIPAL }]} />
            ) : (
              <Vazio texto="Nenhum pendente nos cards" />
            )
          ) : (
            <Vazio texto="Carregando…" />
          )}
        </CartaoGrafico>
        <CartaoGrafico
          pergunta="Como está o Plano de Ação 5W2H?"
          leitura={d.acoes ? `${pl(d.acoes.abertas, "ação aberta", "ações abertas")}, ${pl(d.acoes.vencidas, "vencida", "vencidas")}.` : undefined}
        >
          {d.acoes ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-gray-500">Por status</p>
                <ul className="space-y-1.5 text-sm apresentando:text-lg">
                  {d.acoes.porStatus.length ? (
                    d.acoes.porStatus.map((s) => (
                      <li key={s.status} className="flex justify-between">
                        <span className="text-gray-600">{s.status === "Concluida" ? "Concluída" : s.status}</span>
                        <b className="tabular-nums text-gray-900">{s.total}</b>
                      </li>
                    ))
                  ) : (
                    <li className="italic text-gray-400">Nenhuma ação</li>
                  )}
                </ul>
              </div>
              <div>
                <p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-gray-500">Abertas por prioridade</p>
                <ul className="space-y-1.5 text-sm apresentando:text-lg">
                  {d.acoes.porPrioridade.map((p) => (
                    <li key={p.prioridade} className="flex justify-between gap-2">
                      <span className="text-gray-600">{p.prioridade}</span>
                      <span className="tabular-nums">
                        <b className="text-gray-900">{p.abertas}</b>
                        {p.vencidas > 0 && <span className="ml-1.5 text-xs font-semibold text-red-600">{p.vencidas} vencida{p.vencidas > 1 ? "s" : ""}</span>}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ) : (
            <Vazio texto="Carregando…" />
          )}
        </CartaoGrafico>
      </div>
      <Nota>Situação de hoje (não existe o valor de meses passados). &quot;Parada&quot; = aberta há mais de 30 dias, o mesmo limite da prioridade Urgente.</Nota>
    </>
  );
}

// ─── 8 · Atrasos e vencimentos ────────────────────────────────────────────────────────────────────────────────────────

export function ConteudoAtrasos({ d }: { d: SecaoAtrasos }) {
  const np = d.noPrazo;
  const s = d.saude;
  const comValidade = s ? s.emDia + s.vencendo + s.vencido : 0;
  return (
    <>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Numero
          titulo="Documentos entregues no prazo"
          valor={np.pct == null ? null : `${fmtNum(np.pct)}%`}
          sub={np.total ? `${np.comPrazo} de ${pl(np.total, "documento do período tem", "documentos do período têm")} prazo` : undefined}
          semDados={np.total ? (np.total === 1 ? "O documento do período não tem prazo cadastrado." : `Nenhum dos ${np.total} documentos do período tem prazo cadastrado.`) : "Nenhum documento concluído no período."}
        />
        <Numero titulo="Itens com prazo vencido" valor={d.vencidosHoje.toLocaleString("pt-BR")} sub="Hoje: inspeções, NCs e ações 5W2H" alerta={d.vencidosHoje > 0} />
        <Numero
          titulo="Atraso médio"
          valor={np.atrasoMedioDias == null ? (np.comPrazo ? "0 dias" : null) : `${fmtNum(np.atrasoMedioDias)} ${np.atrasoMedioDias === 1 ? "dia" : "dias"}`}
          sub="Dos documentos entregues depois do prazo"
          semDados="Sem documentos com prazo no período."
        />
        <Numero titulo="Ações 5W2H vencidas" valor={d.acoesVencidas == null ? null : d.acoesVencidas.toLocaleString("pt-BR")} sub="Hoje" semDados="Carregando…" alerta={(d.acoesVencidas ?? 0) > 0} />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <CartaoGrafico pergunta="Estamos entregando no prazo?" leitura="% dos documentos concluídos no mês que tinham prazo (12 meses). Mês sem documento com prazo fica vazio.">
          <BarrasVerticais
            dados={d.meses}
            categoria="mes"
            unidade="%"
            empilhado
            series={[
              { chave: "noPrazo", rotulo: "No prazo", cor: COR_BOM },
              { chave: "atrasado", rotulo: "Atrasado", cor: COR_VENCIDO },
            ]}
          />
        </CartaoGrafico>
        <CartaoGrafico pergunta="Onde estão os atrasos?" leitura="Itens com prazo vencido hoje, por ferramenta e por pessoa (só estas ferramentas têm prazo).">
          <div className="grid gap-4 sm:grid-cols-2">
            <ul className="space-y-1.5 text-sm apresentando:text-lg">
              {d.porModulo.map((m) => (
                <li key={m.modulo} className="flex justify-between">
                  <span className="text-gray-600">{m.modulo}</span>
                  <b className={cn("tabular-nums", m.vencidos > 0 ? "text-red-600" : "text-gray-900")}>{m.vencidos}</b>
                </li>
              ))}
            </ul>
            <ul className="space-y-1.5 text-sm apresentando:text-lg">
              {d.porPessoa.length ? (
                d.porPessoa.map((p) => (
                  <li key={p.pessoa} className="flex justify-between gap-2">
                    <span className="truncate text-gray-600">{p.pessoa}</span>
                    <b className="tabular-nums text-red-600">{p.vencidos}</b>
                  </li>
                ))
              ) : (
                <li className="italic text-gray-400">Ninguém com inspeção vencida</li>
              )}
            </ul>
          </div>
        </CartaoGrafico>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[3fr_2fr]">
        <CartaoGrafico pergunta="Como está a validade dos documentos dos clientes?" leitura="Igual à tela Início, carteira toda.">
          {s ? (
            <>
              <Rosca
                dados={[
                  { nome: "Em dia", valor: s.emDia },
                  { nome: "A vencer em 60 dias", valor: s.vencendo },
                  { nome: "Vencidos", valor: s.vencido },
                ]}
                cores={[COR_BOM, COR_ATENCAO, COR_VENCIDO]}
              />
              <p className="mt-3 rounded-lg bg-gray-50 px-3 py-2 text-xs text-gray-600 apresentando:text-base">
                <b>{s.semValidade.toLocaleString("pt-BR")}</b> documentos sem data de validade cadastrada (fora da rosca, para não distorcer a leitura).
                {comValidade ? ` A rosca considera os ${comValidade.toLocaleString("pt-BR")} que têm validade.` : ""}
              </p>
            </>
          ) : (
            <Vazio texto="Carregando…" />
          )}
        </CartaoGrafico>
        <CartaoGrafico pergunta="O que vence em breve?" leitura="Radar de vencimentos (documentos com validade).">
          {d.radar ? (
            <div className="grid grid-cols-3 gap-3 text-center">
              {[
                { r: "Vencidos", v: d.radar.vencidos, c: "text-red-600" },
                { r: "Até 30 dias", v: d.radar.ate30, c: "text-amber-600" },
                { r: "31 a 60 dias", v: d.radar.de31a60, c: "text-gray-900" },
              ].map((x) => (
                <div key={x.r} className="rounded-xl bg-gray-50 p-3">
                  <p className={cn("text-3xl font-black tabular-nums apresentando:text-5xl", x.v > 0 ? x.c : "text-gray-900")}>{x.v}</p>
                  <p className="mt-1 text-xs text-gray-500 apresentando:text-base">{x.r}</p>
                </div>
              ))}
            </div>
          ) : (
            <Vazio texto="Carregando…" />
          )}
        </CartaoGrafico>
      </div>
      <Nota>O prazo do documento é manual e opcional: o % no prazo vale só para os que têm prazo. As tarefas atrasadas da Gestão ficam fora desta versão.</Nota>
    </>
  );
}

// ─── 9 · Evolução ─────────────────────────────────────────────────────────────────────────────────────────────────────

function BalaoEvolucao({ active, payload, label, unidade }: { active?: boolean; payload?: { dataKey?: string; value?: number | null }[]; label?: string; unidade: string }) {
  if (!active || !payload?.length) return null;
  const v = (k: string) => payload.find((p) => p.dataKey === k)?.value;
  const linhas: [string, string, number | null | undefined][] = [
    ["Valor", COR_PRINCIPAL, v("valor")],
    ["Média de 3 meses", COR_SECUNDARIA, v("media3")],
    ["Ano anterior", "#cbd5e1", v("anoAnterior")],
  ];
  return (
    <BalaoGrafico titulo={label}>
      {linhas
        .filter(([, , x]) => x != null)
        .map(([t, c, x]) => (
          <div key={t} className="flex items-center justify-between gap-6">
            <span className="inline-flex items-center gap-1.5" style={{ color: "var(--text-muted)" }}>
              <span className="size-2 shrink-0 rounded-full" style={{ background: c }} />
              {t}
            </span>
            <span className="font-semibold" style={{ color: "var(--text-strong)" }}>
              {fmtNum(x!)}
              {unidade ? ` ${unidade}` : ""}
            </span>
          </div>
        ))}
    </BalaoGrafico>
  );
}

function CartaoEvolucao({ s, rotuloComp, temAnoAnterior }: { s: SerieEvolucao; rotuloComp: string | null; temAnoAnterior: boolean }) {
  const v = s.variacao;
  const melhor = [...s.pontos].reverse().find((p) => p.melhor);
  return (
    <CartaoGrafico
      pergunta={s.titulo}
      leitura={melhor ? `Melhor mês: ${melhor.mes} (${fmtNum(melhor.valor)}${s.unidade ? ` ${s.unidade}` : ""}).` : "Sem registros nos últimos 12 meses."}
      acao={
        <div className="text-right">
          <p className="text-2xl font-black tabular-nums text-gray-900 apresentando:text-4xl">
            {fmtNum(s.periodo)}
            {s.unidade ? <span className="text-base font-bold"> {s.unidade}</span> : null}
          </p>
          {rotuloComp && v?.sentido && (
            <p className={cn("text-xs font-semibold apresentando:text-sm", v.melhorou == null ? "text-gray-500" : v.melhorou ? "text-emerald-600" : "text-red-600")}>
              {v.sentido === "igual" ? `igual a ${rotuloComp}` : v.pct == null ? `${v.sentido} (antes era 0)` : `${v.pct > 0 ? "+" : ""}${fmtNum(v.pct)}% vs. ${rotuloComp}`}
            </p>
          )}
        </div>
      }
    >
      <div className="h-48 apresentando:h-64">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={s.pontos} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="#e5e7eb" />
            <XAxis dataKey="mes" tick={{ fontSize: 11, fill: "#9ca3af" }} axisLine={false} tickLine={false} interval={1} />
            <YAxis tick={{ fontSize: 11, fill: "#9ca3af" }} axisLine={false} tickLine={false} width={36} allowDecimals={!!s.unidade} tickFormatter={(x: number) => fmtNum(x)} />
            <Tooltip content={<BalaoEvolucao unidade={s.unidade} />} />
            {temAnoAnterior && <Line type="linear" dataKey="anoAnterior" stroke="#cbd5e1" strokeWidth={2} dot={false} isAnimationActive={false} connectNulls={false} />}
            <Line type="linear" dataKey="media3" stroke={COR_SECUNDARIA} strokeWidth={2} strokeDasharray="5 4" dot={false} isAnimationActive={false} />
            <Line
              type="linear"
              dataKey="valor"
              stroke={COR_PRINCIPAL}
              strokeWidth={2}
              isAnimationActive={false}
              dot={(p: { cx?: number; cy?: number; index?: number }) => {
                const pt = s.pontos[p.index ?? 0];
                return <circle key={p.index} cx={p.cx} cy={p.cy} r={pt?.melhor ? 6 : 3} fill={pt?.melhor ? COR_ATENCAO : COR_PRINCIPAL} stroke="#fff" strokeWidth={2} />;
              }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </CartaoGrafico>
  );
}

export function ConteudoEvolucao({ d, rotuloComp }: { d: SecaoEvolucao; rotuloComp: string | null }) {
  return (
    <>
      <div className="mb-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-gray-600 apresentando:text-sm">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-0.5 w-5" style={{ background: COR_PRINCIPAL }} /> Mês
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-0 w-5 border-t-2 border-dashed" style={{ borderColor: COR_SECUNDARIA }} /> Média móvel de 3 meses
        </span>
        {d.temAnoAnterior && (
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-5 bg-slate-300" /> Mesmo mês do ano anterior
          </span>
        )}
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-full" style={{ background: COR_ATENCAO }} /> Melhor mês
        </span>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {d.series.map((s) => (
          <CartaoEvolucao key={s.chave} s={s} rotuloComp={rotuloComp} temAnoAnterior={d.temAnoAnterior} />
        ))}
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_2fr]">
        <Numero titulo="Pulso de Segurança mês a mês" valor={null} semDados="O Pulso é uma fotografia do momento: a evolução começa quando a gravação mensal estiver ligada (etapa 4)." />
        <div className="glass flex items-center rounded-2xl p-4 text-sm text-gray-600 apresentando:p-6 apresentando:text-lg">
          {d.temAnoAnterior
            ? "A linha clara compara cada mês com o mesmo mês do ano anterior."
            : "Ainda não há um ano de histórico no sistema: o comparativo com o ano anterior aparece quando houver."}
          {d.estimadas > 0 ? ` ${pl(d.estimadas, "inspeção concluída", "inspeções concluídas")} antes de 04/08/26: nessas, a data de conclusão é estimada.` : ""}
        </div>
      </div>
    </>
  );
}
