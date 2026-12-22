import type { MeasurementGroup } from "@/generated/prisma/enums";

export const GROUP_LABELS: Record<MeasurementGroup, string> = {
  BASIC: "Básicas",
  CIRCUMFERENCE: "Perímetros",
  BODY_COMPOSITION: "Composición corporal",
  SKINFOLD: "Pliegues",
  BLOOD: "Analítica de sangre",
};

// [código, nombre, grupo, unidad, mínimo, máximo]. Los límites solo frenan errores al teclear:
// no son rangos de referencia clínicos.
export const MEASUREMENT_TYPES: [string, string, MeasurementGroup, string, number, number][] = [
  ["weight", "Peso", "BASIC", "kg", 20, 350],
  ["height", "Altura", "BASIC", "cm", 40, 250],
  ["waist", "Cintura", "CIRCUMFERENCE", "cm", 30, 250],
  ["hip", "Cadera", "CIRCUMFERENCE", "cm", 30, 250],
  ["arm", "Brazo", "CIRCUMFERENCE", "cm", 10, 90],
  ["thigh", "Muslo", "CIRCUMFERENCE", "cm", 20, 130],
  ["calf", "Pantorrilla", "CIRCUMFERENCE", "cm", 15, 90],
  ["body_fat", "Grasa corporal", "BODY_COMPOSITION", "%", 2, 75],
  ["muscle_mass", "Masa muscular", "BODY_COMPOSITION", "kg", 5, 150],
  ["visceral_fat", "Grasa visceral (índice)", "BODY_COMPOSITION", "nivel", 1, 60],
  ["sf_triceps", "Pliegue tricipital", "SKINFOLD", "mm", 2, 80],
  ["sf_subscapular", "Pliegue subescapular", "SKINFOLD", "mm", 2, 80],
  ["sf_abdominal", "Pliegue abdominal", "SKINFOLD", "mm", 2, 90],
  ["sf_thigh", "Pliegue del muslo", "SKINFOLD", "mm", 2, 90],
  ["glucose", "Glucosa en ayunas", "BLOOD", "mg/dL", 20, 900],
  ["cholesterol", "Colesterol total", "BLOOD", "mg/dL", 40, 700],
  ["hdl", "Colesterol HDL", "BLOOD", "mg/dL", 5, 200],
  ["ldl", "Colesterol LDL", "BLOOD", "mg/dL", 10, 500],
  ["triglycerides", "Triglicéridos", "BLOOD", "mg/dL", 10, 3000],
  ["bp_sys", "Tensión sistólica", "BLOOD", "mmHg", 50, 280],
  ["bp_dia", "Tensión diastólica", "BLOOD", "mmHg", 30, 180],
];
