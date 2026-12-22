import { db } from "./db";
import { UserError } from "./errors";
import { hashPassword, hashToken, newToken, verifyPassword } from "./password";

const DEFAULT_SECTIONS = ["Entrante", "Plato", "Postre", "Bebida", "Otros"];

export async function registerProfessional(input: { name: string; email: string; password: string }) {
  const email = input.email.trim().toLowerCase();
  if (await db.user.findUnique({ where: { email } })) throw new UserError("Ya existe una cuenta con ese correo.");
  return db.user.create({
    data: {
      email,
      passwordHash: await hashPassword(input.password),
      role: "PROFESSIONAL",
      professional: {
        create: {
          name: input.name.trim(),
          slug: `p-${newToken().slice(0, 8).toLowerCase()}`,
          mealSections: DEFAULT_SECTIONS,
          hiddenFormFields: [],
          enabledMeasures: ["weight", "height"],
        },
      },
    },
  });
}

export async function checkCredentials(email: string, password: string) {
  const user = await db.user.findUnique({ where: { email: email.trim().toLowerCase() } });
  if (!user || !(await verifyPassword(password, user.passwordHash))) throw new UserError("Correo o contraseña incorrectos.");
  return user;
}

export async function findInvite(token: string) {
  const row = await db.accessToken.findUnique({ where: { tokenHash: hashToken(token) }, include: { patient: true } });
  if (!row || row.kind !== "PATIENT_INVITE" || row.usedAt || row.expiresAt < new Date() || !row.patient?.email || row.patient.userId) return null;
  return { id: row.id, patient: row.patient, email: row.patient.email };
}

export async function acceptInvite(token: string, password: string) {
  const invite = await findInvite(token);
  if (!invite) throw new UserError("La invitación ya no es válida. Pide una nueva a tu nutricionista.");
  const passwordHash = await hashPassword(password);
  return db.$transaction(async (tx) => {
    // Marcar primero el enlace impide que dos peticiones lo usen a la vez.
    const used = await tx.accessToken.updateMany({ where: { id: invite.id, usedAt: null }, data: { usedAt: new Date() } });
    if (used.count !== 1) throw new UserError("La invitación ya se ha usado.");
    if (await tx.user.findUnique({ where: { email: invite.email } })) throw new UserError("Ese correo ya tiene una cuenta.");
    const user = await tx.user.create({ data: { email: invite.email, passwordHash, role: "PATIENT" } });
    await tx.patient.update({ where: { id: invite.patient.id }, data: { userId: user.id } });
    return user;
  });
}

export async function changePassword(userId: string, current: string, next: string) {
  const user = await db.user.findUniqueOrThrow({ where: { id: userId } });
  if (!(await verifyPassword(current, user.passwordHash))) throw new UserError("La contraseña actual no es correcta.");
  if (next.length < 10 || next.length > 200) throw new UserError("La contraseña nueva necesita al menos 10 caracteres.");
  await db.user.update({ where: { id: userId }, data: { passwordHash: await hashPassword(next) } });
  // Cierra las demás sesiones; quien llama abre una nueva.
  await db.session.deleteMany({ where: { userId } });
}
