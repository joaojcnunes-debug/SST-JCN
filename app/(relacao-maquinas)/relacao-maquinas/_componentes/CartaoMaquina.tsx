"use client";

import { useRef, useState } from "react";
import { ArrowDown, ArrowUp, Camera, Cog, Copy, ImageOff, Loader2, Trash2, Users } from "lucide-react";
import Link from "next/link";
import toast from "react-hot-toast";
import StorageImg from "@/components/ui/StorageImg";
import { abrirMidiaAssinada } from "@/lib/storage/abrir-midia-assinada";
import {
  CAMPOS_MAQUINA,
  copiarFabricante,
  formatarCnpj,
  MARCA_ORIGEM,
  NAO_IDENTIFICADO,
  type CampoMaquina,
  type Maquina,
  type OrigemDado,
} from "@/lib/relacao-maquinas/registro";
import { enviarFotoMaquina } from "@/lib/relacao-maquinas/useRelacaoMaquinas";
import type { SituacaoApreciacao } from "@/lib/relacao-maquinas/registro";
import { cn } from "@/lib/utils";

/**
 * Relação de Máquinas (0.3.421): um cartão por máquina. Cada campo tem o botão "N/I" (Não identificado) e a marca de
 * origem do dado: nenhuma (lido na máquina), "*" (manual do fabricante) ou "**" (etiqueta de outra máquina do mesmo
 * fabricante). As marcas viram as notas do rodapé do PDF.
 */

const campo = "w-full rounded-md border border-gray-300 bg-white px-2 py-1.5 text-sm text-gray-800 focus:border-marca-primary focus:outline-none focus:ring-2 focus:ring-marca-primary/30 disabled:bg-gray-50 disabled:text-gray-600";
const lbl = "mb-1 block text-[11px] font-semibold uppercase tracking-wider text-gray-400";
const DICA: Partial<Record<CampoMaquina, string>> = {
  setor: "ex.: Açougue",
  fabricante: "ex.: CAF Máquinas Indústria Ltda",
  cnpj_fabricante: "00.000.000/0000-00",
  endereco_fabricante: "Rua, nº, bairro, cidade/UF, CEP",
  tipo: "ex.: Serra fita para ossos",
  modelo: "ex.: SFO 1,74",
  capacidade: "ex.: Aprox. 700 kg/h",
  numero_serie: "ex.: 284756",
  ano_fabricacao: "ex.: 2017 ou 05/2026",
  registro_crea: "ex.: CREA-SP 1930840",
  peso: "ex.: 60 kg",
};
const ORDEM_ORIGEM: (OrigemDado | null)[] = [null, "manual", "outra_maquina"];
const TITULO_ORIGEM = { null: "Dado lido na própria máquina", manual: "* Informação obtida no manual do fabricante", outra_maquina: "** Dado obtido nas etiquetas de outra máquina do mesmo fabricante" } as const;

interface Props {
  m: Maquina;
  outras: Maquina[];
  empresaId: string;
  somenteLeitura: boolean;
  primeira: boolean;
  ultima: boolean;
  onChange: (m: Maquina) => void;
  onMover: (dir: -1 | 1) => void;
  onDuplicar: () => void;
  onRemover: () => void;
  /** 0.3.424: situação da Apreciação de Máquinas desta máquina (null = sem apreciação; undefined = não se sabe). */
  apreciacao?: SituacaoApreciacao | null;
}

export default function CartaoMaquina({ m, outras, empresaId, somenteLeitura, primeira, ultima, onChange, onMover, onDuplicar, onRemover, apreciacao }: Props) {
  const arquivo = useRef<HTMLInputElement>(null);
  const [enviando, setEnviando] = useState(false);
  const comFabricante = outras.filter((o) => o.id !== m.id && o.fabricante.trim() && o.fabricante.trim() !== NAO_IDENTIFICADO);

  const mudar = (p: Partial<Maquina>) => onChange({ ...m, ...p });
  const mudarCampo = (c: CampoMaquina, v: string) => onChange({ ...m, [c]: v });
  const girarOrigem = (c: CampoMaquina) => {
    const atual = m.origem?.[c] ?? null;
    const prox = ORDEM_ORIGEM[(ORDEM_ORIGEM.indexOf(atual) + 1) % ORDEM_ORIGEM.length];
    const origem = { ...m.origem };
    if (prox) origem[c] = prox;
    else delete origem[c];
    onChange({ ...m, origem });
  };

  async function escolherFoto(file: File | undefined) {
    if (!file) return;
    if (!empresaId) {
      toast.error("Escolha a empresa antes de enviar a foto.");
      return;
    }
    setEnviando(true);
    try {
      const path = await enviarFotoMaquina(empresaId, file);
      mudar({ foto: path });
      toast.success("Foto enviada. Salve a relação para guardar.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível enviar a foto");
    } finally {
      setEnviando(false);
      if (arquivo.current) arquivo.current.value = "";
    }
  }

  return (
    <section className="glass rounded-2xl p-4" aria-label={`Máquina ${m.tag}`}>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <input
          className={cn(campo, "w-24 font-bold uppercase")}
          value={m.tag}
          onChange={(e) => mudar({ tag: e.target.value.toUpperCase() })}
          disabled={somenteLeitura}
          aria-label="TAG"
          maxLength={20}
        />
        <input
          className={cn(campo, "min-w-[200px] flex-1 font-semibold")}
          value={m.nome}
          onChange={(e) => mudar({ nome: e.target.value })}
          disabled={somenteLeitura}
          placeholder="Nome da máquina (ex.: Moedor (picador) de carne)"
          aria-label="Máquina"
          maxLength={150}
        />
        {apreciacao !== undefined && <SeloApreciacao s={apreciacao} />}
        {!somenteLeitura && (
          <div className="flex items-center gap-1">
            <button type="button" onClick={() => onMover(-1)} disabled={primeira} className="rounded p-1.5 text-gray-400 hover:bg-gray-100 disabled:opacity-30" title="Subir" aria-label="Subir">
              <ArrowUp className="size-4" />
            </button>
            <button type="button" onClick={() => onMover(1)} disabled={ultima} className="rounded p-1.5 text-gray-400 hover:bg-gray-100 disabled:opacity-30" title="Descer" aria-label="Descer">
              <ArrowDown className="size-4" />
            </button>
            <button type="button" onClick={onDuplicar} className="rounded p-1.5 text-gray-400 hover:bg-gray-100" title="Duplicar máquina" aria-label="Duplicar máquina">
              <Copy className="size-4" />
            </button>
            <button type="button" onClick={onRemover} className="rounded p-1.5 text-gray-400 hover:bg-red-50 hover:text-red-600" title="Remover máquina" aria-label="Remover máquina">
              <Trash2 className="size-4" />
            </button>
          </div>
        )}
      </div>

      <div className="grid gap-4 md:grid-cols-[220px_1fr]">
        {/* Foto */}
        <div>
          <span className={lbl}>Imagem</span>
          <div className="flex aspect-[3/4] items-center justify-center overflow-hidden rounded-lg border border-gray-200 bg-gray-50">
            {m.foto ? (
              <button type="button" className="h-full w-full" onClick={() => void abrirMidiaAssinada(m.foto)} title="Abrir a foto">
                <StorageImg stored={m.foto} alt={m.nome || m.tag} className="h-full w-full object-cover" />
              </button>
            ) : (
              <ImageOff className="size-8 text-gray-300" />
            )}
          </div>
          {!somenteLeitura && (
            <div className="mt-2 flex gap-2">
              <input ref={arquivo} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => void escolherFoto(e.target.files?.[0])} />
              <button
                type="button"
                disabled={enviando}
                onClick={() => arquivo.current?.click()}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-gray-300 bg-white px-2 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
              >
                {enviando ? <Loader2 className="size-3.5 animate-spin" /> : <Camera className="size-3.5" />}
                {m.foto ? "Trocar foto" : "Tirar ou enviar foto"}
              </button>
              {m.foto && (
                <button type="button" onClick={() => mudar({ foto: null })} className="rounded-lg border border-gray-300 bg-white px-2 text-xs text-gray-500 hover:bg-gray-50" title="Tirar a foto da máquina">
                  Tirar
                </button>
              )}
            </div>
          )}
        </div>

        {/* Campos */}
        <div>
          {!somenteLeitura && comFabricante.length > 0 && (
            <div className="mb-3 flex flex-wrap items-center gap-2 text-xs text-gray-500">
              <Users className="size-3.5" />
              <label htmlFor={`copiar-${m.id}`}>Copiar fabricante de outra máquina:</label>
              <select
                id={`copiar-${m.id}`}
                className="rounded-md border border-gray-300 bg-white px-2 py-1 text-xs"
                value=""
                onChange={(e) => {
                  const o = comFabricante.find((x) => x.id === e.target.value);
                  if (o) {
                    onChange(copiarFabricante(m, o));
                    toast.success(`Fabricante copiado de ${o.tag}, marcado com ** (dado de outra máquina)`);
                  }
                }}
              >
                <option value="">escolha…</option>
                {comFabricante.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.tag} · {o.fabricante}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            {CAMPOS_MAQUINA.map(({ chave, rotulo }) => {
              const origem = m.origem?.[chave] ?? null;
              const ni = m[chave] === NAO_IDENTIFICADO;
              return (
                <div key={chave} className={chave === "endereco_fabricante" || chave === "fabricante" ? "sm:col-span-2" : undefined}>
                  <span className={lbl}>{rotulo}</span>
                  <div className="flex gap-1">
                    <input
                      className={cn(campo, ni && "italic text-gray-500")}
                      value={m[chave]}
                      onChange={(e) => mudarCampo(chave, e.target.value)}
                      onBlur={chave === "cnpj_fabricante" ? (e) => mudarCampo(chave, formatarCnpj(e.target.value)) : undefined}
                      disabled={somenteLeitura}
                      placeholder={DICA[chave]}
                      aria-label={rotulo}
                      maxLength={chave === "endereco_fabricante" ? 300 : 150}
                    />
                    {!somenteLeitura && chave !== "setor" && (
                      <button
                        type="button"
                        onClick={() => mudarCampo(chave, ni ? "" : NAO_IDENTIFICADO)}
                        className={cn("shrink-0 rounded-md border px-1.5 text-[10px] font-semibold", ni ? "border-gray-500 bg-gray-600 text-white" : "border-gray-300 bg-white text-gray-500 hover:bg-gray-50")}
                        title="Não identificado"
                        aria-label={`${rotulo}: não identificado`}
                        aria-pressed={ni}
                      >
                        N/I
                      </button>
                    )}
                    {chave !== "setor" && (
                      <button
                        type="button"
                        onClick={() => girarOrigem(chave)}
                        disabled={somenteLeitura}
                        className={cn(
                          "w-8 shrink-0 rounded-md border text-xs font-bold disabled:cursor-default",
                          origem ? "border-amber-400 bg-amber-50 text-amber-800" : "border-gray-300 bg-white text-gray-300 hover:bg-gray-50",
                        )}
                        title={`${TITULO_ORIGEM[origem ?? "null"]} (clique para trocar)`}
                        aria-label={`${rotulo}: origem do dado`}
                      >
                        {origem ? MARCA_ORIGEM[origem] : "·"}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

/** 0.3.424 (banco v431): situação da Apreciação de Máquinas (NR-12) desta máquina, com link para a apreciação. */
function SeloApreciacao({ s }: { s: SituacaoApreciacao | null }) {
  const fmt = (iso: string | null) => (iso ? iso.slice(0, 10).split("-").reverse().join("/") : "");
  if (!s)
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-2 py-0.5 text-[11px] font-semibold text-gray-500" title="Nenhuma Apreciação de Máquinas tem esta máquina">
        <Cog className="size-3" /> Sem apreciação
      </span>
    );
  const final = s.status === "FINALIZADO";
  return (
    <Link
      href={`/apreciacao-maquinas/${s.id_apreciacao}`}
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold hover:underline",
        final ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-800",
      )}
      title="Abrir a Apreciação de Máquinas"
    >
      <Cog className="size-3" /> {final ? `Apreciada${s.data ? ` em ${fmt(s.data)}` : ""}` : "Apreciação em rascunho"}
    </Link>
  );
}
