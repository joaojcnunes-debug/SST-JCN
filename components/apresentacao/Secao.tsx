import { type ReactNode } from "react";

/**
 * Uma "tela" da apresentação: título, uma frase de leitura e o conteúdo. Ocupa a altura da tela (scroll-snap) e,
 * no PDF/impressão, vira uma página (break-after).
 */
export default function Secao({
  id,
  titulo,
  leitura,
  cabecalho,
  children,
  oculta,
}: {
  id: string;
  titulo: string;
  leitura?: string;
  /** Linha do topo de cada página do PDF (marca, título, período, unidade); não aparece na tela. */
  cabecalho?: ReactNode;
  children: ReactNode;
  /** 0.3.384 (v401): seção escondida em Personalizar (não aparece na tela nem no PDF). */
  oculta?: boolean;
}) {
  if (oculta) return null;
  return (
    <section
      id={id}
      data-secao
      className="flex min-h-[calc(100vh-1rem)] snap-start flex-col px-4 py-8 md:px-8 apresentando:min-h-screen apresentando:px-12 apresentando:py-10 print:min-h-0 print:break-after-page"
    >
      {cabecalho && <div className="apresentacao-cab-print">{cabecalho}</div>}
      {titulo && <h2 className="text-xl font-bold text-gray-900 apresentando:text-4xl">{titulo}</h2>}
      {leitura && <p className="mt-1 text-sm text-gray-500 apresentando:text-xl">{leitura}</p>}
      <div className="mt-5 flex flex-1 flex-col apresentando:mt-8">{children}</div>
    </section>
  );
}
