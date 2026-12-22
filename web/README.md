# Nutri (versión local)

Requiere Node 24. Desde esta carpeta:

```powershell
npm install
npm run preparar   # crea la base, aplica migraciones y carga datos de ejemplo
npm run dev        # http://localhost:3000
```

- Cuenta de ejemplo: `demo@nutri.test`. La contraseña es la de `SEED_PASSWORD` en `web/.env`; si no existe, `npm run preparar` genera una y la muestra una sola vez.
- El correo no se envía: se ve en `/dev/correo`.
- `npm test` usa una base aparte (`data/test.db`). `npm run typecheck` y `npm run build` comprueban el resto.
- Usa solo pacientes ficticios. Los valores de los alimentos son de ejemplo, no sirven para consulta.
