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
