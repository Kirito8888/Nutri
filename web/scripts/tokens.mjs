// Genera el tema de Tailwind a partir de replica/design/tokens.json.
// Salida: src/app/tokens.css (la usa la app) y una copia en replica/design/.
import { readFileSync, writeFileSync } from "node:fs";

const design = new URL("../../replica/design/", import.meta.url);
const t = JSON.parse(readFileSync(new URL("tokens.json", design), "utf8"));

const v = [];
for (const [k, c] of Object.entries(t.color)) v.push(`--color-${k}: ${c};`);
v.push(`--font-sans: ${t.font.sans};`, `--font-mono: ${t.font.mono};`);
for (const [k, s] of Object.entries(t.type)) {
  v.push(`--text-${k}: ${s.size / 16}rem;`);
  v.push(`--text-${k}--line-height: ${s.line / 16}rem;`);
  v.push(`--text-${k}--font-weight: ${s.weight};`);
}
for (const [k, r] of Object.entries(t.radius)) v.push(`--radius-${k}: ${r}px;`);
for (const [k, s] of Object.entries(t.shadow)) v.push(`--shadow-${k}: ${s};`);
v.push(`--ease-standard: ${t.motion.ease};`);
for (const [k, n] of Object.entries(t.layout)) v.push(`--spacing-${k}: ${n}px;`);

// "initial" borra la paleta y las escalas de serie de Tailwind: solo existen los tokens.
const reset = ["color", "text", "radius", "shadow"].map((n) => `--${n}-*: initial;`);
const css = `/* Generado por scripts/tokens.mjs. No editar a mano. */
@theme {
  ${[...reset, ...v].join("\n  ")}
}

:root {
  --duration-fast: ${t.motion.fast};
  --duration-base: ${t.motion.base};
}
`;

writeFileSync(new URL("../src/app/tokens.css", import.meta.url), css);
writeFileSync(new URL("tokens.css", design), css);
console.log(`tokens.css: ${v.length} variables`);
