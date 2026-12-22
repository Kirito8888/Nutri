import { db } from "./db";
import { allow, forget } from "./limit";
import { mail } from "./notify";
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
  const address = email.trim().toLowerCase();
  // Frena a quien va probando contraseñas; al acertar, la cuenta vuelve a cero.
  if (!allow(`login:${address}`, 10, 15 * 6e4)) throw new UserError("Demasiados intentos. Espera un cuarto de hora o recupera la contraseña.");
  const user = await db.user.findUnique({ where: { email: address }, include: { patient: true } });
  if (!user || !(await verifyPassword(password, user.passwordHash))) throw new UserError("Correo o contraseña incorrectos.");
  forget(`login:${address}`);
  if (user.patient?.archivedAt) throw new UserError("Tu acceso está desactivado. Habla con tu nutricionista.");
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

// Responde igual exista o no la cuenta: no revela quién está registrado.
export async function requestReset(rawEmail: string, origin: string) {
  const email = rawEmail.trim().toLowerCase();
  if (!allow(`reset:${email}`, 3, 36e5) || !allow("reset:*", 30, 36e5)) return;
  const user = await db.user.findUnique({ where: { email }, include: { patient: true } });
  if (!user || user.patient?.archivedAt) return;
  const token = newToken();
  await db.$transaction([
    db.accessToken.deleteMany({ where: { userId: user.id, kind: "PASSWORD_RESET" } }),
    db.accessToken.create({ data: { kind: "PASSWORD_RESET", tokenHash: hashToken(token), userId: user.id, expiresAt: new Date(Date.now() + 36e5) } }),
  ]);
  await mail(`reset:${hashToken(token)}`, email, "Cambia tu contraseña",
    `Elige una nueva aquí (el enlace dura una hora y sirve una vez): ${origin}/recuperar/${token}\nSi no lo has pedido, no hagas nada.`);
}

export async function findReset(token: string) {
  const row = await db.accessToken.findUnique({ where: { tokenHash: hashToken(token) }, include: { user: true } });
  if (!row || row.kind !== "PASSWORD_RESET" || row.usedAt || row.expiresAt < new Date() || !row.user) return null;
  return { id: row.id, user: row.user };
}

export async function resetPassword(token: string, password: string) {
  const found = await findReset(token);
  if (!found) throw new UserError("El enlace ya no es válido. Pide otro.");
  if (password.length < 10 || password.length > 200) throw new UserError("La contraseña necesita al menos 10 caracteres.");
  const passwordHash = await hashPassword(password);
  await db.$transaction(async (tx) => {
    const used = await tx.accessToken.updateMany({ where: { id: found.id, usedAt: null }, data: { usedAt: new Date() } });
    if (used.count !== 1) throw new UserError("El enlace ya se ha usado.");
    await tx.user.update({ where: { id: found.user.id }, data: { passwordHash } });
    await tx.session.deleteMany({ where: { userId: found.user.id } });
  });
  forget(`login:${found.user.email}`);
  return found.user;
}
