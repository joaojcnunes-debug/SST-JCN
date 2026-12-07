"use client";

import Link from "next/link";
import { Lock } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { BalaoGrafico, BalaoUmValor, LinhaBalao } from "@/components/ui/BalaoGrafico";
import type { IndicadoresSeguranca, PontoSerie } from "@/lib/indicadores/tipos";
import { linkAcoes, linkNc, mostra, temAcesso, type FiltrosTela } from "@/lib/indicadores/tela";
import { cn } from "@/lib/utils";

/**
 * Gráficos da tela Indicadores (Prompt 3). Paleta de 2 séries validada (dataviz: CVD ΔE 30,7; a âmbar fica abaixo de
 * 3:1 no fundo claro, então todo gráfico de 2 séries tem legenda e balão). Um eixo só por gráfico; série sem acesso
 * mostra "sem acesso", nunca barras zeradas.
 */
const COR_A = "#0369a1";
const COR_B = "#f59e0b";
const EIXO = { fontSize: 11, fill: "#9ca3af" };
const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

function rotuloMes(mes: string): string {
  const [a, m] = mes.split("-");
  return `${MESES[Number(m) - 1]}/${a.slice(2)}`;
}

function Cartao({ titulo, sub, children, className, acao, oculto }: { titulo: string; sub: string; children: React.ReactNode; className?: string; acao?: React.ReactNode; oculto?: boolean }) {
  // 0.3.384 (v401): ferramenta escondida em Personalizar.
  if (oculto) return null;
  return (
    <div className={cn("glass reveal-up flex flex-col rounded-2xl p-5", className)}>
      <div className="mb-3 flex items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-gray-800">{titulo}</h3>
          <p className="mt-0.5 text-xs text-gray-400">{sub}</p>
        </div>
        {acao}
      </div>
      <div className="h-56">{children}</div>
    </div>
  );
}

function SemAcesso() {
  return (
    <p className="flex h-full items-center justify-center gap-1.5 text-sm text-gray-400">
      <Lock className="size-4" /> sem acesso
    </p>
  );
}

function Vazio({ texto = "Nenhum registro no período." }: { texto?: string }) {
  return <p className="flex h-full items-center justify-center text-sm italic text-gray-400">{texto}</p>;
}

/** Balão de 2 séries (as cores só na bolinha). */
function BalaoDuas({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: { name?: string; value?: number; color?: string }[];
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <BalaoGrafico titulo={label}>
      {payload.map((p) => (
        <LinhaBalao key={p.name} texto={p.name ?? ""} valor={Number(p.value ?? 0)} cor={p.color ?? COR_A} />
      ))}
    </BalaoGrafico>
  );
}

function LegendaTexto(valor: string) {
  return <span className="text-xs text-gray-600">{valor}</span>;
}

export default function Graficos({ data, filtros }: { data: IndicadoresSeguranca; filtros: FiltrosTela }) {
  const serie = (data.series ?? []).map((p: PontoSerie) => ({ ...p, rotulo: rotuloMes(p.mes) }));
  const temInsp = temAcesso(data, "painel");
  const temNc = temAcesso(data, "nao_conformidade");
  const temAcid = temAcesso(data, "investigacao_acidente");
  const nrs = data.atual.nao_conformidade?.top_nrs ?? [];
  const a5 = data.atual.acoes_5w2h;
  const h = data.hoje;
  const acoes =
    a5 && h.acoes_abertas != null
      ? [
          { rotulo: "Criadas no período", qtd: a5.criadas },
          { rotulo: "Concluídas no período", qtd: a5.concluidas },
          { rotulo: "Abertas no prazo (hoje)", qtd: Math.max(0, h.acoes_abertas - (h.acoes_vencidas ?? 0)) },
          { rotulo: "Vencidas (hoje)", qtd: h.acoes_vencidas ?? 0 },
        ]
      : null;
  const soma = (k: keyof PontoSerie) => serie.reduce((t, p) => t + (Number(p[k]) || 0), 0);
  const fimSerie = serie.length ? `${serie[0].rotulo} a ${serie[serie.length - 1].rotulo}` : "";

  return (
    <section className="space-y-4">
      <h2 className="text-sm font-semibold text-gray-800">Evolução e distribuição</h2>
      <div className="grid gap-4 lg:grid-cols-3">
        <Cartao oculto={!mostra(data, "inspecoes")} titulo="Inspeções por mês" sub={`12 meses (${fimSerie}) · pela data da inspeção`}>
          {!temInsp ? (
            <SemAcesso />
          ) : soma("inspecoes") === 0 ? (
            <Vazio texto="Nenhuma inspeção nos 12 meses." />
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={serie} barSize={14} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="var(--grafico-grade, #e5e7eb)" strokeDasharray="3 3" />
                <XAxis dataKey="rotulo" tick={EIXO} axisLine={false} tickLine={false} interval="preserveStartEnd" />
                <YAxis tick={EIXO} axisLine={false} tickLine={false} allowDecimals={false} width={32} />
                <Tooltip cursor={{ fill: "var(--grafico-cursor)" }} content={<BalaoUmValor rotulo="Inspeções" cor={COR_A} />} />
                <Bar dataKey="inspecoes" name="Inspeções" fill={COR_A} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </Cartao>

        <Cartao oculto={!mostra(data, "nao_conformidade")} titulo="NCs registradas × encerradas" sub="12 meses · NCs do mês e quantas delas já foram encerradas">
          {!temNc ? (
            <SemAcesso />
          ) : soma("ncs") === 0 ? (
            <Vazio texto="Nenhuma NC registrada nos 12 meses." />
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={serie} barSize={7} barGap={2} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="var(--grafico-grade, #e5e7eb)" strokeDasharray="3 3" />
                <XAxis dataKey="rotulo" tick={EIXO} axisLine={false} tickLine={false} interval="preserveStartEnd" />
                <YAxis tick={EIXO} axisLine={false} tickLine={false} allowDecimals={false} width={32} />
                <Tooltip cursor={{ fill: "var(--grafico-cursor)" }} content={<BalaoDuas />} />
                <Legend iconType="circle" iconSize={8} formatter={LegendaTexto} />
                <Bar dataKey="ncs" name="Registradas" fill={COR_A} radius={[4, 4, 0, 0]} />
                <Bar dataKey="ncs_tratadas" name="Encerradas" fill={COR_B} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </Cartao>

        <Cartao oculto={!mostra(data, "investigacao_acidente")} titulo="Acidentes por mês" sub="12 meses · com e sem afastamento">
          {!temAcid ? (
            <SemAcesso />
          ) : soma("acidentes") === 0 ? (
            <Vazio texto="Nenhum acidente registrado nos 12 meses." />
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={serie.map((p) => ({ ...p, sem: (p.acidentes ?? 0) - (p.acidentes_com_afastamento ?? 0) }))}
                barSize={14}
                margin={{ top: 4, right: 4, left: 0, bottom: 0 }}
              >
                <CartesianGrid vertical={false} stroke="var(--grafico-grade, #e5e7eb)" strokeDasharray="3 3" />
                <XAxis dataKey="rotulo" tick={EIXO} axisLine={false} tickLine={false} interval="preserveStartEnd" />
                <YAxis tick={EIXO} axisLine={false} tickLine={false} allowDecimals={false} width={32} />
                <Tooltip cursor={{ fill: "var(--grafico-cursor)" }} content={<BalaoDuas />} />
                <Legend iconType="circle" iconSize={8} formatter={LegendaTexto} />
                <Bar dataKey="acidentes_com_afastamento" name="Com afastamento" stackId="a" fill={COR_A} stroke="var(--surface, #fff)" strokeWidth={1} />
                <Bar dataKey="sem" name="Sem afastamento" stackId="a" fill={COR_B} radius={[4, 4, 0, 0]} stroke="var(--surface, #fff)" strokeWidth={1} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </Cartao>

        <Cartao
          oculto={!mostra(data, "nao_conformidade")}
          titulo="NCs por NR"
          sub="As 5 NRs com mais NCs no período"
          acao={temNc ? <Link href={linkNc(filtros, "abertas")} className="text-xs font-medium text-marca-primary hover:underline">NCs abertas →</Link> : undefined}
        >
          {!temNc ? (
            <SemAcesso />
          ) : nrs.length === 0 ? (
            <Vazio />
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={nrs} layout="vertical" barSize={14} margin={{ top: 4, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid horizontal={false} stroke="var(--grafico-grade, #e5e7eb)" strokeDasharray="3 3" />
                <XAxis type="number" tick={EIXO} axisLine={false} tickLine={false} allowDecimals={false} />
                <YAxis type="category" dataKey="nr" tick={EIXO} axisLine={false} tickLine={false} width={56} />
                <Tooltip cursor={{ fill: "var(--grafico-cursor)" }} content={<BalaoUmValor rotulo="NCs" cor={COR_A} />} />
                <Bar dataKey="qtd" name="NCs" fill={COR_A} radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </Cartao>

        <Cartao
          oculto={!mostra(data, "acoes_5w2h")}
          titulo="Ações 5W2H"
          sub="Criadas e concluídas no período · abertas e vencidas hoje"
          className="lg:col-span-2"
          acao={acoes ? <Link href={linkAcoes(filtros, "vencidas")} className="text-xs font-medium text-marca-primary hover:underline">Ver vencidas →</Link> : undefined}
        >
          {!temAcesso(data, "painel") ? (
            <SemAcesso />
          ) : !acoes || acoes.every((x) => x.qtd === 0) ? (
            <Vazio texto="Nenhuma ação no período nem em aberto." />
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={acoes} layout="vertical" barSize={16} margin={{ top: 4, right: 24, left: 0, bottom: 0 }}>
                <CartesianGrid horizontal={false} stroke="var(--grafico-grade, #e5e7eb)" strokeDasharray="3 3" />
                <XAxis type="number" tick={EIXO} axisLine={false} tickLine={false} allowDecimals={false} />
                <YAxis type="category" dataKey="rotulo" tick={EIXO} axisLine={false} tickLine={false} width={150} />
                <Tooltip cursor={{ fill: "var(--grafico-cursor)" }} content={<BalaoUmValor rotulo="Ações" cor={COR_A} />} />
                <Bar dataKey="qtd" name="Ações" fill={COR_A} radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </Cartao>
      </div>
    </section>
  );
}
