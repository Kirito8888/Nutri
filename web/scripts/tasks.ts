// npm run tareas: recordatorios, caducidad de solicitudes y limpieza. Se puede repetir sin duplicar avisos.
import { db } from "../src/server/db";
import { runTasks } from "../src/server/tasks";

const done = await runTasks();
console.log(`Solicitudes caducadas: ${done.expired} · Recordatorios: ${done.reminders} · Sesiones y enlaces borrados: ${done.cleaned}`);
await db.$disconnect();
