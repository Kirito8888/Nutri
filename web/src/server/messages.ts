import { db } from "./db";
import { NotFound, UserError } from "./errors";
import { removeFile, saveFile } from "./files";
import { mail } from "./notify";
import { getPatient } from "./patients";

export const MAX_TEXT = 2000;
export type Sender = { role: "professional"; professionalId: string; userId: string; patientId: string } | { role: "patient"; userId: string; patientId: string };

async function conversation(who: Sender) {
  if (who.role === "professional") await getPatient(who.professionalId, who.patientId);
  const patient = await db.patient.findUnique({ where: { id: who.patientId }, include: { professional: { include: { user: true } } } });
  if (!patient || (who.role === "patient" && patient.userId !== who.userId)) throw new NotFound();
  if (who.role === "patient" && !patient.canMessage) throw new UserError("Tu nutricionista no ha activado los mensajes.");
  return patient;
}

export async function thread(who: Sender) {
  const patient = await conversation(who);
  const messages = await db.message.findMany({ where: { patientId: patient.id }, include: { file: true }, orderBy: { createdAt: "desc" }, take: 200 });
  return { patient, messages: messages.reverse() };
}

export async function sendMessage(who: Sender, text: string, attachment?: { name: string; bytes: Uint8Array }) {
  const patient = await conversation(who);
  const body = text.trim();
  if (body.length > MAX_TEXT) throw new UserError(`El mensaje admite ${MAX_TEXT} caracteres.`);
  if (!body && !attachment) throw new UserError("Escribe un mensaje o adjunta un archivo.");
  const file = attachment ? await saveFile(patient.professionalId, patient.id, "MESSAGE_ATTACHMENT", attachment.name, attachment.bytes) : null;
  try {
    await db.message.create({ data: { patientId: patient.id, senderUserId: who.userId, body, fileId: file?.id } });
    if (patient.conversationArchivedAt) await db.patient.update({ where: { id: patient.id }, data: { conversationArchivedAt: null } });
  } catch (e) {
    if (file) await removeFile(file.id);
    throw e;
  }
  // Un aviso por conversación y hora, sin el contenido del mensaje.
  const hour = new Date().toISOString().slice(0, 13);
  if (who.role === "patient") {
    await mail(`message:${patient.id}:pro:${hour}`, patient.professional.user.email, "Tienes un mensaje nuevo", `${patient.name} te ha escrito. Léelo en Mensajes.`);
  } else if (patient.userId && patient.canMessage) {
    await mail(`message:${patient.id}:patient:${hour}`, patient.email, "Tienes un mensaje nuevo", `${patient.professional.name} te ha escrito. Entra en la app para leerlo.`);
  }
}

// Al abrir la conversación se marca como leído lo del otro lado.
export async function markRead(who: Sender) {
  const patient = await conversation(who);
  const theirs = who.role === "patient" ? { not: who.userId } : (patient.userId ?? "");
  await db.message.updateMany({ where: { patientId: patient.id, readAt: null, senderUserId: theirs }, data: { readAt: new Date() } });
}

export const unreadForPatient = (patientId: string, userId: string) =>
  db.message.count({ where: { patientId, readAt: null, senderUserId: { not: userId } } });

// Conversaciones del profesional, la más reciente primero.
export async function inbox(professionalId: string, archived = false) {
  const patients = await db.patient.findMany({
    where: { professionalId, archivedAt: null, messages: { some: {} }, conversationArchivedAt: archived ? { not: null } : null },
    include: { messages: { orderBy: { createdAt: "desc" } } },
  });
  return patients
    .map((p) => ({
      id: p.id,
      name: p.name,
      last: p.messages[0]!,
      unread: p.messages.filter((m) => !m.readAt && m.senderUserId === p.userId).length,
    }))
    .sort((a, b) => b.last.createdAt.getTime() - a.last.createdAt.getTime());
}

export const unreadForProfessional = async (professionalId: string) => (await inbox(professionalId)).reduce((n, c) => n + c.unread, 0);

export async function archiveConversation(professionalId: string, patientId: string, archive: boolean) {
  await getPatient(professionalId, patientId);
  await db.patient.update({ where: { id: patientId }, data: { conversationArchivedAt: archive ? new Date() : null } });
}

// El mismo texto, en la conversación de cada paciente de la etiqueta que puede leerlo.
export async function messageTag(professionalId: string, userId: string, tagId: string, text: string) {
  const patients = await db.patient.findMany({ where: { professionalId, archivedAt: null, userId: { not: null }, canMessage: true, tags: { some: { tagId } } } });
  if (!patients.length) throw new UserError("Nadie con esa etiqueta puede recibir mensajes.");
  for (const p of patients) await sendMessage({ role: "professional", professionalId, userId, patientId: p.id }, text);
  return patients.length;
}
