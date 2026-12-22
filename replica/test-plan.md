# Plan de pruebas: Nutri

Versión: 64134fc más las correcciones de esta auditoría · Fecha: 2026-12-22 · Entorno: local (`npm run dev`), datos
ficticios, navegador integrado a 375 px y 1440 px.

Los flujos F15 (lista de la compra), F16 (cobros) y F17 (videollamada) no están construidos.

No se han escrito especificaciones de Playwright: habría que descargar su navegador. Los casos se han recorrido a
mano en el navegador integrado y las reglas de datos están en `web/tests/` (Vitest).

| caso | flujo | qué se probó | resultado |
| --- | --- | --- | --- |
| F01-H1 | alta de paciente | crear ficha con acentos, emoji y nombre muy largo | bien |
| F01-N1 | | fecha de nacimiento futura; no se pierde lo escrito | bien |
| F01-E1 | datos de la ficha | editar, correo no válido, guardar | bien |
| F01-E2 | | archivar, recuperar, borrar con nombre mal y bien | bien |
| F02-H1 | formulario previo | crear enlace, responder, verlo en la ficha | bien |
| F02-N1 | | reutilizar el enlace | rechazado |
| F03-H1 | cita | crear, reprogramar, cancelar; evento personal y su borrado | BUG-002 |
| F03-E1 | | mover a un hueco ocupado | rechazado |
| F04-H1 | reserva pública | pedir dos citas, aceptar una y rechazar otra | bien |
| F04-E1 | | falta el sexo; hora recién ocupada | aviso claro |
| F05-H1 | consulta | empezar desde la cita | bien |
| F06-H1 | mediciones | registrar, coma decimal, valor imposible | bien |
| F07-H1 | necesidades | pantalla sin peso ni altura | avisa; el cálculo no se repitió en el navegador |
| F08-H1 | plan | buscar alimento y receta, añadir, publicar | bien |
| F08-N1 | | publicar vacío; 150 raciones | rechazado |
| F09-H1 | catálogo | crear alimento, receta, plantilla y lista | bien |
| F11-H1 | entrega | invitar, aceptar, enviar el plan por correo | bien |
| F11-N1 | | enviar sin acceso; reutilizar invitación; contraseña corta | rechazado |
| F11-E1 | permisos | quitar los cinco y recorrer el portal; restaurarlos | bien; BUG-002 |
| F12-H1 | diario | según plan, deshacer, comentario, foto, solo foto | bien |
| F12-H2 | | comida fuera del plan, añadir alimento, borrarla | bien |
| F12-N1 | | gramos no válidos, PDF como foto, más de 10 MB | rechazado; BUG-004 |
| F12-E1 | | fechas pasadas, futuras e imposibles | BUG-005 |
| F13-H1 | seguimiento | diario del paciente, aviso de no leídos | bien |
| F14-H1 | peso | apuntar, fuera de rango, borrar el propio | bien |
| F18-H1 | mensajes | texto con etiquetas HTML y adjunto con nombre largo | bien |
| F18-E1 | | mensaje vacío; doble pulsación | bien |
| X-1 | contraseñas | cambiar la del paciente y la del profesional, entrar con la nueva | bien |
| X-2 | | probar contraseñas sin fin | BUG-001 |
| X-3 | acceso cruzado | paciente en pantallas del profesional y en la exportación | bloqueado |
| X-4 | direcciones | identificadores inexistentes y parámetros basura, sin errores 500 | BUG-003 |
| X-5 | barrido | 45 direcciones: desbordes, campos sin etiqueta, botones sin nombre, ids repetidos | BUG-007 |
| X-6 | paciente archivado | intentar entrar | BUG-006 |
| X-7 | teclado | entrar como paciente solo con teclado, foco visible | bien |

Sin probar: lector de pantalla, sin conexión, red lenta, dos pestañas a la vez, cambios de hora, el PDF desde el
diálogo de impresión, abrir el CSV en Excel y el uso completo de cada pantalla solo con teclado.
