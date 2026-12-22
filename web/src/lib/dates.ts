export const DEFAULT_TZ = "Europe/Madrid";

// Día de calendario «AAAA-MM-DD» en la zona indicada.
export function today(timeZone = DEFAULT_TZ, now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

export const weekdayBit = (day: string) => 1 << ((new Date(`${day}T12:00:00Z`).getUTCDay() + 6) % 7);

export const formatDay = (day: string) =>
  new Intl.DateTimeFormat("es-ES", { timeZone: "UTC", day: "numeric", month: "long", year: "numeric" }).format(new Date(`${day}T12:00:00Z`));

export const formatTime = (min: number) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;

export const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);

// Día y minuto del reloj de la zona para un instante.
export function zonedParts(date: Date, timeZone = DEFAULT_TZ) {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)!.value;
  return { day: `${get("year")}-${get("month")}-${get("day")}`, min: Number(get("hour")) * 60 + Number(get("minute")) };
}

// Instante UTC de «día + minuto» en la zona. Devuelve null si esa hora no existe (salto de marzo).
// Si ocurre dos veces (octubre), toma la primera.
export function zonedToUtc(day: string, min: number, timeZone = DEFAULT_TZ) {
  const wall = Date.parse(`${day}T00:00:00Z`) + min * 6e4;
  const offsetAt = (t: number) => {
    const p = zonedParts(new Date(t), timeZone);
    return Date.parse(`${p.day}T00:00:00Z`) + p.min * 6e4 - t;
  };
  // Los dos desfases posibles son los de un día antes y un día después.
  const found = [wall - offsetAt(wall - 864e5), wall - offsetAt(wall + 864e5)].filter((t) => t + offsetAt(t) === wall);
  return found.length ? new Date(Math.min(...found)) : null;
}

export const formatWhen = (date: Date, timeZone = DEFAULT_TZ) =>
  new Intl.DateTimeFormat("es-ES", { timeZone, weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(date);

// «AAAA-MM-DD» de un día que existe: Date acepta el 31 de febrero y lo convierte en marzo.
export function isDay(value: string | undefined): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T12:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}
