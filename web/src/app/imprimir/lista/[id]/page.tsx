import { notFound } from "next/navigation";
import { PrintControls } from "@/components/print-controls";
import { num } from "@/lib/text";
import { listEquivalentLists } from "@/server/lists";
import { requireProfessional } from "@/server/session";

export const metadata = { title: "Lista de alimentos" };

export default async function PrintListPage({ params }: { params: Promise<{ id: string }> }) {
  const pro = await requireProfessional();
  const { id } = await params;
  const list = (await listEquivalentLists(pro.id)).find((l) => l.id === id);
  if (!list) notFound();
  return (
    <main className="mx-auto flex max-w-content flex-col gap-4 bg-surface p-4 md:p-8 print:p-0">
      <div className="print:hidden"><PrintControls /></div>
      <header>
        <p className="font-semibold text-accent">{pro.name}</p>
        <h1 className="text-xl break-words">{list.name}</h1>
        <p className="text-text-muted">Elige uno. Cada cantidad equivale a las demás.</p>
      </header>
      <ul className="divide-y divide-border">
        {list.items.map((i) => <li key={i.id} className="py-2">{num.format(i.grams)} g de {i.food.name}</li>)}
      </ul>
    </main>
  );
}
