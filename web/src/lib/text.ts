export const normalize = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
export const num = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 1 });
export const kcal = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 0 });
