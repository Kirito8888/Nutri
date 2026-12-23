# Paridad de Racio con Nutrium

> Informe **anterior** a la ampliación del 2026-12-23. El estado actual está en `features.csv` y `build-log.md`.

Fecha: 2026-12-23 · Racio 1.0.0 · Fuentes: `recon.md`, `features.csv`, `build-log.md` y lectura del código.
Las funciones de Nutrium salen de documentación pública: su aplicación nunca se ha usado por dentro.

## Resultado

| medida | valor |
| --- | --- |
| Paridad de funciones | **56,2 / 100** |
| Imprescindibles completas | **36 de 65** (25 a medias, 4 sin hacer) |
| Recomendables completas | 4 de 40 (12 a medias, 24 sin hacer) |
| Opcionales completas | 1 de 22 (1 a medias, 20 sin hacer); otras 4 excluidas |
| Paridad sin suscripción ni web comercial (Racio para uso propio) | 57,8 / 100 |
| Paridad si el paciente no puede entrar desde su móvil (situación actual) | **37,7 / 100**, 22 de 65 imprescindibles |

**Veredicto: no equivalente a Nutrium.** El recorrido existe entero, pero faltan los datos de alimentos y los
micronutrientes, el cálculo es básico y los pacientes no pueden conectarse.

Se han corregido 9 filas de `features.csv`. Una estaba hecha y figuraba como pendiente (elegir preguntas del
formulario). El registro de actividad pasa a «a medias». Bajan de «sí» a «a medias»: recuperación de contraseña, avisos
por correo, alimento propio, analítica e importar plan. En otras solo cambia la nota.

No hay puntuación de disposición: las capturas de Nutrium son páginas de su ayuda con la pantalla incrustada en
pequeño, y el número no significaría nada. La comparación de estructura está hecha a ojo.

## Lista priorizada

Tamaño: S pequeño · M medio · L grande. «Preparado» = la base de datos ya tiene los campos, sin usar.

### Prioridad 1: sin esto no sustituye a Nutrium

| # | qué | Nutrium | Racio hoy | tamaño |
| --- | --- | --- | --- | --- |
| 1 | **Acceso del paciente** | app móvil y enlaces web | solo en el equipo del profesional; la app de escritorio rechaza cualquier otro navegador. Afecta a 23 funciones: app, diario, chat, formulario previo, reserva | L |
| 2 | **Correo real** | invitaciones, avisos, recordatorios | todo se queda en una bandeja local; no sale ningún correo | M |
| 3 | **Bases oficiales de alimentos** | más de 20 bases, 35 000 alimentos | 18 alimentos de ejemplo con cifras aproximadas. Preparado: fuente, versión y licencia | L |
| 4 | **Micronutrientes** | vitaminas y minerales por alimento, comida y día | solo energía, proteína, hidratos, grasas y fibra | L |
| 5 | **Ecuaciones de gasto basal** | 10 | 2 (Mifflin y Harris-Benedict revisada), sin cotejar con los artículos originales. Faltan OMS, Harris-Benedict original, Katch-McArdle, Cunningham, Henry, Black y las 2 de Ten Haaf | M |
| 6 | **Peso objetivo y recomendado** | manual, Robinson, Lohman | nada; el cálculo usa siempre el peso actual. Preparado | S |
| 7 | **Actividad y gasto total** | PAL o ejercicios por MET; EER o TMB × PAL | un factor escrito a mano; solo TMB × PAL | M |
| 8 | **Reparto de macros** | %, g y g/kg, fibra, deslizadores | % a mano y gramos; sin g/kg ni objetivo de fibra | S |
| 9 | **PDF del plan con tu marca** | logo, colores y secciones | tu nombre, 3 secciones y diálogo de impresión; sin logo, colegiado, teléfono ni dirección, aunque estos tres ya se guardan. Logo y color, preparados | M |

### Prioridad 2: se nota en cada consulta

| # | qué | Nutrium | Racio hoy | tamaño |
| --- | --- | --- | --- | --- |
| 10 | Referencias de micronutrientes | IOM, SACN, ANSES, SINU, NHMRC; barras con la referencia marcada | nada. Preparado; depende de 4 | M |
| 11 | Varias planificaciones | hasta 7, unidas a días (entreno, descanso) | una para toda la semana. Preparado | M |
| 12 | Composición corporal | % de grasa por pliegues (Peterson, Durnin-Womersley, Jackson-Pollock…), masa ósea y residual | se anotan 4 pliegues, sin calcular nada; faltan pliegues para varias ecuaciones | M |
| 13 | Catálogo de medidas | unas 38 antropométricas, 63 de sangre y 31 de composición; eliges cuáles | 21 fijas, 5 de sangre más la tensión, sin rangos de referencia | M |
| 14 | Equivalentes | desviación de los demás nutrientes, recalcular en bloque, grupos de alimentos, PDF | iguala por energía o un macro y recalcula al cambiar la cantidad. No muestra la desviación; las listas usan siempre 100 g | M |
| 15 | Buscador del plan | filtro por base y orden por nutriente | 20 primeros por orden alfabético, sin filtros. Con una base grande habrá que rehacer la búsqueda, que hoy carga todo | S |
| 16 | Alimentos y recetas propios | editables; receta con foto y PDF | alimento no editable; receta sin foto ni PDF | S |
| 17 | Informes PDF de ficha y mediciones | sí | no | M |
| 18 | Seguimiento de todos los pacientes | pantalla con filtros | solo uno a uno y 8 últimas comidas en Inicio | M |
| 19 | Etiquetas, filtros e importación de pacientes | sí | buscar por nombre. Etiquetas preparadas | M |
| 20 | Pautas con datos | actividad por MET, agua en ml, evitar desde el catálogo | texto libre. Preparado | S |
| 21 | Agua y actividad del paciente | registro rápido | no | M |
| 22 | Lista de la compra | automática hasta 5 semanas | no | M |
| 23 | Secciones de comida | entrante, plato, postre… configurables | no. Preparado | S |
| 24 | Plantillas de plan incluidas | sí | solo las que crees tú | M |

### Prioridad 3: amplía el producto

| # | qué | tamaño |
| --- | --- | --- |
| 25 | Embarazo: trimestre, energía y ganancia de peso | M |
| 26 | Menores: curvas de la OMS y necesidades (hoy no se calcula nada a menores de 18) | L |
| 27 | Google Calendar, varios centros, editar servicios, rejilla horaria en la agenda | L |
| 28 | Mensajes: archivar, asunto, grupos, tiempo real; notificaciones al paciente | M |
| 29 | Cobros con Stripe: solicitud, prepago con devolución, historial | L |
| 30 | Acceso de secretaría sin datos clínicos | M |
| 31 | Pantalla del registro de actividad (hoy guarda 5 acciones y no se ve) | S |
| 32 | Importar una comida suelta, elegir días al importar, arrastrar para ordenar | M |
| 33 | InBody por CSV, estadísticas, unidades, valorar la consulta, SMS, Google/Microsoft | M |
| 34 | Videollamada propia, notas con IA, app del profesional, web y blog, idiomas | L |
| 35 | Suscripción, límite de pacientes activos y web comercial: solo si vas a vender Racio | L |

No se puede replicar: biblioteca de recetas, infografías y cursos, red de empresas y básculas conectadas.

## Pantalla por pantalla

«Hecha» = hace el mismo trabajo. «Básica» = funciona, con menos.

| ID | pantalla | estado | diferencia principal |
| --- | --- | --- | --- |
| S01-S08 | web comercial, legal, ayuda, blog | no | sin páginas públicas ni textos legales |
| S09-S11 | alta, entrar, recuperar | básica | el enlace de recuperación solo llega a la bandeja local |
| S12 | Inicio | básica | sin filtro por centro ni últimas conversaciones completas |
| S13 | Calendario | básica | lista por día y semana, no rejilla horaria |
| S14 | Nueva cita | hecha | página en dos pasos; sin centro, cobro ni Google |
| S15 | Horario | básica | un solo centro |
| S16 | Pacientes | básica | sin etiquetas, filtros, estadísticas ni importación |
| S17 | Registrar paciente | hecha | |
| S18 | Información | básica | sin embarazo ni PDF; todo en una columna larga, Nutrium usa dos |
| S19 | Mediciones | básica | una tarjeta por medida; Nutrium: lista a la izquierda y detalle a la derecha |
| S20 | Planificación | básica | la más alejada: ver 5 a 8, 10 y 11 |
| S21 | Plan | básica | misma estructura con análisis al lado; sin micros, gráficos por comida ni secciones |
| S22 | Buscador | básica | ver 15 |
| S23 | Importar | básica | sin elegir días ni fecha; la publicación sí se programa |
| S24 | Seguimiento | hecha | calendario y detalle del día; sin agua ni actividad |
| S25 | Pautas | básica | solo texto |
| S26 | Entrega | básica | correo local, sin PDF adjunto ni contraseña temporal |
| S27 | Notas con IA | no | |
| S28 | Mensajes | básica | hay que recargar; sin archivar ni grupos |
| S29 | Seguimiento global | no | |
| S30 | Alimentos | básica | 18 de ejemplo, 5 nutrientes |
| S31 | Recetas | básica | sin foto ni PDF |
| S32 | Equivalentes | básica | sin grupos ni PDF |
| S33 | Plantillas | básica | sin plantillas incluidas |
| S34, S35, S38, S40, S41 | pagos, web y blog, integraciones, suscripción, videollamada | no | la videollamada admite un enlace pegado |
| S36 | Preferencias | básica | solo preguntas del formulario |
| S37 | Perfil | básica | sin logo, color, centros ni secretaría |
| S39 | Exportar | hecha | descarga directa; sin diario, planes ni archivos |
| S42 | Actividades | no | se guardan 5 acciones, sin pantalla |
| S43 | Reserva pública | hecha, sin acceso externo | ver 1 |
| S44, S46 | web del profesional, pago | no | |
| S45 | Formulario previo | hecha, sin acceso externo | ver 1 |
| S47 | Hoy | básica, sin acceso externo | sin agua ni actividad |
| S48-S50, S52, S53 | diario, comida, plan, objetivos, progreso | hechas, sin acceso externo | en progreso no se elige semana, mes o año |
| S51 | Recetas | básica, sin acceso externo | solo las del plan |
| S54, S55, S57 | agua y actividad, compra, valoración | no | |
| S56, S58 | mensajes, ajustes | básicas, sin acceso externo | sin avisos, unidades ni foto |
| S59 | app del profesional | no | |

## Comportamiento distinto

| flujo | Nutrium | Racio | decisión |
| --- | --- | --- | --- |
| Peso mal apuntado por el paciente | no puede borrarlo | lo corrige o lo borra | mantener: mejor |
| Alimento sin dato de un nutriente | sin documentar | el total aparece «sin dato», no como cero | mantener; con micros hará falta mostrar también el parcial |
| Plan publicado | sin documentar | queda congelado; el diario se compara con el vigente ese día | mantener |
| Compromisos personales | los de Google no bloquean huecos | los creados en Racio sí los bloquean | mantener: mejor |
| Menores de edad | curvas y cálculo propio | no calcula y lo avisa | mantener hasta tener tablas |

## Fallos menores vistos al revisar el código (sin corregir)

- Seguimiento del profesional acepta fechas imposibles en la dirección (`?dia=2026-02-31`), como BUG-005.
- Entrega muestra la fecha de publicación en hora de Madrid aunque el perfil tenga otra zona.

## Cinco siguientes

1. Base de alimentos con licencia confirmada, con micronutrientes desde el principio (3, 4 y 15).
2. Planificación completa: ecuaciones cotejadas, peso objetivo, MET, EER, g/kg y fibra (5 a 8).
3. Referencias y análisis de micronutrientes en el plan (10).
4. PDF con logo y datos de contacto, más informes de ficha y mediciones (9 y 17).
5. Decidir cómo entran los pacientes (1 y 2): publicar Racio en un servidor exige HTTPS, copias, alojamiento en la UE
   y revisión legal de datos de salud. Mientras no se decida, Racio es una herramienta de consulta para un solo equipo.
