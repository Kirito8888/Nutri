export const DEFAULT_TZ = "Europe/Madrid";

// Día de calendario «AAAA-MM-DD» en la zona indicada.
export function today(timeZone = DEFAULT_TZ, now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

export const weekdayBit = (day: string) => 1 << ((new Date(`${day}T12:00:00Z`).getUTCDay() + 6) % 7);

export const formatDay = (day: string) =>
  new Intl.DateTimeFormat("es-ES", { timeZone: "UTC", day: "numeric", month: "long", year: "numeric" }).format(new Date(`${day}T12:00:00Z`));

export const formatTime = (min: number) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
