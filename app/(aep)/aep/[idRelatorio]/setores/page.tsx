import { redirect } from "next/navigation";

// 0.3.345: a AEP é editada numa página só (/aep/<id>); este endereço antigo abre a aba "setores".
export default async function Page({ params }: { params: Promise<{ idRelatorio: string }> }) {
  const { idRelatorio } = await params;
  redirect(`/aep/${encodeURIComponent(idRelatorio)}?aba=setores`);
}
