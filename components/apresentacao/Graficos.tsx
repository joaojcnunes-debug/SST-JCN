"use client";

import { type ReactNode } from "react";
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { BalaoGrafico } from "@/components/ui/BalaoGrafico";
import { cn } from "@/lib/utils";

/** Série principal = cor da marca; a secundária, cinza (não compete com a principal nem parece alerta). */
export const COR_PRINCIPAL = "var(--color-marca-primary)";
export const COR_SECUNDARIA = "#94a3b8";
/** Âmbar = atenção (espera, fila). */
export const COR_ATENCAO = "#d97706";

const EIXO = { fontSize: 11, fill: "#9ca3af" };
export const fmtNum = (n: number, casas = 1) => n.toLocaleString("pt-BR", { maximumFractionDigits: casas });

/** Cartão de gráfico: título = a pergunta que ele responde, frase de leitura abaixo (regra visual da especificação). */
export function CartaoGrafico({ pergunta, leitura, children, className, acao }: { pergunta: string; leitura?: ReactNode; children: ReactNode; className?: string; acao?: ReactNode }) {
  return (
    <div className={cn("glass flex flex-col rounded-2xl p-4 apresentando:p-6", className)}>
      <div className="flex items-start justify-between gap-2">
        <h3 className="text-sm font-bold text-gray-900 apresentando:text-xl">{pergunta}</h3>
        {acao}
      </div>
      {leitura && <p className="mt-0.5 text-xs text-gray-500 apresentando:text-base">{leitura}</p>}
      <div className="mt-3 flex-1">{children}</div>
    </div>
  );
}

export interface Serie {
  chave: string;
  rotulo: string;
  cor: string;
}

/** Legenda (sempre que houver 2+ séries: a identidade nunca fica só na cor). */
export function Legenda({ series }: { series: readonly Serie[] }) {
  if (series.length < 2) return null;
  return (
    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-600 apresentando:text-sm">
      {series.map((s) => (
        <span key={s.chave} className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm" style={{ background: s.cor }} />
          {s.rotulo}
        </span>
      ))}
    </div>
  );
}

function Balao({ active, payload, label, series, unidade, casas }: { active?: boolean; payload?: { dataKey?: string | number; value?: number | null }[]; label?: string; series: readonly Serie[]; unidade?: string; casas: number }) {
  if (!active || !payload?.length) return null;
  return (
    <BalaoGrafico titulo={label}>
      {series.map((s) => {
        const v = payload.find((p) => p.dataKey === s.chave)?.value;
        return (
          <div key={s.chave} className="flex items-center justify-between gap-6">
            <span className="inline-flex items-center gap-1.5" style={{ color: "var(--text-muted)" }}>
              <span className="size-2 shrink-0 rounded-full" style={{ background: s.cor }} />
              {s.rotulo}
            </span>
            <span className="font-semibold" style={{ color: "var(--text-strong)" }}>
              {v == null ? "sem dado" : `${fmtNum(v, casas)}${unidade ? ` ${unidade}` : ""}`}
            </span>
          </div>
        );
      })}
    </BalaoGrafico>
  );
}

/**
 * Barras verticais por mês (ou categoria), uma ou mais séries, lado a lado ou empilhadas. `destaque` pinta mais forte
 * as barras marcadas (melhor mês) e deixa as outras mais claras.
 */
export function BarrasVerticais<T extends object>({
  dados,
  categoria,
  series,
  empilhado = false,
  unidade,
  casas = 1,
  destaque,
  altura = 220,
}: {
  dados: readonly T[];
  categoria: keyof T & string;
  series: readonly Serie[];
  empilhado?: boolean;
  unidade?: string;
  casas?: number;
  destaque?: (d: T) => boolean;
  altura?: number;
}) {
  return (
    <>
      <div style={{ height: altura }} className="apresentando:!h-[300px]">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={[...dados]} margin={{ top: 8, right: 4, left: 0, bottom: 0 }} barGap={2}>
            <CartesianGrid vertical={false} stroke="#e5e7eb" strokeDasharray="0" />
            <XAxis dataKey={categoria as string} tick={EIXO} axisLine={false} tickLine={false} interval={0} />
            <YAxis tick={EIXO} axisLine={false} tickLine={false} allowDecimals={casas > 0} width={36} tickFormatter={(v: number) => fmtNum(v)} />
            <Tooltip cursor={{ fill: "var(--grafico-cursor)" }} content={<Balao series={series} unidade={unidade} casas={casas} />} />
            {series.map((s, i) => (
              <Bar
                key={s.chave}
                dataKey={s.chave}
                name={s.rotulo}
                stackId={empilhado ? "a" : undefined}
                fill={s.cor}
                maxBarSize={36}
                radius={empilhado ? (i === series.length - 1 ? [4, 4, 0, 0] : [0, 0, 0, 0]) : [4, 4, 0, 0]}
                isAnimationActive={false}
              >
                {destaque && dados.map((d, j) => <Cell key={j} fill={s.cor} fillOpacity={destaque(d) ? 1 : 0.45} />)}
              </Bar>
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
      <Legenda series={series} />
    </>
  );
}

/** Barras horizontais por pessoa (da maior para a menor), uma ou mais séries empilhadas. */
export function BarrasHorizontais<T extends object>({
  dados,
  categoria,
  series,
  unidade,
  casas = 0,
}: {
  dados: readonly T[];
  categoria: keyof T & string;
  series: readonly Serie[];
  unidade?: string;
  casas?: number;
}) {
  const altura = Math.max(120, dados.length * 34 + 30);
  return (
    <>
      <div style={{ height: altura }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={[...dados]} layout="vertical" margin={{ top: 4, right: 16, left: 4, bottom: 0 }}>
            <CartesianGrid horizontal={false} stroke="#e5e7eb" />
            <XAxis type="number" tick={EIXO} axisLine={false} tickLine={false} allowDecimals={casas > 0} tickFormatter={(v: number) => fmtNum(v)} />
            <YAxis type="category" dataKey={categoria as string} tick={{ ...EIXO, fill: "#4b5563" }} axisLine={false} tickLine={false} width={140} />
            <Tooltip cursor={{ fill: "var(--grafico-cursor)" }} content={<Balao series={series} unidade={unidade} casas={casas} />} />
            {series.map((s, i) => (
              <Bar key={s.chave} dataKey={s.chave} name={s.rotulo} stackId="a" fill={s.cor} maxBarSize={22} radius={i === series.length - 1 ? [0, 4, 4, 0] : [0, 0, 0, 0]} isAnimationActive={false} />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
      <Legenda series={series} />
    </>
  );
}

/** Rosca com legenda (valor e %), igual à do /dashboard. Cores posicionais, na ordem dos dados. */
export function Rosca({ dados, cores }: { dados: readonly { nome: string; valor: number }[]; cores: readonly string[] }) {
  const total = dados.reduce((s, d) => s + d.valor, 0);
  if (total === 0) return <p className="py-10 text-center text-sm italic text-gray-400">Sem dados</p>;
  return (
    <div className="flex flex-wrap items-center gap-4">
      <div className="h-44 w-44 shrink-0 apresentando:h-56 apresentando:w-56">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={dados.map((d, i) => ({ ...d, cor: cores[i % cores.length] })).filter((d) => d.valor > 0)} dataKey="valor" nameKey="nome" innerRadius="58%" outerRadius="90%" paddingAngle={2} strokeWidth={2} stroke="var(--surface, #fff)" isAnimationActive={false}>
              {dados
                .map((d, i) => ({ d, i }))
                .filter(({ d }) => d.valor > 0)
                .map(({ i }) => (
                  <Cell key={i} fill={cores[i % cores.length]} />
                ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
      </div>
      <ul className="min-w-[180px] flex-1 space-y-1.5 text-sm apresentando:text-lg">
        {dados.map((d, i) => (
          <li key={d.nome} className="flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2 text-gray-600">
              <span className="size-2.5 rounded-full" style={{ background: cores[i % cores.length] }} />
              {d.nome}
            </span>
            <span className="tabular-nums text-gray-900">
              <b>{d.valor.toLocaleString("pt-BR")}</b> <span className="text-xs text-gray-400">{Math.round((100 * d.valor) / total)}%</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Número de destaque pequeno (cartões das seções). null = "Sem dados", nunca 0. */
export function Numero({ titulo, valor, sub, semDados, alerta }: { titulo: string; valor: string | null; sub?: ReactNode; semDados?: string; alerta?: boolean }) {
  return (
    <div className="glass flex flex-col rounded-2xl p-4 apresentando:p-6">
      <p className="text-sm font-medium text-gray-600 apresentando:text-lg">{titulo}</p>
      {valor == null ? (
        <p className="mt-2 text-2xl font-semibold italic text-gray-400 apresentando:text-4xl" title={semDados}>
          Sem dados
        </p>
      ) : (
        <p className={cn("mt-1 text-3xl font-black tabular-nums tracking-tight apresentando:text-5xl", alerta ? "text-amber-600" : "text-gray-900")}>{valor}</p>
      )}
      {sub && <p className="mt-1 text-xs text-gray-500 apresentando:text-sm">{sub}</p>}
      {valor == null && semDados && <p className="mt-1 text-[11px] text-gray-400">{semDados}</p>}
    </div>
  );
}
