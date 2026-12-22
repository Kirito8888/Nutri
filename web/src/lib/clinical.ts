// Campos de la historia clínica. Los usan la ficha, el formulario previo y la validación.
export const CLINICAL_SECTIONS = [
  {
    title: "Motivo y objetivos",
    fields: [
      { key: "visitReason", label: "Motivo de la consulta", patient: true },
      { key: "expectations", label: "Qué espera conseguir", patient: true },
      { key: "clinicalGoals", label: "Objetivos clínicos", patient: false },
    ],
  },
  {
    title: "Hábitos",
    fields: [
      { key: "occupation", label: "Trabajo y horarios", patient: true },
      { key: "sleepHabits", label: "Sueño", patient: true },
      { key: "activityHabits", label: "Actividad física", patient: true },
      { key: "bowelHabits", label: "Tránsito intestinal", patient: true },
      { key: "tobaccoAlcohol", label: "Tabaco y alcohol", patient: true },
    ],
  },
  {
    title: "Alimentación",
    fields: [
      { key: "dietaryHistory", label: "Dietas anteriores", patient: true },
      { key: "dietType", label: "Tipo de alimentación", patient: true },
      { key: "foodPreferences", label: "Alimentos que le gustan", patient: true },
      { key: "foodDislikes", label: "Alimentos que no le gustan", patient: true },
      { key: "usualIntake", label: "Recordatorio de un día habitual", patient: false },
    ],
  },
  {
    title: "Salud",
    fields: [
      { key: "allergies", label: "Alergias", patient: true },
      { key: "intolerances", label: "Intolerancias", patient: true },
      { key: "conditions", label: "Enfermedades", patient: true },
      { key: "medication", label: "Medicación", patient: true },
      { key: "supplements", label: "Suplementos", patient: true },
      { key: "familyHistory", label: "Antecedentes familiares", patient: true },
    ],
  },
] as const;

export const CLINICAL_FIELDS = CLINICAL_SECTIONS.flatMap((s) => [...s.fields]);
export type ClinicalKey = (typeof CLINICAL_FIELDS)[number]["key"];
export type ClinicalValues = Partial<Record<ClinicalKey, string | null>>;
export const FIELD_MAX = 2000;
