import { db } from "./db";

// Deja constancia de lo delicado: quién, qué y sobre qué; nunca el contenido.
export const audit = (professionalId: string, action: string, entity: string, entityId: string) =>
  db.auditLog.create({ data: { professionalId, action, entity, entityId } });
