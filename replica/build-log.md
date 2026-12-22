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
