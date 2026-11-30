import { redirect } from "next/navigation";

// 0.3.347: a AET é editada numa página só (/aet/<id>); este endereço antigo abre a aba "psicossocial".
export default async function Page({ params }: { params: Promise<{ idRelatorio: string }> }) {
  const { idRelatorio } = await params;
  redirect(`/aet/${encodeURIComponent(idRelatorio)}?aba=psicossocial`);
}
