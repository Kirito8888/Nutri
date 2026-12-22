# Fallos

Todos reproducidos en local el 2026-12-22 y corregidos en el mismo commit que añade este archivo.
No queda abierto ningún S1 ni S2 conocido.

### BUG-001: se podían probar contraseñas sin límite
- Gravedad: S2 · Caso: X-2 · Pantalla: S10
- Pasos: entrar con un correo válido y contraseñas erróneas, una tras otra.
- Esperado: freno tras varios intentos (lo pide architecture.md). Ocurría: ninguno.
- Estado: corregido; 10 intentos cada 15 minutos por correo, en memoria. Prueba en `closing.test.ts`.
  Contrapartida: alguien puede bloquear un cuarto de hora la cuenta de otro; recuperar la contraseña la libera.

### BUG-002: «guardado» que no se llegaba a ver
- Gravedad: S3 · Caso: F03-H1, F11-E1 · Pantallas: S26, S36, S15, detalle de cita
- Pasos: cambiar un permiso, una pregunta del formulario, los ajustes de reserva o la hora de una cita y guardar.
- Esperado: confirmación. Ocurría: el formulario se reiniciaba y se la llevaba.
- Estado: corregido; comprobado en el navegador en las cuatro pantallas.

### BUG-003: página de error en inglés y sin salida
- Gravedad: S3 · Caso: X-4
- Pasos: abrir `/no-existe` o `/pacientes/nope`.
- Esperado: aviso en español con enlace de vuelta. Ocurría: «This page could not be found».
- Estado: corregido (`not-found.tsx`; también `error.tsx`, que no se ha forzado en el navegador).

### BUG-004: los botones rápidos del diario fallaban por los gramos
- Gravedad: S4 · Caso: F12-N1 · Pantalla: S49
- Pasos: escribir 9000 en la cantidad y pulsar «Según el plan».
- Esperado: apuntar según el plan. Ocurría: error sobre los gramos.
- Estado: corregido; comprobado en el navegador.

### BUG-005: una fecha imposible mostraba otra
- Gravedad: S4 · Caso: F12-E1 · Pantalla: S48
- Pasos: abrir `/mi/diario?dia=2026-02-31`.
- Esperado: ir a hoy. Ocurría: mostraba el 3 de marzo.
- Estado: corregido. Prueba en `closing.test.ts`.

### BUG-006: un paciente archivado volvía a la pantalla de entrada sin explicación
- Gravedad: S4 · Caso: X-6
- Esperado: decirle que su acceso está desactivado. Ocurría: nada.
- Estado: corregido. Prueba en `closing.test.ts`.

### BUG-007: las pantallas de acceso no tenían título principal
- Gravedad: S4 · Caso: X-5 · Pantallas: S09, S10, S11 e invitación
- Esperado: un `h1` para lectores de pantalla. Ocurría: ninguno.
- Estado: corregido.

## Por revisar (no reproducido como fallo)
- El aviso «Las raciones deben estar entre 0 y 20» de un plan no admite el 0 que su texto sugiere.
- La lista de zonas horarias no incluye «UTC».
- En la gráfica de peso, dos valores del mismo día salen como un tramo vertical.
