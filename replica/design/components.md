# Componentes

Sistema de diseño de la primera versión. Muestra viva en `/design` (`web/src/app/design/page.tsx`).
Código en `web/src/components/ui/`.

## Fundamentos

| qué | decisión |
| --- | --- |
| Tema | solo claro |
| Color | roles en `tokens.json`; acento índigo **provisional**, lo cambia `/replica-brand` |
| Tipografía | Inter variable, instalada en local (licencia OFL) |
| Iconos | Lucide (licencia ISC), siempre con texto visible o nombre accesible |
| Espacio | base 4: 4, 8, 12, 16, 24, 32, 48, 64 |
| Radio | 6, 8, 12 y píldora |
| Sombra | `card` y `pop` |
| Movimiento | 120 y 200 ms; se anula con «reducir movimiento» |
| Disposición | barra 64 px, panel lateral 320 px, contenido máximo 1200 px, app del paciente máximo 480 px |
| Cortes | los de Tailwind: `sm` 640, `md` 768, `lg` 1024 |

Las medidas del original se estimaron a ojo sobre capturas reducidas: son orientativas, no exactas.

Paletas y escalas de fábrica de Tailwind están desactivadas. Solo existen `bg-surface`, `text-text-muted`, etc.

### Cambiar un token
1. Editar `replica/design/tokens.json`.
2. En `web/`, `npm run tokens`.
3. `python <ruta>/contrast.py replica/design/tokens.json` debe dar 0 fallos (hoy: 24 pares, 0).

### Color en gráficos
Proteína, hidratos, grasas y fibra usan cuatro tonos validados para daltonismo. Tres no llegan a 3:1 sobre blanco, así que **cada barra lleva nombre y cifra en texto**. Ningún estado se distingue solo por color.

## Construidos

| componente | archivo | variantes y estados | teclado y lector de pantalla | pantallas |
| --- | --- | --- | --- | --- |
| Button | button.tsx | primario, secundario, fantasma, peligro · sm, md, lg · hover, foco, deshabilitado, cargando | `button` nativo; cargando marca `aria-busy` y conserva el texto | todas |
| IconButton | button.tsx | normal, hover, deshabilitado | nombre obligatorio (`label`) | todas |
| Input, Select, Textarea | field.tsx | ayuda, error, unidad, deshabilitado | etiqueta enlazada; error con `role=alert` y `aria-describedby` | S09-S26 |
| Checkbox | field.tsx | marcado, sin marcar | nativo, fila de 40 px | S26, S36 |
| Card | surface.tsx | con título y acción | `section` con `h2` | todas |
| CollapsibleCard | surface.tsx | abierta, cerrada | `details`/`summary` nativos | S18, S21 |
| Alert | surface.tsx | info, éxito, aviso, error | `status`; el error es `alert` | todas |
| Badge | surface.tsx | neutro y 4 tonos | texto plano | S13, S47 |
| EmptyState | surface.tsx | icono, texto, acción | | S13, S18 |
| Skeleton | surface.tsx | carga | oculto; el contenedor lleva `aria-busy` | todas |
| Rail | nav.tsx | activo, contador; fila superior en móvil | `aria-current`, nombre por enlace | S12-S33 |
| Tabs | nav.tsx | activa; pasa a varias líneas en móvil | enlaces con `aria-current` | S18-S26 |
| TabBar | nav.tsx | activa, contador | igual que Tabs | S47-S58 |
| Dialog | overlay.tsx | con pie | `dialog` modal: atrapa el foco, Esc cierra, devuelve el foco | S14, S19, S23 |
| Menu | menu.tsx | acción normal y de peligro | flechas, Esc, Tab; devuelve el foco | S21 |
| NutrientMeter | nutrition.tsx | bajo objetivo, exceso (>10 %), sin dato | `role=meter` con el texto completo | S21, S24, S48 |
| DayCell, DayLegend | nutrition.tsx | cumplido, con cambios, no cumplido, sin datos | etiqueta «11 de enero: Cumplido» | S24, S48 |

## Por construir con su pantalla

Dependen de datos reales, así que se hacen en `/replica-build` con estos tokens.

| componente | especificación | hito |
| --- | --- | --- |
| Buscador de alimentos | patrón combobox: flechas, Intro, Esc; estados vacío, cargando y sin resultados | 1 y 3 |
| Cabecera de paciente | nombre, edad, etiquetas y acciones; se apila en móvil | 1 |
| Línea de alimento | cantidad, nombre, alternativas con «o», menú; reordenar también con botones, no solo arrastrando | 1 y 3 |
| Tarjeta de comida | omitida, según plan, editada, registrada; botón principal «Según plan» | 1 y 5 |
| Deslizador de macros | `input type=range` más campo numérico; aviso si no suma 100 % | 3 |
| Calendario de agenda | día, semana, mes; en móvil solo día | 4 |
| Gráfica de evolución | línea de 2 px, objetivo discontinuo, detalle al señalar y tabla equivalente | 2 y 5 |
| Fila de medición | valor, variación y autor | 2 |
| Conversación | propia, ajena, automática, sin leer | 5 |
| Subida de archivo | arrastrar o elegir, progreso, error de tipo o tamaño | 2 |

## Pendiente
- No se ha probado con un lector de pantalla real.
- No hay modo oscuro ni hoja de impresión; la impresión llega con el PDF del plan.
