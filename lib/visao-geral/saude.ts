/**
 * Saúde dos documentos dos clientes (tela Início): em dia, a vencer em 60 dias, vencidos e sem validade.
 * Saiu de dentro de app/(hub)/inicio/page.tsx (0.3.379) para a Apresentação de Indicadores usar a MESMA conta.
 */
import type { DocumentosValidade } from "./pulso";

export const DIAS_A_VENCER = 60;

export interface SaudeDocumentos extends DocumentosValidade {
  total: number;
}

/** `hoje` = meia-noite local de hoje (a tela Início usa `new Date()` com `setHours(0,0,0,0)`). */
export function contarSaude(laudos: readonly { data_validade: string | null }[], hoje: Date): SaudeDocumentos {
  const s: SaudeDocumentos = { total: laudos.length, emDia: 0, vencendo: 0, vencido: 0, semValidade: 0 };
  const base = new Date(hoje);
  base.setHours(0, 0, 0, 0);
  for (const l of laudos) {
    if (!l.data_validade) {
      s.semValidade++;
      continue;
    }
    const dias = Math.round((new Date(l.data_validade + "T00:00:00").getTime() - base.getTime()) / 86_400_000);
    if (dias < 0) s.vencido++;
    else if (dias <= DIAS_A_VENCER) s.vencendo++;
    else s.emDia++;
  }
  return s;
}
