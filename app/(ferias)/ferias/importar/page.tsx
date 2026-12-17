"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, Clock, FileSpreadsheet, Loader2, Upload } from "lucide-react";
import { useUnidades } from "@/lib/hooks/useUnidades";
import { useImportarEscala, useImportarFerias, useRhColaboradores, useRhSetores, useSalvarSetor, useSouRh } from "@/lib/hooks/useFerias";
import { chaveNome, lerPlanilhaFerias, nomeParecido, type LeituraFerias } from "@/lib/ferias/importar-planilha";
import { dataBr } from "@/lib/ferias/tipos";
import { horaBr, horarioBr, lerPlanilhaEscala, sugerirGestor, type LeituraEscala } from "@/lib/ferias/escala";
import { hojeIso } from "@/lib/ferias/regras";

/**
 * Importar a planilha de férias (0.3.398, v411) — só RH e Admin. Lê o .xlsx no navegador (nada sai do computador
 * antes de confirmar), mostra a prévia e grava pela RPC rh_importar_ferias, que reconhece quem já existe pelo nome.
 * A planilha não diz a unidade: o RH escolhe a unidade e o setor de todos os que forem importados.
 * 0.3.399 (v412): lê também a aba "Escala 5x2" do mesmo arquivo (horário, almoço, gestor e o "ok" = combinado) e grava
 * pela RPC rh_importar_escala; o gestor (só o primeiro nome na planilha) o RH confirma na prévia.
 */
export default function FeriasImportarPage() {
  const souRh = useSouRh();
  const { data: unidades = [] } = useUnidades();
  const { data: setores = [] } = useRhSetores();
  const { data: colabs = [] } = useRhColaboradores();
  const salvarSetor = useSalvarSetor();
  const importar = useImportarFerias();
  const importarEscala = useImportarEscala();

  const [arquivo, setArquivo] = useState<string>("");
  const [lendo, setLendo] = useState(false);
  const [leitura, setLeitura] = useState<LeituraFerias | null>(null);
  const [fora, setFora] = useState<Set<string>>(new Set());
  const [unidade, setUnidade] = useState("");
  const [setor, setSetor] = useState("");
  const [novoSetor, setNovoSetor] = useState("Segurança do Trabalho");
  const [resultado, setResultado] = useState<{ novos: number; atualizados: number; periodos: number; parcelas: number } | null>(null);
  const [escala, setEscala] = useState<LeituraEscala | null>(null);
  const [foraEsc, setForaEsc] = useState<Set<string>>(new Set());
  const [valeDesde, setValeDesde] = useState("");
  const [gestores, setGestores] = useState<Record<string, string>>({});
  const [resultadoEsc, setResultadoEsc] = useState<{ novos: number; escalas: number; gestores: number } | null>(null);

  const setoresUni = setores.filter((s) => s.id_unidade === unidade && s.ativo);
  const existentes = useMemo(() => new Set(colabs.map((c) => chaveNome(c.nome))), [colabs]);
  // Quem pode ser gestor: as pessoas das duas abas e as já cadastradas.
  const nomesGestor = useMemo(() => {
    const todos = [...(escala?.pessoas.map((p) => p.nome) ?? []), ...(leitura?.pessoas.map((p) => p.nome) ?? []), ...colabs.filter((c) => c.ativo).map((c) => c.nome)];
    return [...new Map(todos.map((n) => [chaveNome(n), n])).values()].sort((a, b) => a.localeCompare(b, "pt-BR"));
  }, [escala, leitura, colabs]);
  const parecidos = useMemo(() => {
    const nomes = colabs.map((c) => c.nome);
    return new Map([...(leitura?.pessoas ?? []), ...(escala?.pessoas ?? [])].map((p) => [p.nome, nomeParecido(p.nome, nomes)]));
  }, [leitura, escala, colabs]);

  // Depois de criar o setor, escolhe ele sozinho.
  useEffect(() => {
    if (!setor && unidade) {
      const achado = setoresUni.find((s) => chaveNome(s.nome) === chaveNome(novoSetor));
      if (achado) setSetor(achado.id_setor);
    }
  }, [setoresUni, setor, unidade, novoSetor]);

  if (!souRh) {
    return <div className="mx-auto max-w-3xl rounded-lg border border-dashed border-gray-300 p-10 text-center text-sm text-gray-500">Só o RH e os administradores importam a planilha.</div>;
  }

  async function ler(f: File) {
    setLendo(true);
    setResultado(null);
    setResultadoEsc(null);
    try {
      const XLSX = await import("xlsx");
      const wb = XLSX.read(await f.arrayBuffer(), { type: "array" });
      const linhasDa = (aba: string) => XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[aba], { header: 1, raw: true, defval: null });
      const abaEscala = wb.SheetNames.find((n) => /escala/i.test(n));
      const abaFerias = wb.SheetNames.find((n) => /f[ée]rias/i.test(n)) ?? (abaEscala ? undefined : wb.SheetNames[0]);
      const lidaFerias = abaFerias ? lerPlanilhaFerias(linhasDa(abaFerias)) : null;
      const lidaEscala = abaEscala ? lerPlanilhaEscala(linhasDa(abaEscala), abaEscala, hojeIso()) : null;
      setLeitura(lidaFerias);
      setFora(new Set());
      setEscala(lidaEscala);
      setForaEsc(new Set());
      setValeDesde(lidaEscala?.valeDesde ?? hojeIso());
      if (lidaEscala) {
        const nomes = [...lidaEscala.pessoas.map((p) => p.nome), ...(lidaFerias?.pessoas.map((p) => p.nome) ?? []), ...colabs.map((c) => c.nome)];
        const g: Record<string, string> = {};
        for (const t of new Set(lidaEscala.pessoas.map((p) => p.gestorTexto).filter((x): x is string => !!x))) g[t] = sugerirGestor(t, nomes) ?? "";
        setGestores(g);
      }
      setArquivo(`${f.name} · ${[abaFerias, abaEscala].filter(Boolean).map((a) => `aba "${a}"`).join(" e ")}`);
    } catch {
      setLeitura({ pessoas: [], linhas: 0, erro: "Não consegui ler este arquivo. Use a planilha em .xlsx." });
      setEscala(null);
    } finally {
      setLendo(false);
    }
  }

  const escolhidas = leitura?.pessoas.filter((p) => !fora.has(p.nome)) ?? [];
  const totPer = escolhidas.reduce((s, p) => s + p.periodos.length, 0);
  const totParc = escolhidas.reduce((s, p) => s + p.periodos.reduce((t, q) => t + q.parcelas.length, 0), 0);
  const feriasOk = !!leitura && !leitura.erro;
  const escalaOk = !!escala && !escala.erro && escala.pessoas.length > 0;
  const escolhidasEsc = escala?.pessoas.filter((p) => !foraEsc.has(p.nome)) ?? [];
  const gestoresTexto = Object.keys(gestores).sort((a, b) => a.localeCompare(b, "pt-BR"));
  const novosEsc = escolhidasEsc.filter((p) => !existentes.has(chaveNome(p.nome)) && !(leitura?.pessoas ?? []).some((q) => chaveNome(q.nome) === chaveNome(p.nome))).length;

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <div>
        <h1 className="flex items-center gap-2 text-xl font-semibold text-gray-900"><FileSpreadsheet className="size-5 text-marca-primary" /> Importar planilha de férias</h1>
        <p className="text-sm text-gray-500">
          Modelo da planilha &quot;Férias - 2027&quot;: colunas COLABORADOR, DT ADMISSÃO, PERÍODO AQU. INICIAL e FINAL, ÍNICIO DAS
          FÉRIAS e QTD DE DIAS. Prazos, fim e retorno o sistema calcula. Se o arquivo tiver a aba &quot;Escala 5x2&quot; (GESTOR,
          COLABORADOR, ESCALA, ALMOÇO e o &quot;ok&quot;), ela também é lida. Quem já está cadastrado é reconhecido pelo nome e
          não duplica; importar de novo não repete nada.
        </p>
      </div>

      <section className="space-y-3 rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
        <p className="text-sm font-medium text-gray-800">1. Arquivo</p>
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-marca-primary px-3 py-1.5 text-sm font-medium text-marca-primary hover:bg-marca-light">
          {lendo ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />} Escolher planilha (.xlsx)
          <input type="file" accept=".xlsx,.xls" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void ler(f); e.target.value = ""; }} />
        </label>
        {arquivo && <span className="ml-2 text-xs text-gray-500">{arquivo}</span>}
        {leitura?.erro && <p className="text-sm text-red-700">{leitura.erro}</p>}
        {escala?.erro && <p className="text-sm text-red-700">{escala.erro}</p>}
      </section>

      {(feriasOk || escalaOk) && (
        <>
          <section className="space-y-3 rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
            <p className="text-sm font-medium text-gray-800">2. Para onde vão estas pessoas</p>
            <div className="flex flex-wrap items-end gap-3">
              <label className="text-xs text-gray-600">Unidade
                <select value={unidade} onChange={(e) => { setUnidade(e.target.value); setSetor(""); }} className="mt-0.5 block rounded-md border border-gray-300 px-2 py-1.5 text-sm">
                  <option value="">Escolha…</option>
                  {unidades.map((u) => <option key={u.id_unidade} value={u.id_unidade}>{u.nome}</option>)}
                </select>
              </label>
              <label className="text-xs text-gray-600">Setor
                <select value={setor} disabled={!unidade} onChange={(e) => setSetor(e.target.value)} className="mt-0.5 block rounded-md border border-gray-300 px-2 py-1.5 text-sm disabled:bg-gray-50">
                  <option value="">Escolha…</option>
                  {setoresUni.map((s) => <option key={s.id_setor} value={s.id_setor}>{s.nome}</option>)}
                </select>
              </label>
              {unidade && !setor && (
                <div className="flex items-end gap-1">
                  <label className="text-xs text-gray-600">ou criar o setor
                    <input value={novoSetor} onChange={(e) => setNovoSetor(e.target.value)} className="mt-0.5 block rounded-md border border-gray-300 px-2 py-1.5 text-sm" />
                  </label>
                  <button type="button" disabled={!novoSetor.trim() || salvarSetor.isPending} onClick={() => salvarSetor.mutate({ id_unidade: unidade, nome: novoSetor, ordem: setoresUni.length })}
                    className="rounded-md border border-gray-300 px-3 py-1.5 text-sm hover:bg-gray-50 disabled:opacity-50">Criar</button>
                </div>
              )}
            </div>
          </section>

          {leitura && feriasOk && <section className="space-y-3 rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm font-medium text-gray-800">3. Prévia das férias</p>
              <span className="text-xs text-gray-500">
                {leitura.linhas} linhas · {leitura.pessoas.length} pessoas · marcadas: {escolhidas.length} pessoas, {totPer} períodos, {totParc} férias
              </span>
            </div>
            <div className="max-h-[50vh] overflow-auto rounded-lg border border-gray-100">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-gray-50 text-left text-xs uppercase tracking-wide text-gray-500">
                  <tr>
                    <th className="px-2 py-1.5" />
                    <th className="px-2 py-1.5">Nome</th>
                    <th className="px-2 py-1.5">Gestor</th>
                    <th className="px-2 py-1.5">Admissão</th>
                    <th className="px-2 py-1.5">Períodos</th>
                    <th className="px-2 py-1.5">Férias</th>
                    <th className="px-2 py-1.5">Atenção</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {leitura.pessoas.map((p) => (
                    <tr key={p.nome} className={fora.has(p.nome) ? "text-gray-400" : ""}>
                      <td className="px-2 py-1.5">
                        <input type="checkbox" aria-label={`Importar ${p.nome}`} checked={!fora.has(p.nome)}
                          onChange={(e) => { const n = new Set(fora); if (e.target.checked) n.delete(p.nome); else n.add(p.nome); setFora(n); }} className="size-4" />
                      </td>
                      <td className="px-2 py-1.5">
                        {p.nome}
                        {existentes.has(chaveNome(p.nome)) && <span className="ml-1 rounded bg-sky-100 px-1 text-[10px] text-sky-800">já cadastrado</span>}
                      </td>
                      <td className="px-2 py-1.5 text-xs">{p.gestor ?? "—"}</td>
                      <td className="px-2 py-1.5 text-xs">{dataBr(p.admissao)}</td>
                      <td className="px-2 py-1.5 text-xs">{p.periodos.map((x) => `${dataBr(x.inicio)}–${dataBr(x.fim)}`).join("; ") || "—"}</td>
                      <td className="px-2 py-1.5 text-xs">{p.periodos.flatMap((x) => x.parcelas).map((x) => `${dataBr(x.inicio)} (${x.dias}d)`).join("; ") || "—"}</td>
                      <td className="px-2 py-1.5 text-xs text-amber-700">
                        {parecidos.get(p.nome) && (
                          <span className="mb-0.5 flex items-start gap-1 font-medium"><AlertTriangle className="mt-0.5 size-3 shrink-0" />Parece ser &quot;{parecidos.get(p.nome)}&quot;, já no cadastro. Se for, deixe os dois nomes iguais antes de importar, senão entra em dobro.</span>
                        )}
                        {p.problemas.length > 0 && <span className="inline-flex items-start gap-1"><AlertTriangle className="mt-0.5 size-3 shrink-0" />{p.problemas.join(" ")}</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button type="button" disabled={!unidade || !setor || escolhidas.length === 0 || importar.isPending}
                onClick={async () => setResultado(await importar.mutateAsync({ id_unidade: unidade, id_setor: setor, pessoas: escolhidas }))}
                className="inline-flex items-center gap-1.5 rounded-md bg-marca-primary px-3 py-1.5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50">
                {importar.isPending && <Loader2 className="size-4 animate-spin" />} Importar {escolhidas.length} pessoas
              </button>
              {(!unidade || !setor) && <span className="text-xs text-gray-500">Escolha a unidade e o setor.</span>}
            </div>
            {resultado && (
              <p className="flex items-center gap-1.5 rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
                <CheckCircle2 className="size-4" />
                Importado: {resultado.novos} colaboradores novos, {resultado.atualizados} atualizados, {resultado.periodos} períodos e {resultado.parcelas} férias.
                <Link href="/ferias/ferias" className="ml-1 font-medium underline">Ver as férias</Link>
              </p>
            )}
          </section>}

          {escala && escalaOk && (
            <section className="space-y-3 rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
              <div className="flex flex-wrap items-center gap-2">
                <p className="flex items-center gap-1.5 text-sm font-medium text-gray-800"><Clock className="size-4 text-marca-primary" /> {feriasOk ? "4" : "3"}. Escala 5x2</p>
                <span className="text-xs text-gray-500">
                  {escala.pessoas.length} pessoas · marcadas: {escolhidasEsc.length}{novosEsc > 0 && ` (${novosEsc} ainda não cadastradas: entram sem data de admissão)`}
                </span>
              </div>
              <div className="flex flex-wrap items-end gap-4">
                <label className="text-xs text-gray-600">Vale a partir de
                  <input type="date" value={valeDesde} onChange={(e) => setValeDesde(e.target.value)} className="mt-0.5 block rounded-md border border-gray-300 px-2 py-1.5 text-sm" />
                </label>
                {gestoresTexto.map((t) => (
                  <label key={t} className="text-xs text-gray-600">Gestor &quot;{t}&quot; é
                    <select value={gestores[t] ?? ""} onChange={(e) => setGestores({ ...gestores, [t]: e.target.value })}
                      className={`mt-0.5 block max-w-[220px] rounded-md border px-2 py-1.5 text-sm ${gestores[t] ? "border-gray-300" : "border-amber-400 bg-amber-50"}`}>
                      <option value="">Escolha… (ou fica sem gestor)</option>
                      {nomesGestor.map((n) => <option key={n} value={n}>{n}</option>)}
                    </select>
                  </label>
                ))}
              </div>
              {escala.ignoradas.length > 0 && (
                <p className="text-xs text-amber-700">Linhas ignoradas: {escala.ignoradas.join(" ")}</p>
              )}
              <div className="max-h-[50vh] overflow-auto rounded-lg border border-gray-100">
                <table className="w-full text-sm">
                  <thead className="sticky top-0 bg-gray-50 text-left text-xs uppercase tracking-wide text-gray-500">
                    <tr>
                      <th className="px-2 py-1.5" />
                      <th className="px-2 py-1.5">Nome</th>
                      <th className="px-2 py-1.5">Gestor</th>
                      <th className="px-2 py-1.5">Horário</th>
                      <th className="px-2 py-1.5">Almoço</th>
                      <th className="px-2 py-1.5">Combinado</th>
                      <th className="px-2 py-1.5">Atenção</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {escala.pessoas.map((p) => (
                      <tr key={p.nome} className={foraEsc.has(p.nome) ? "text-gray-400" : ""}>
                        <td className="px-2 py-1.5">
                          <input type="checkbox" aria-label={`Importar a escala de ${p.nome}`} checked={!foraEsc.has(p.nome)}
                            onChange={(e) => { const n = new Set(foraEsc); if (e.target.checked) n.delete(p.nome); else n.add(p.nome); setForaEsc(n); }} className="size-4" />
                        </td>
                        <td className="px-2 py-1.5">
                          {p.nome}
                          {existentes.has(chaveNome(p.nome)) && <span className="ml-1 rounded bg-sky-100 px-1 text-[10px] text-sky-800">já cadastrado</span>}
                        </td>
                        <td className="px-2 py-1.5 text-xs">
                          {p.gestorTexto ? (gestores[p.gestorTexto] && chaveNome(gestores[p.gestorTexto]) !== chaveNome(p.nome) ? gestores[p.gestorTexto] : <span className="text-gray-400">—</span>) : "—"}
                        </td>
                        <td className="whitespace-nowrap px-2 py-1.5 text-xs">{horarioBr(p.entrada, p.saida)}</td>
                        <td className="whitespace-nowrap px-2 py-1.5 text-xs">{p.almoco_livre ? "sem horário fixo" : horaBr(p.almoco)}</td>
                        <td className="px-2 py-1.5 text-xs">{p.combinado ? "sim" : "—"}</td>
                        <td className="px-2 py-1.5 text-xs text-amber-700">
                          {parecidos.get(p.nome) && (
                            <span className="mb-0.5 flex items-start gap-1 font-medium"><AlertTriangle className="mt-0.5 size-3 shrink-0" />Parece ser &quot;{parecidos.get(p.nome)}&quot;, já no cadastro. Se for, deixe os dois nomes iguais antes de importar, senão entra em dobro.</span>
                          )}
                          {p.problemas.length > 0 && <span className="inline-flex items-start gap-1"><AlertTriangle className="mt-0.5 size-3 shrink-0" />{p.problemas.join(" ")}</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <button type="button" disabled={!unidade || !setor || !valeDesde || escolhidasEsc.length === 0 || importarEscala.isPending}
                  onClick={async () => setResultadoEsc(await importarEscala.mutateAsync({ id_unidade: unidade, id_setor: setor, vale_desde: valeDesde, pessoas: escolhidasEsc, gestores }))}
                  className="inline-flex items-center gap-1.5 rounded-md bg-marca-primary px-3 py-1.5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50">
                  {importarEscala.isPending && <Loader2 className="size-4 animate-spin" />} Importar a escala de {escolhidasEsc.length} pessoas
                </button>
                {(!unidade || !setor) && <span className="text-xs text-gray-500">Escolha a unidade e o setor.</span>}
                {feriasOk && !resultado && <span className="text-xs text-gray-500">Dica: importe as férias primeiro, para as pessoas novas já entrarem com a admissão.</span>}
              </div>
              {resultadoEsc && (
                <p className="flex items-center gap-1.5 rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
                  <CheckCircle2 className="size-4" />
                  Importado: {resultadoEsc.escalas} escalas, {resultadoEsc.novos} colaboradores novos e {resultadoEsc.gestores} gestores ligados.
                  <Link href="/ferias/escala" className="ml-1 font-medium underline">Ver a escala</Link>
                </p>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
}
