# Arquitectura: primera versión local (nombre pendiente)

Reconstrucción de las funciones centrales descritas en [recon.md](recon.md), con código, textos y diseño propios.
**Objetivo:** ejecutarla y probarla en Windows sin cuentas ni servicios externos.
**Fecha:** 2026-12-22

## 1. Alcance

| entra | se aplaza |
| --- | --- |
| pacientes, historia clínica, formulario previo, archivos | videollamada propia y notas con IA |
| mediciones, objetivos, cálculo energético | cobros con Stripe y suscripciones |
| plan semanal, recetas, equivalentes, plantillas, PDF | web y blog del profesional, web comercial |
| agenda, reserva online, recordatorios | Google Calendar, Apple Health, Google Fit, básculas |
| app web del paciente: plan, diario, peso, mensajes | varios centros, secretaría, app nativa |
| calendario de cumplimiento | agua y actividad registradas por el paciente |

De las 65 funciones imprescindibles entran **63**, tres de ellas adaptadas: el alta no tiene periodo de prueba, el horario es de un solo centro y el inicio del paciente no muestra agua ni actividad. Quedan fuera la suscripción y la web comercial, que no tienen sentido en un producto local. Los emails van a una **bandeja local**: se leen en pantalla y no llegan a ningún buzón.

> Esta versión es para desarrollo y pruebas **con pacientes ficticios**. Antes de usar datos reales hacen falta alojamiento adecuado, copias cifradas y la revisión legal de la sección 11 del reconocimiento.

## 2. Tecnología

| capa | elección | por qué |
| --- | --- | --- |
| web | Next.js 16 (App Router) y TypeScript | interfaz y servidor en un solo proyecto y un solo comando |
| estilos | Tailwind CSS 4 | lo has pedido; los colores y medidas saldrán de `/replica-design` |
| base de datos | SQLite, en el archivo `web/data/dev.db` | sin instalar ni arrancar nada |
| ORM | Prisma **7.10.1, versión fijada** | ver el aviso de abajo |
| conector | `@prisma/adapter-better-sqlite3` 7.10.1 | Prisma 7 lo necesita para SQLite; probado en este equipo |
| validación | Zod 4 | mismas reglas en formulario y servidor |
| acceso | sesiones propias en la base, contraseñas con `scrypt` de Node | sin proveedor externo |
| email | tabla `EmailOutbox` y pantalla `/dev/correo` | sin cuenta; más adelante se añade un proveedor en un solo archivo |
| PDF | página de impresión y «Guardar como PDF» del navegador | sin dependencias y siempre igual que la pantalla |
| archivos | carpeta `web/storage/`, fuera de `public/` | se sirven solo tras comprobar permisos |
| fechas | `date-fns` y `@date-fns/tz` | cambios de hora correctos |
| pruebas | Vitest para cálculo y datos; Playwright para flujos | todo local |

**No instales `prisma` sin versión.** A día de hoy `npm install prisma` trae la 8.0.0-rc.46, una versión preliminar, mientras que el cliente estable es la 7.10.1. Los tres paquetes de Prisma deben ir en 7.10.1 exacta.

**Requisitos:** Node 24 (tienes 24.13.0). Internet solo hace falta para instalar los paquetes.

## 3. Estructura

```
Nutri/
  replica/                 documentos y capturas de referencia; nunca se publican
  web/                     la aplicación
    prisma/                schema.prisma, migraciones y seed.ts
    data/                  dev.db y copias          (ignorado por Git)
    storage/               archivos subidos         (ignorado por Git)
    src/app/
      (acceso)/            entrar, registro, invitación, recuperar
      (pro)/               web del nutricionista
      (paciente)/mi/       app del paciente
      reservar/[slug]/     reserva pública
      formulario/[token]/  formulario previo
      imprimir/            versiones para PDF
    src/server/            acceso a datos y permisos; lo único que usa Prisma
    src/lib/nutrition/     cálculo puro, sin base de datos
```

Dos reglas que sostienen el resto:
1. **Las pantallas no importan Prisma.** Todo pasa por `src/server/`, que exige saber quién pregunta.
2. **El cálculo es puro.** `src/lib/nutrition/` recibe números y devuelve números. Así se prueba sin base ni navegador, y el editor lo usa en vivo.

## 4. Base de datos

**44 tablas.** Esquema en [schema.prisma](schema.prisma) y SQL generado en [schema.sql](schema.sql).

| área | tablas |
| --- | --- |
| Acceso (3) | User, Session, AccessToken |
| Profesional y agenda (7) | Professional, Service, WorkingHours, CalendarEvent, Appointment, AppointmentSlot, Consultation |
| Pacientes (7) | Patient, Tag, PatientTag, ClinicalRecord, Observation, AssessmentForm, StoredFile |
| Medición y cálculo (4) | MeasurementType, Measurement, Goal, EnergyPlan |
| Alimentos y recetas (10) | Nutrient, NutrientReference, FoodSource, Food, FoodNutrient, FoodMeasure, Recipe, RecipeIngredient, EquivalentList, EquivalentItem |
| Plan (8) | MealPlan, MealPlanDay, Meal, MealItem, MealItemOption, PlanPublication, Recommendation, RecommendationTemplate |
| Diario y mensajes (3) | DiaryMeal, DiaryItem, Message |
| Sistema (2) | EmailOutbox, AuditLog |

### Decisiones importantes

| problema | solución |
| --- | --- |
| Dos citas a la misma hora | Cada cita ocupa filas de 5 minutos en `AppointmentSlot`, con clave única por profesional y tramo. Lo impide la base, no la pantalla. |
| El diario debe compararse con el plan de ese día | Publicar crea una `PlanPublication` inmutable. El diario apunta a ella. |
| Un cambio en un alimento no debe alterar un plan entregado | La publicación guarda sus nutrientes y recetas congelados. |
| Planes programados | Son publicaciones con fecha futura. Vale la última que no sea futura, así que no hace falta ninguna tarea. |
| Nutriente desconocido | Se guarda como nulo y se muestra «sin dato», nunca 0. |
| Alternativas en un plan | Solo suma la opción principal (`sortOrder` 0). |
| Borrar un paciente | Arrastra todos sus datos. Los archivos del disco los borra la aplicación. |
| Borrar un alimento en uso | La base lo impide; se archiva. |

### Permisos
SQLite no tiene reglas de acceso por fila, así que hay **una comprobación por consulta** en `src/server/`:

- `requireProfessional()` devuelve el profesional de la sesión. Toda consulta filtra por su `professionalId`.
- `requirePatientAccess(patientId)` confirma que ese paciente es suyo. Si no lo es, responde 404, sin revelar que existe.
- `requirePatient()` devuelve el paciente de la sesión. **Nunca se acepta un `patientId` enviado por el navegador** en la app del paciente.
- Los permisos por paciente (diario, peso, mensajes, citas, nutrición) se comprueban en el servidor, no solo ocultando botones.

Lo que la base no controla y debe validar Zod en `src/server/`:
- Cada opción del plan tiene un solo origen: alimento, receta o lista.
- El fin es posterior al inicio.
- Los días de un plan no se repiten.
- Los macros suman 100 %.
- Las duraciones son múltiplos de 5.

### Comprobado
[schema.test.ts](schema.test.ts) se ha ejecutado contra una base SQLite real en este equipo: **14 de 14 correctas**. Cubre reservas simultáneas, cancelación, planes programados, comidas duplicadas, borrados en cascada, integridad y búsqueda (2,4 ms de media con 8000 alimentos). No se ha probado todavía dentro de Next.js.

## 5. Pantallas y rutas

| ruta | pantalla | flujo |
| --- | --- | --- |
| `/registro`, `/entrar`, `/recuperar` | S09, S10, S11 | acceso |
| `/invitacion/[token]` | alta del paciente | F11 |
| `/inicio` | S12 | F05 |
| `/agenda` | S13, S14, S15 | F03 |
| `/pacientes` | S16, S17 | F01 |
| `/pacientes/[id]/informacion` | S18 | F02 |
| `/pacientes/[id]/mediciones` | S19 | F06 |
| `/pacientes/[id]/planificacion` | S20 | F07 |
| `/pacientes/[id]/plan` | S21, S22, S23 | F08, F09, F10 |
| `/pacientes/[id]/seguimiento` | S24 | F13 |
| `/pacientes/[id]/recomendaciones` | S25 | F05 |
| `/pacientes/[id]/entrega` | S26 | F11 |
| `/mensajes` | S28 | F18 |
| `/alimentos`, `/recetas`, `/equivalentes`, `/plantillas` | S30 a S33 | F08, F09, F10 |
| `/ajustes` | S36, S37, S39 | configuración |
| `/reservar/[slug]` | S43 | F04 |
| `/formulario/[token]` | S45 | F02 |
| `/mi` | S47 | F12 |
| `/mi/diario`, `/mi/diario/[comida]` | S48, S49 | F12 |
| `/mi/plan`, `/mi/recetas/[id]` | S50, S51 | F11 |
| `/mi/objetivos`, `/mi/mediciones` | S52, S53 | F14 |
| `/mi/mensajes`, `/mi/ajustes` | S56, S58 | F18 |
| `/imprimir/plan/[id]`, `/imprimir/paciente/[id]` | PDF | F11 |
| `/seguimiento`, `/mi/compra` | S29, S55 (hito 7) | F13, F15 |
| `/dev/correo` | bandeja local, solo en desarrollo | pruebas |

Sin ruta en esta versión: F16 (cobros) y F17 (videollamada), aplazados.

## 6. API

Los formularios usan **acciones de servidor** de Next.js. Solo hay rutas HTTP para lo que no es un formulario. Todas las acciones validan con Zod y devuelven `{ ok, data }` o `{ ok: false, errors }`.

**Quién:** PRO = nutricionista dueño del dato · PAC = paciente de la sesión · PÚB = sin sesión, con límite de intentos.

### Acciones

| acción | qué hace | quién | entrada | salida | flujo |
| --- | --- | --- | --- | --- | --- |
| `signUp` | crea cuenta profesional | PÚB | nombre, email, contraseña | sesión | acceso |
| `signIn` / `signOut` | abre o cierra sesión | PÚB / todos | credenciales | sesión | acceso |
| `requestReset` / `resetPassword` | recupera la contraseña | PÚB | email / token y contraseña | siempre ok / sesión | acceso |
| `acceptInvite` | crea el acceso del paciente | PÚB | token, contraseña | sesión | F11 |
| `createPatient` / `updatePatient` | alta y edición | PRO | datos | paciente | F01 |
| `archivePatient` / `deletePatient` | archiva o borra todo | PRO | id, confirmación | ok | F01 |
| `importPatients` | alta desde CSV | PRO | archivo | creados y errores por fila | F01 |
| `setPatientTags` | etiquetas | PRO | nombres | etiquetas | F01 |
| `saveClinicalRecord` | historia clínica | PRO | campos | ok | F02 |
| `saveObservation` | nota fechada | PRO | fecha, texto | observación | F02 |
| `sendAssessmentForm` | crea el enlace | PRO | paciente | enlace | F02 |
| `submitAssessmentForm` | responde una vez | PÚB, token | respuestas | ok | F02 |
| `startConsultation` / `finishConsultation` | abre y cierra | PRO | paciente o cita, notas | consulta | F05 |
| `recordMeasurements` | una o varias | PRO | fecha, valores | mediciones | F06 |
| `deleteMeasurement` | borra un dato | PRO | id | ok | F06 |
| `saveGoal` / `completeGoal` | objetivos | PRO / ambos | datos / id | objetivo | F06 |
| `saveEnergyPlan` | recalcula en el servidor y guarda | PRO | datos, ecuación, PAL, macros | cálculo | F07 |
| `saveFood` / `archiveFood` | alimento propio | PRO | datos por 100 g, medidas | alimento | F08 |
| `saveRecipe` / `archiveRecipe` | receta | PRO | datos, ingredientes | receta | F08 |
| `saveEquivalentList` | lista o grupo | PRO | alimentos | lista | F10 |
| `saveMealPlan` | guarda el borrador entero | PRO | plan, `revision` | plan o conflicto | F08 |
| `importMealPlan` | copia plantilla, plan o comida | PRO | origen, días, reemplazar | plan | F09 |
| `saveAsTemplate` | convierte en plantilla | PRO | plan, nombre | plantilla | F09 |
| `publishMealPlan` | congela y publica | PRO | plan, fecha | publicación | F09, F11 |
| `saveRecommendations` | pautas | PRO | lista | ok | F05 |
| `invitePatient` | invitación de 48 h | PRO | paciente | enlace | F11 |
| `setPatientPermissions` | permisos en la app | PRO | permisos | ok | F11 |
| `emailMealPlan` | deja el plan en la bandeja | PRO | paciente | ok | F11 |
| `createAppointment` / `updateAppointment` | cita | PRO | datos | cita o hueco ocupado | F03 |
| `cancelAppointment` | cancela y libera | PRO | id | ok | F03 |
| `saveEvent` / `deleteEvent` | evento personal | PRO | datos / id | evento | F03 |
| `saveWorkingHours` / `saveService` | disponibilidad | PRO | franjas / servicio | ok | F03 |
| `requestBooking` | pide cita y retiene el hueco | PÚB | servicio, hora, datos | solicitud o hueco ocupado | F04 |
| `resolveBooking` | acepta o rechaza | PRO | id, decisión | cita | F04 |
| `answerAppointment` | confirma o rechaza | PAC | id, respuesta | cita | F03 |
| `logDiaryMeal` | según plan, editada u omitida | PAC | fecha, comida, alimentos, foto | comida | F12 |
| `deleteDiaryMeal` | deshace un registro | PAC | id | ok | F12 |
| `likeDiaryMeal` | me gusta | PRO | id | ok | F13 |
| `logWeight` / `deleteOwnWeight` | peso propio | PAC | valor, fecha / id | medición | F14 |
| `sendMessage` / `markRead` | conversación | ambos | texto, archivo | mensaje | F18 |
| `saveSettings` | preferencias | PRO | ajustes | ok | configuración |

### Rutas HTTP

| método y ruta | qué hace | quién | salida |
| --- | --- | --- | --- |
| `GET /api/alimentos?q=` | búsqueda mientras se escribe | PRO, PAC | 20 resultados con nutrientes |
| `GET /api/huecos?slug=&servicio=&desde=` | huecos libres | PÚB | horas ISO en UTC |
| `POST /api/archivos` | sube un archivo | PRO, PAC | metadatos |
| `GET /api/archivos/[id]` | sirve un archivo tras comprobar permisos | dueño | archivo |
| `GET /api/exportar` | datos de los pacientes | PRO | CSV |

**Webhooks:** ninguno, ni de entrada ni de salida.

**Tareas:** un único comando, `npm run tareas`, que se lanza a mano o desde el Programador de tareas de Windows.

| tarea | frecuencia | qué hace |
| --- | --- | --- |
| recordatorios | cada hora | deja en la bandeja los avisos de citas de las próximas 24 h |
| caducidad | cada hora | marca solicitudes vencidas y libera huecos |
| limpieza | diaria | borra sesiones y enlaces caducados |

La caducidad también se aplica antes de cada reserva. Por eso los huecos son correctos aunque la tarea no se ejecute.

## 7. Cálculo nutricional

`src/lib/nutrition/` se construye **antes** que sus pantallas y con pruebas propias.

| módulo | contenido |
| --- | --- |
| `equations.ts` | IMC, TMB, peso recomendado. Cada ecuación declara fuente, datos que necesita y edades válidas |
| `energy.ts` | gasto total, ajuste y reparto de macros |
| `nutrients.ts` | suma de alimentos, recetas por ración, tratamiento del dato desconocido |
| `equivalents.ts` | cantidad equivalente por energía o macro |
| `compliance.ts` | clasificación de comidas y días |

- **Ecuaciones iniciales:** Mifflin-St Jeor, Harris-Benedict revisada, Katch-McArdle y Cunningham. Cada una se comprueba contra su publicación original antes de activarla.
- **Límite de edad:** solo adultos. Para menores y embarazo la aplicación avisa y no calcula, porque necesita tablas propias.
- **Sin redondeos intermedios:** solo se redondea al mostrar.

**Color del día, con una regla propia** (el original no publica la suya):

| color | condición |
| --- | --- |
| gris | menos de la mitad de las comidas del plan registradas |
| verde | al menos el 80 % de las comidas del plan en objetivo |
| naranja | entre el 50 y el 80 % |
| rojo | menos del 50 % |

Una comida está «en objetivo» si se marca según plan, o si no hay dos macros desviados un 10 % o más. Una comida omitida cuenta como fuera de objetivo; una sin registrar, solo para el gris. Los umbrales van en un único archivo.

## 8. Datos de alimentos

La aplicación necesita un catálogo real, y **sus valores no se pueden inventar**.

1. Partir de USDA FoodData Central, que se publica como dominio público. Confirmar la licencia al descargarla.
2. Seleccionar unos 300 alimentos habituales en España y darles nombre en español.
3. Guardarlo en `web/prisma/data/` con origen, versión y licencia. Desde entonces no hace falta internet.
4. Añadir CIQUAL o BEDCA solo si se confirma que su licencia lo permite.

Las referencias de vitaminas y minerales siguen el mismo criterio: tabla oficial, con su fuente. Hasta tenerla, el panel muestra cantidades sin comparar.

## 9. Lo que puede dar problemas

- **Zonas horarias:** instantes en UTC y horario laboral en la zona del profesional. Los días («AAAA-MM-DD») son texto, para que un cumpleaños no cambie de fecha. Probar la reserva en los cambios de hora de marzo y octubre.
- **Reservas simultáneas:** resueltas en la base. La pantalla recoge el error `P2002` y ofrece otra hora.
- **Dos pestañas editando un plan:** `revision` detecta el conflicto y evita pisar cambios.
- **Doble toque en el móvil:** la clave única del diario evita duplicados. Las comidas extra necesitan un identificador creado en el cliente y guardado en `plannedMealId`.
- **Avisos repetidos:** `dedupeKey` impide generar dos veces el mismo email.
- **Seguridad de acceso:** cookie `HttpOnly` y `SameSite=Lax`, tokens guardados como hash y límite de intentos. El límite vive en memoria y se reinicia con el servidor.
- **Archivos:** máximo 10 MB; solo JPG, PNG, WebP y PDF, comprobando el contenido real. Nombre en disco aleatorio.
- **Búsqueda:** `searchName` guarda el nombre sin acentos ni mayúsculas, porque SQLite no los ignora por sí solo.
- **Probar desde el móvil:** requiere la misma wifi, arrancar con `-H 0.0.0.0`, permitir la dirección en `allowedDevOrigins` y aceptar el aviso del cortafuegos. Sin HTTPS se usa en el navegador, pero no se puede instalar como app.
- **Sin conexión:** no entra en esta versión.
- **Copias:** copiar `dev.db` con la aplicación abierta puede salir mal. `npm run copia` usará `VACUUM INTO`.
- **Paso a producción:** SQLite sirve para un solo servidor. El esquema evita funciones exclusivas para facilitar el cambio a Postgres, pero habrá que crear migraciones nuevas y trasladar los datos.

## 10. Orden de construcción

Cada hito termina con la aplicación funcionando y sus pruebas en verde.

| hito | contenido | pantallas | tablas principales |
| --- | --- | --- | --- |
| **1. Corte vertical** | registro → paciente → peso y altura → calorías y macros → un día de plan → publicar → el paciente entra, marca una comida → el nutricionista la ve | S09, S10, S16-S21, S24, S26, S47-S50 en versión mínima | User, Patient, Measurement, EnergyPlan, Food, MealPlan, PlanPublication, DiaryMeal |
| **2. Consulta** | historia, formulario previo, archivos, mediciones completas, objetivos, notas | S12, S18, S19, S45 | ClinicalRecord, AssessmentForm, StoredFile, Goal, Consultation |
| **3. Planes** | semana completa, buscador, equivalentes, recetas, plantillas, programación, análisis, PDF | S20-S23, S25, S30-S33 | Recipe, EquivalentList, Recommendation |
| **4. Agenda** | calendario, horario, servicios, reserva pública, avisos | S13-S15, S43 | Appointment, AppointmentSlot, Service |
| **5. App del paciente** | diario completo, fotos, recetas, objetivos, gráficas, mensajes | S28, S47-S53, S56, S58 | DiaryItem, Message |
| **6. Cierre** | permisos, ajustes, exportar, borrar, recuperar contraseña | S11, S36, S37, S39 | AuditLog, EmailOutbox |
| **7. Recomendables** | importar pacientes, seguimiento global, lista de la compra | S16, S29, S55 | sin tablas nuevas |
| **8. Mejoras** | lo que encuentre `/replica-entrepreneur` | por decidir | por decidir |

Tres mejoras sobre el original ya van en el diseño:
- El paciente puede borrar sus pesos y comidas mal registrados.
- El formulario previo es un enlace que se puede compartir por cualquier medio.
- La respuesta original del formulario se conserva aunque se edite la historia.

## 11. Puesta en marcha prevista

Funcionará cuando exista el hito 1; **todavía no hay aplicación**.

```powershell
cd C:\Users\David\Desktop\Nutri\web
npm install
npm run preparar
npm run dev
```

`npm run preparar` creará la base, cargará los alimentos y añadirá un nutricionista y dos pacientes ficticios. Después se abre `http://localhost:3000`.

**Antes del primer commit:** el repositorio Git actual abarca toda tu carpeta de usuario. Hay que ejecutar `git init` dentro de `Nutri` para que el proyecto tenga el suyo.
