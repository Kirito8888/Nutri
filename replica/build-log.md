# Registro de construcción

## 2026-12-22 · Hito 1 (corte vertical)

Recorrido probado en el navegador: entrar → crear paciente → peso y altura → calcular → añadir un alimento → publicar → invitar → el paciente crea su acceso y marca el desayuno → el nutricionista lo ve en verde.

| pantalla | estado | qué falta |
| --- | --- | --- |
| S09 registro | parcial | cubierto por pruebas; el formulario no se ha probado en el navegador |
| S10 entrar | parcial | recuperar contraseña |
| S16 lista, S17 alta | parcial | filtros, etiquetas, paginación |
| S18 información | parcial | historia clínica, archivos, formulario previo |
| S19 mediciones | parcial | solo peso y altura; sin gráfica ni objetivos |
| S20 planificación | parcial | 2 ecuaciones; sin peso objetivo ni deslizadores |
| S21 plan | parcial | un solo día; sin recetas, alternativas, medidas caseras, cambiar comidas |
| S24 seguimiento | parcial | totales frente a objetivo, fotos |
| S26 entrega | parcial | notas de consulta, permisos, PDF |
| S47 app, hoy | parcial | agua, actividad, próxima cita, barra inferior |
| S48-S50 diario y plan | sin hacer | la comida se marca desde «Hoy» |

## Pendiente antes de darlo por bueno
- Cotejar las ecuaciones con los artículos originales (hoy: fuente secundaria, Wikipedia).
- Sustituir los 18 alimentos de ejemplo (cifras aproximadas) por una tabla con licencia confirmada.
- Estados de carga (esqueletos) y páginas propias de error y «no encontrado».
- Sin límite de intentos al entrar.
- En móvil, la app profesional muestra dos filas de cabecera.
- Sin probar con lector de pantalla. Sin pruebas de extremo a extremo automáticas.
- Capturas en `clone-screens/`: S19, S21, S24, S47.

## Lo que costó más de lo previsto
- La búsqueda de alimentos necesitó una ruta propia (`/api/alimentos`) para escribir y elegir sin recargar.

## 2026-12-22 · Hito 2 (consulta)

| pantalla | estado | qué falta |
| --- | --- | --- |
| S12 inicio | parcial | próxima cita y conversaciones llegan con los hitos 4 y 5 |
| S18 información | hecha | informe PDF y embarazo (recomendables); editar datos personales |
| S19 mediciones | hecha | informe PDF, composición por pliegues, elegir qué medidas se usan |
| S45 formulario previo | hecha | elegir las preguntas (llega con ajustes, hito 6) |

Probado en el navegador: notas y cierre de consulta, historia, subida y descarga de un PDF ficticio, formulario respondido desde su enlace, medidas en dos fechas con objetivo y gráfica, inicio y ancho de móvil.

- Los archivos se guardan sin cifrar en `web/storage/`. Se descargan siempre como adjunto.
- El formulario no tiene límite de intentos; el enlace es aleatorio y de un solo uso.
- Los límites de cada medida solo frenan errores al teclear: no son rangos clínicos.
- Corregido: el aviso de guardado se perdía al recargar el formulario (historia y planificación).

## 2026-12-22 · Hito 3 (planes)

| pantalla | estado | qué falta |
| --- | --- | --- |
| S21 editor del plan | parcial | micronutrientes, arrastrar para ordenar |
| S22 buscador | parcial | filtro por base de datos; ordenar solo está en Alimentos |
| S23 importar y programar | hecha | importar una comida suelta |
| S25 pautas | parcial | actividad por MET, agua y objetivos marcables |
| S30 alimentos | parcial | tabla oficial de composición; editar un alimento propio |
| S31 recetas | parcial | foto y PDF de receta |
| S32 equivalentes | parcial | grupos y PDF |
| S33 plantillas | parcial | plantillas de sistema |
| S50 S51 plan y recetas del paciente | hechas | buscador de recetas |
| PDF del plan | parcial | logo (hito 6); el PDF lo genera el diálogo de impresión del navegador |

Comprobado: tipos, 22 pruebas y compilación (`next build`).
En el navegador: receta, alternativa por hidratos, semana separada, plantilla, lista, pauta, alimento propio
con medida, importar reemplazando, publicar ahora y programar y cancelar, vista del paciente en móvil.

No comprobado: el PDF final tras el diálogo de impresión, recorrido solo con teclado, lector de pantalla,
reordenar líneas y editar comidas en el navegador. En móvil, el editor de plantillas no se miró.
Los planes publicados antes del hito 3 se convierten al leerlos.

Lo que costó más de lo previsto: la instantánea publicada cambió de forma (grupos de días, alternativas y
recetas), así que hubo que tocar la vista del paciente, el diario y el resumen mensual.

## 2026-12-22 · Hito 4 (agenda)

| pantalla | estado | qué falta |
| --- | --- | --- |
| S13 calendario | hecha | rejilla por horas y estadísticas |
| S14 nueva cita | hecha | es una página en dos pasos, no un diálogo; desde ella no se registra al paciente |
| S15 horario | parcial | un solo centro; editar una franja es quitarla y añadirla |
| Servicios (parte de S37) | parcial | editar un servicio; van en «Horario y reservas» hasta que exista Ajustes |
| S43 reserva pública | hecha | pago y alta de cuenta |
| S47 próxima cita | parcial | agua, actividad |

Decisiones: los solapes los impide la clave única de `AppointmentSlot` (tramos de 5 min). Los huecos se pintan
en el servidor, así que no hizo falta `GET /api/huecos`. Con un correo ya conocido, la solicitud va a esa ficha
sin cambiar sus datos; con uno nuevo se crea la ficha, que se queda aunque se rechace o caduque.

Avisos: `npm run tareas` (recordatorios, caducidad, limpieza); no está programada en Windows.
El límite de solicitudes está en memoria y es por enlace y correo, no por dirección IP: insuficiente para
publicar la reserva en internet.

Comprobado: tipos, 31 pruebas y `next build`. En el navegador: franja, servicio y activación de la reserva,
solicitud pública en móvil, aceptar, cita nueva con aviso de solape, mes en escritorio y móvil, confirmación
del paciente, bandeja de correo y las tareas dos veces (no repiten avisos).

No comprobado en el navegador: rechazar, cancelar, reprogramar, eventos, anulación por el paciente y «Empezar
consulta» (las pruebas cubren sus datos, no los botones); uso solo con teclado y lector de pantalla.

## 2026-12-22 · Hito 5 (app del paciente)

| pantalla | estado | qué falta |
| --- | --- | --- |
| S47 inicio | parcial | agua y actividad |
| S48 diario | hecha | — |
| S49 comida | parcial | no hay equivalentes, solo las alternativas del plan; tampoco comentario del nutricionista |
| S52 objetivos y pautas | hecha | — |
| S53 progreso | hecha | dos valores del mismo día salen como un tramo vertical en la gráfica |
| S56 y S28 mensajes | parcial | tiempo real, archivar, asunto y categoría (piden migración), grupos |
| S58 ajustes | parcial | solo cambiar contraseña; avisos, unidades y foto de perfil |
| S24 seguimiento | hecha | — |

Decisiones: el color del día compara lo apuntado con la publicación vigente ese día; las comidas fuera del plan
no cuentan. Se puede apuntar hoy y 7 días atrás. Las fotos y adjuntos viajan en acciones de servidor (límite
11 MB, 10 MB por archivo) y se sirven siempre como descarga, con comprobación de dueño. El paciente solo abre
sus fotos del diario y los adjuntos de su conversación, nunca analíticas ni informes. El aviso de mensaje nuevo
va a la bandeja local, como mucho uno por hora y sin el texto.

Aplazado: agua y actividad (S54, ya fuera según architecture.md). Activar o quitar permisos por paciente es del
hito 6; el servidor ya los respeta.

Comprobado: tipos, 42 pruebas y `next build`. En el navegador, como paciente a 375 px: comida con otra cantidad,
foto y comentario; comida fuera del plan con un alimento buscado y su borrado; peso; mensaje; adjunto recibido y
«Leído»; objetivos; ajustes. Como profesional a 1440 px: aviso de sin leer, respuesta con PDF, seguimiento con
foto y «me gusta». Sin sesión, `/api/archivos` y `/api/alimentos` responden 401.

No comprobado en el navegador: cambiar la contraseña (hay prueba), marcar un objetivo (hay prueba), apuntar solo
foto, días anteriores, elegir una alternativa (hay prueba), archivo de más de 10 MB, los avisos de permiso
desactivado, el ancho completo de 1440 px en la app del paciente, teclado y lector de pantalla.

## 2026-12-22 · Hito 6 (cierre)

| pantalla | estado | qué falta |
| --- | --- | --- |
| S11 recuperar contraseña | hecha | — |
| S26 permisos y envío del plan | parcial | contraseña temporal, PDF adjunto |
| S36 configuración | parcial | mediciones visibles, plan e impresión |
| S37 perfil | parcial | logo, color, varios centros, secretaría |
| S39 exportar | parcial | descarga en vez de correo; sin diario, planes ni archivos; sin preferencias de avisos |
| S18 datos, archivar y borrar | hecha | — |

Decisiones: archivar quita sesiones y enlaces y anula las citas pendientes. Borrar pide escribir el nombre y
elimina ficha, archivos del disco, cuenta y avisos ligados a ese paciente. Queda en `AuditLog` el identificador y
la acción, sin datos personales. La recuperación responde igual exista o no la cuenta, con 3 peticiones por correo
y hora (en memoria). El CSV neutraliza fórmulas. Los enlaces usan `APP_URL` o localhost, nunca un `Host` ajeno.

No entra: borrar la cuenta del profesional (se haría borrando la base local).

Límites del borrado: los avisos al profesional sobre citas pueden conservar el nombre del paciente en la bandeja
local, y las copias de la base hechas antes no se tocan.

Comprobado: tipos, 50 pruebas y `next build`. En el navegador, a 375 px: recuperar la contraseña hasta entrar y
reutilizar el enlace (rechazado); guardar perfil y preguntas; las dos descargas; quitar un permiso; envío del plan
sin acceso (avisa); archivar, recuperar, borrar con nombre mal y bien. Ajustes a 1440 px.

No comprobado en el navegador: editar los datos de una ficha, envío del plan con acceso, cambiar la contraseña del
profesional, abrir el CSV en Excel, teclado y lector de pantalla.

## 2026-12-22 · Auditoría

Recorrido en `test-plan.md`; 7 fallos corregidos, en `bugs.md`.

## 2026-12-23 · Marca

La app pasa a llamarse Racio (`brand.md`). Barrido de la app original: limpio.

## 2026-12-23 · Escritorio

Instalador de Windows con `npm run dist` (Electron + NSIS). Probada la app empaquetada; el instalador no se ha ejecutado.

## 2026-12-23 · Paridad

Migración `paridad` (conserva los datos; comprobado en la base local y con `tests/migrate.test.ts`).
Hecho: cálculo energético completo, 34 nutrientes e importador de bases, editor del plan, mediciones y composición,
informes con logo, gestión de pacientes, seguimiento global, secretaría, cobros anotados, hábitos del paciente,
centros, .ics, mensajes en grupo y correo SMTP opcional. 84 pruebas.

Fórmulas y referencias leídas en fuentes secundarias (FAO, Wikipedia, unm.edu, topendsports, legislation.gov.uk).
No se incluye lo que no se pudo verificar: Henry, Black, Ten Haaf, Robinson, Lohman, Jackson-Pollock 7 y las
ingestas por sexo y edad del IOM. Conviene que un profesional las coteje antes de usarlas con pacientes.

Sin hacer: acceso del paciente desde fuera (requiere servidor), cobros con Stripe, SMS, acceso con Google,
videollamada, notas con IA, app del profesional, web del profesional y comercial, suscripción, idiomas, curvas
infantiles, necesidades en embarazo, Apple Health, notificaciones y unidades.

No comprobado en el navegador: importar pacientes y mediciones desde archivo, logo y fotos, correo real con un
proveedor, arrastrar en el editor y el PDF tras el diálogo de impresión.

## 2026-12-23 · Datos clínicos (1.2.0)

734 alimentos incluidos (`web/prisma/data/LICENCIAS.md`), percentiles OMS 0-19, suplemento de embarazo y lactancia,
Henry, Black y Robinson, unidades imperiales y portada pública. Migración `clinica` sin pérdida de datos.

Fuentes: Henry en el artículo original (Public Health Nutrition 2005); Black, Robinson y suplementos del IOM
confirmados en resultados de búsqueda, no en los originales (la lactancia, en un solo resumen): cotejar antes de
usar con pacientes. Tablas de la OMS descargadas de who.int; su uso comercial requiere permiso de la OMS.

Pendiente: yodo y base española de composición, ganancia de peso en el embarazo, percentiles en menores para
perímetro cefálico, precios y textos legales de la portada.
