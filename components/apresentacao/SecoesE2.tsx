"use client";

import { Info } from "lucide-react";
import type { SecaoCampo, SecaoEscritorio, SecaoTempo } from "@/lib/apresentacao/secoes";
import { BarrasHorizontais, BarrasVerticais, CartaoGrafico, COR_ATENCAO, COR_PRINCIPAL, COR_SECUNDARIA, fmtNum, Numero, Rosca } from "./Graficos";

const pl = (n: number, um: string, varios: string) => `${n.toLocaleString("pt-BR")} ${n === 1 ? um : varios}`;
/** Horas; abaixo de 1 h, em minutos (0,02 h vira "1 min", não "0 h"). */
const h = (n: number | null) => (n == null ? null : n > 0 && n < 1 ? `${Math.max(1, Math.round(n * 60))} min` : `${fmtNum(n)} h`);
const dias = (n: number | null) => (n == null ? null : `${fmtNum(n)} ${n === 1 ? "dia" : "dias"}`);
/** As mesmas cores da rosca "Documentos por situação" do /dashboard (posicionais, no caminho do documento). */
const CORES_SITUACAO = ["#cbd5e1", "#94a3b8", "#fcd34d", "#d97706", "#0ea5e9"];
const MAX_PESSOAS = 10;

function Vazio({ texto = "Sem dados no período" }: { texto?: string }) {
  return <p className="py-10 text-center text-sm italic text-gray-400 apresentando:text-lg">{texto}</p>;
}

function Nota({ children }: { children: React.ReactNode }) {
  return (
    <p className="mt-3 flex items-start gap-1.5 text-xs text-gray-500 apresentando:text-base">
      <Info className="mt-0.5 size-4 shrink-0" />
      <span>{children}</span>
    </p>
  );
}

// ─── 4 · Campo ────────────────────────────────────────────────────────────────────────────────────────────────────────

export function ConteudoCampo({ d, colaborador }: { d: SecaoCampo; colaborador: string }) {
  const total = d.tecnicos.reduce((s, t) => s + t.inspecoes, 0);
  const comInspecao = d.tecnicos.filter((t) => t.inspecoes > 0);
  return (
    <>
      <div className="grid gap-4 lg:grid-cols-2">
        <CartaoGrafico
          pergunta="Quem mais foi a campo?"
          leitura={comInspecao.length ? `Visitas novas e cópias/revisões por técnico no período. Visita em dupla conta para os dois.` : undefined}
        >
          {comInspecao.length ? (
            <BarrasHorizontais
              dados={comInspecao.slice(0, MAX_PESSOAS)}
              categoria="tecnico"
              series={[
                { chave: "novas", rotulo: "Visitas novas", cor: COR_PRINCIPAL },
                { chave: "revisoes", rotulo: "Cópias/revisões", cor: COR_SECUNDARIA },
              ]}
            />
          ) : (
            <Vazio texto={colaborador ? "Sem inspeções concluídas deste colaborador no período" : undefined} />
          )}
        </CartaoGrafico>
        <CartaoGrafico
          pergunta="Como foram os últimos 12 meses?"
          leitura={d.melhorMes ? `Melhor mês: ${d.melhorMes.mes}, com ${pl(d.melhorMes.valor, "inspeção concluída", "inspeções concluídas")}.` : "Nenhuma inspeção concluída nos últimos 12 meses."}
        >
          <BarrasVerticais dados={d.meses} categoria="mes" series={[{ chave: "valor", rotulo: "Inspeções concluídas", cor: COR_PRINCIPAL }]} casas={0} destaque={(m) => m.melhor} />
        </CartaoGrafico>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_3fr]">
        <Numero
          titulo="Inspeções reabertas no período"
          valor={d.reabertas ? d.reabertas.total.toLocaleString("pt-BR") : null}
          sub={d.reabertas && d.reabertas.total > 0 ? `${pl(d.reabertas.reconcluidas, "já foi concluída", "já foram concluídas")} de novo` : "Reabrir não muda a contagem: vale a 1ª conclusão"}
          semDados="Carregando…"
          alerta={!!d.reabertas && d.reabertas.total > d.reabertas.reconcluidas}
        />
        <div className="glass overflow-x-auto rounded-2xl">
          <table className="w-full min-w-[640px] text-sm tabular-nums apresentando:text-lg">
            <thead>
              <tr className="border-b border-gray-200/70 text-right text-[11px] font-semibold uppercase tracking-wider text-gray-500 apresentando:text-sm">
                <th className="px-3 py-2 text-left">Técnico</th>
                <th className="px-3 py-2">Inspeções</th>
                <th className="px-3 py-2">Novas</th>
                <th className="px-3 py-2">Revisões</th>
                <th className="px-3 py-2">Horas de campo</th>
                <th className="px-3 py-2">Horas/inspeção</th>
                <th className="px-3 py-2">Deslocamento</th>
                <th className="px-3 py-2">Sessões</th>
              </tr>
            </thead>
            <tbody>
              {d.tecnicos.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-3 py-6 text-center italic text-gray-400">
                    Sem dados no período
                  </td>
                </tr>
              ) : (
                d.tecnicos.map((t) => (
                  <tr key={t.tecnico} className="border-b border-gray-100 text-right last:border-0">
                    <td className="px-3 py-2 text-left font-medium text-gray-800">{t.tecnico}</td>
                    <td className="px-3 py-2 font-bold text-gray-900">{t.inspecoes}</td>
                    <td className="px-3 py-2">{t.novas}</td>
                    <td className="px-3 py-2">{t.revisoes}</td>
                    <td className="px-3 py-2">{h(t.horasCampo) ?? <span className="text-gray-300" title="Sem sessão de campo apontada no período">—</span>}</td>
                    <td className="px-3 py-2">{h(t.horasPorInspecao) ?? <span className="text-gray-300">—</span>}</td>
                    <td className="px-3 py-2">{h(t.deslocamento) ?? <span className="text-gray-300">—</span>}</td>
                    <td className="px-3 py-2">{t.sessoes ?? <span className="text-gray-300">—</span>}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
      <Nota>
        {pl(total, "crédito de inspeção", "créditos de inspeção")} no período, no mês e para o técnico da 1ª conclusão (régua do Dashboard). Horas = sessões
        de campo iniciadas no período; o deslocamento conta à parte.
        {d.estimadas > 0 ? ` ${pl(d.estimadas, "inspeção concluída", "inspeções concluídas")} antes de 04/08/26: nessas, a data de conclusão é estimada.` : ""}
      </Nota>
    </>
  );
}

// ─── 5 · Escritório ───────────────────────────────────────────────────────────────────────────────────────────────────

export function ConteudoEscritorio({ d, colaborador }: { d: SecaoEscritorio; colaborador: string }) {
  const saldo = d.entradas - d.saidas;
  const leituraSaldo =
    d.entradas === 0 && d.saidas === 0
      ? "Nenhum documento entrou nem saiu no período."
      : saldo > 0
        ? `No período entraram ${d.entradas} e saíram ${d.saidas}: o estoque cresceu ${saldo}.`
        : saldo < 0
          ? `No período entraram ${d.entradas} e saíram ${d.saidas}: o estoque diminuiu ${-saldo}.`
          : `No período entraram e saíram ${d.saidas}: o estoque ficou igual.`;
  return (
    <>
      <div className="grid gap-4 lg:grid-cols-2">
        <CartaoGrafico pergunta="Entrou mais do que saiu?" leitura={leituraSaldo}>
          <BarrasVerticais
            dados={d.meses}
            categoria="mes"
            casas={0}
            series={[
              { chave: "associados", rotulo: "Entraram (associados)", cor: COR_SECUNDARIA },
              { chave: "concluidos", rotulo: "Saíram (concluídos e enviados)", cor: COR_PRINCIPAL },
            ]}
          />
        </CartaoGrafico>
        <CartaoGrafico pergunta="Quem mais entregou?" leitura={d.porAdm.length ? "Documentos concluídos e enviados no período, por ADM (pessoa da 1ª conclusão)." : undefined}>
          {d.porAdm.length ? (
            <BarrasHorizontais dados={d.porAdm.slice(0, MAX_PESSOAS)} categoria="adm" series={[{ chave: "total", rotulo: "Documentos", cor: COR_PRINCIPAL }]} />
          ) : (
            <Vazio texto={colaborador ? "Sem documentos concluídos deste colaborador no período" : undefined} />
          )}
        </CartaoGrafico>
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-[2fr_1fr]">
        <CartaoGrafico pergunta="Em que pé estão os documentos hoje?" leitura={`Situação de hoje, igual ao Dashboard${colaborador ? " (equipe toda: esta contagem não separa por pessoa)" : ""}.`}>
          <Rosca dados={d.situacao.map((s) => ({ nome: s.nome, valor: s.valor }))} cores={CORES_SITUACAO} />
        </CartaoGrafico>
        <Numero
          titulo="Gerados e ainda não enviados / não assinados"
          valor={null}
          semDados="O sistema ainda não registra a data de envio, e a assinatura dos PDFs gerados não é gravada nesta lista."
        />
      </div>
      <Nota>Concluir no SGG = elaborar e enviar ao cliente (o mesmo evento). Os concluídos por ferramenta estão na seção Produção por ferramenta.</Nota>
    </>
  );
}

// ─── 6 · Tempo ────────────────────────────────────────────────────────────────────────────────────────────────────────

export function ConteudoTempo({ d }: { d: SecaoTempo }) {
  const totDoc = d.meses.reduce((s, m) => s + m.documentos, 0);
  const totCampo = d.meses.reduce((s, m) => s + m.campo, 0);
  const c = d.ciclo;
  const gargalo = c && c.filaDias != null && c.elaboracaoDias != null ? (c.filaDias > c.elaboracaoDias ? "a espera até alguém começar o documento" : "a elaboração") : null;
  return (
    <>
      <div className="grid gap-4 lg:grid-cols-2">
        <CartaoGrafico
          pergunta="Para onde vão as horas?"
          leitura={totDoc + totCampo > 0 ? `Nos últimos 12 meses: ${fmtNum(totDoc)} h em documentos e ${fmtNum(totCampo)} h em campo.` : "Nenhuma hora apontada nos últimos 12 meses."}
        >
          <BarrasVerticais
            dados={d.meses}
            categoria="mes"
            unidade="h"
            series={[
              { chave: "documentos", rotulo: "Documentos", cor: COR_PRINCIPAL },
              { chave: "campo", rotulo: "Campo", cor: COR_SECUNDARIA },
            ]}
          />
        </CartaoGrafico>
        <CartaoGrafico pergunta="Quanto tempo leva cada um?" leitura="Média de horas por mês (documento entregue e inspeção concluída).">
          <BarrasVerticais
            dados={d.porDocumento.serie.map((m, i) => ({ mes: m.mes, documento: m.valor, inspecao: d.porInspecao.serie[i]?.valor ?? null }))}
            categoria="mes"
            unidade="h"
            series={[
              { chave: "documento", rotulo: "Horas por documento", cor: COR_PRINCIPAL },
              { chave: "inspecao", rotulo: "Horas de campo por inspeção", cor: COR_SECUNDARIA },
            ]}
          />
        </CartaoGrafico>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Numero
          titulo="Horas por documento entregue"
          valor={h(d.porDocumento.media)}
          sub={d.porDocumento.casos ? `mediana ${h(d.porDocumento.mediana)} · ${pl(d.porDocumento.casos, "documento", "documentos")}` : undefined}
          semDados="Nenhum documento entregue com horas apontadas no período."
        />
        <Numero
          titulo="Horas de campo por inspeção"
          valor={h(d.porInspecao.media)}
          sub={d.porInspecao.casos ? `mediana ${h(d.porInspecao.mediana)} · ${pl(d.porInspecao.casos, "inspeção", "inspeções")}` : undefined}
          semDados="Nenhuma inspeção concluída com horas de campo apontadas no período."
        />
        <Numero
          titulo="Ciclo: do campo ao envio"
          valor={dias(c?.totalDias ?? null)}
          sub={c?.total ? `média em dias corridos · ${pl(c.total, "documento", "documentos")}` : undefined}
          semDados={c ? "Nenhum documento concluído no período com a data de conclusão do campo." : "Carregando…"}
        />
        <Numero
          titulo="Aguardando cliente"
          valor={d.aguardando.comEspera ? dias(d.aguardando.mediaDias) : d.aguardando.documentos ? "0 dias" : null}
          sub={d.aguardando.documentos ? `por documento que esperou (${d.aguardando.comEspera} de ${d.aguardando.documentos}) · fica fora das horas` : undefined}
          semDados="Nenhum documento entregue no período."
          alerta={d.aguardando.comEspera > 0}
        />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[3fr_2fr]">
        <CartaoGrafico
          pergunta="Qual etapa demora mais?"
          leitura={
            c && c.comInicio
              ? `No período: ${dias(c.filaDias)} até alguém começar o documento e ${dias(c.elaboracaoDias)} de elaboração. O gargalo é ${gargalo}.`
              : "Sem documentos com o início da elaboração registrado no período."
          }
        >
          {c ? (
            <BarrasVerticais
              dados={c.meses}
              categoria="mes"
              unidade="dias"
              empilhado
              series={[
                { chave: "fila", rotulo: "Campo concluído → início do documento", cor: COR_ATENCAO },
                { chave: "elaboracao", rotulo: "Início → documento concluído e enviado", cor: COR_PRINCIPAL },
              ]}
            />
          ) : (
            <Vazio texto="Carregando…" />
          )}
          {c && (
            <p className="mt-2 text-[11px] text-gray-400 apresentando:text-sm">
              {c.comInicio} de {c.total} documentos do período têm o início da elaboração registrado (os mais antigos não têm esse registro). A etapa &quot;envio&quot; é a mesma data
              da conclusão.
            </p>
          )}
        </CartaoGrafico>
        <CartaoGrafico pergunta="Quanto pesa a complexidade?" leitura="Média dos documentos entregues no período, igual ao Dashboard › Tempo nos documentos.">
          {d.complexidade.length ? (
            <table className="w-full text-sm tabular-nums apresentando:text-lg">
              <thead>
                <tr className="border-b border-gray-200/70 text-right text-[11px] font-semibold uppercase tracking-wider text-gray-500">
                  <th className="py-2 text-left">Complexidade</th>
                  <th className="py-2">Docs</th>
                  <th className="py-2">Horas</th>
                  <th className="py-2" title="Do primeiro início à conclusão">
                    Calendário
                  </th>
                  <th className="py-2">Aguard. cliente</th>
                </tr>
              </thead>
              <tbody>
                {d.complexidade.map((x) => (
                  <tr key={x.complexidade} className="border-b border-gray-100 text-right last:border-0">
                    <td className="py-2 text-left font-medium capitalize text-gray-800">{x.complexidade.toLowerCase()}</td>
                    <td className="py-2">{x.documentos}</td>
                    <td className="py-2 font-bold text-gray-900">{h(x.horas)}</td>
                    <td className="py-2">{dias(x.calendarioDias)}</td>
                    <td className="py-2">{dias(x.aguardandoDias)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <Vazio />
          )}
        </CartaoGrafico>
      </div>
      <Nota>Horas = Iniciar/Pausar nos documentos e na tela da inspeção; uma sessão conta no mês em que começou. &quot;Aguardando cliente&quot; fica fora das horas e aparece à parte.</Nota>
    </>
  );
}
