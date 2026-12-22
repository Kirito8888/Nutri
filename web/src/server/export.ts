import { audit } from "./audit";
import { db } from "./db";

// Excel interpreta como fórmula lo que empieza por = + - @: se neutraliza.
function cell(value: unknown) {
  let s = value == null ? "" : String(value);
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[";\n\r]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
}
// Punto y coma y BOM: así Excel en español lo abre bien.
const csv = (rows: unknown[][]) => "\uFEFF" + rows.map((r) => r.map(cell).join(";")).join("\r\n") + "\r\n";

export async function exportCsv(professionalId: string, what: "pacientes" | "mediciones") {
  let rows: unknown[][];
  if (what === "pacientes") {
    const patients = await db.patient.findMany({ where: { professionalId }, include: { clinicalRecord: true }, orderBy: { searchName: "asc" } });
    const clinical = [...new Set(patients.flatMap((p) => Object.entries(p.clinicalRecord ?? {}).filter(([k]) => !["id", "patientId", "filledBy", "createdAt", "updatedAt"].includes(k)).map(([k]) => k)))];
    rows = [
      ["id", "nombre", "sexo", "nacimiento", "pais", "correo", "telefono", "archivado", ...clinical],
      ...patients.map((p) => [p.id, p.name, p.sex === "FEMALE" ? "mujer" : "hombre", p.birthDate, p.country, p.email, p.phone, p.archivedAt ? "sí" : "no",
        ...clinical.map((k) => (p.clinicalRecord as Record<string, unknown> | null)?.[k])]),
    ];
  } else {
    const list = await db.measurement.findMany({ where: { patient: { professionalId } }, include: { patient: true, type: true }, orderBy: [{ patient: { searchName: "asc" } }, { measuredOn: "asc" }] });
    rows = [
      ["paciente_id", "paciente", "fecha", "medida", "valor", "unidad", "apuntado_por"],
      ...list.map((m) => [m.patientId, m.patient.name, m.measuredOn, m.type.name, String(m.value).replace(".", ","), m.type.unit, m.author === "PATIENT" ? "paciente" : "profesional"]),
    ];
  }
  await audit(professionalId, "export", "Professional", professionalId);
  return csv(rows);
}
