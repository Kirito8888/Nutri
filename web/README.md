# Racio (versión local)

Requiere Node 24. Desde esta carpeta:

```powershell
npm install
npm run preparar   # crea la base, aplica migraciones y carga datos de ejemplo
npm run dev        # http://localhost:3000
```

- Cuenta de ejemplo: `demo@racio.test`. La contraseña es la de `SEED_PASSWORD` en `web/.env`; si no existe, `npm run preparar` genera una y la muestra una sola vez.
- El correo no se envía: se ve en `/dev/correo`.
- `npm test` usa una base aparte (`data/test.db`). `npm run typecheck` y `npm run build` comprueban el resto.
- Usa solo pacientes ficticios. Los valores de los alimentos son de ejemplo, no sirven para consulta.

## App de escritorio (Windows)

```powershell
npm run dist       # genera release/Racio-Setup-<versión>.exe
```

- El instalador crea accesos en el escritorio y el menú Inicio. No está firmado: Windows puede avisar al abrirlo.
- La base de datos y los archivos subidos viven en `%APPDATA%\Racio` y se conservan al actualizar o desinstalar.
- La app instalada empieza vacía (sin las cuentas de ejemplo): crea la tuya en «Crear una».
- El correo no se envía: las invitaciones y avisos están en el menú Racio → Bandeja de correo.
- Funciona solo en este equipo: los enlaces de invitación y reserva no sirven desde el móvil de un paciente.
- Para actualizar, sube `version` en `package.json`, vuelve a ejecutar `npm run dist` e instala encima.

Para publicar una versión, sube una etiqueta `vX.Y.Z`: GitHub Actions genera el instalador y lo deja en Releases.

```powershell
git tag v1.0.1
git push origin v1.0.1
```

## Bases de alimentos y correo

- En **Alimentos → Bases de composición** se importa un CSV propio o el JSON de USDA FoodData Central. Comprueba la licencia antes.
- El correo saliente es opcional (**Ajustes → Correo saliente**). Sin configurarlo, nada sale del equipo.

## Datos incluidos

Alimentos: ver `prisma/data/LICENCIAS.md`. Curvas de crecimiento: OMS (su uso comercial requiere permiso).
