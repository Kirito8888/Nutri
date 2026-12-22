import { MessageCircle } from "lucide-react";
import { Thread } from "@/components/chat";
import { MarkRead } from "@/components/mark-read";
import { EmptyState } from "@/components/ui/surface";
import { thread } from "@/server/messages";
import { requirePatient } from "@/server/session";
import { readFromPro, sendToPro } from "../../actions";

export const metadata = { title: "Mensajes · Nutri" };

export default async function MyMessagesPage() {
  const patient = await requirePatient();
  if (!patient.canMessage) return <EmptyState icon={<MessageCircle className="size-8" />} title="Mensajes desactivados" hint="Tu nutricionista no ha activado los mensajes para tu cuenta." />;
  const { patient: row, messages } = await thread({ role: "patient", userId: patient.userId, patientId: patient.id });
  return (
    <>
      <h1 className="text-xl break-words">{row.professional.name}</h1>
      <MarkRead action={readFromPro} />
      <Thread messages={messages} me={patient.userId} other={row.professional.name} action={sendToPro} />
    </>
  );
}
