export const WEEKDAYS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];
export const ALL_DAYS = 127;

export const bitsOf = (mask: number) => WEEKDAYS.map((_, i) => i).filter((i) => mask & (1 << i));

// «Todos los días», «Lun–Vie», «Sáb, Dom»…
export function maskLabel(mask: number) {
  const days = bitsOf(mask);
  if (!days.length) return "Sin días";
  if (mask === ALL_DAYS) return "Todos los días";
  if (days.length === 1) return WEEKDAYS[days[0]!]!;
  const short = days.map((i) => WEEKDAYS[i]!.slice(0, 3));
  const run = days.length > 2 && days.at(-1)! - days[0]! === days.length - 1;
  return run ? `${short[0]}–${short.at(-1)}` : short.join(", ");
}
