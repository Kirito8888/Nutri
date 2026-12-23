// Al arrancar: completa los datos de referencia. En la app de escritorio, además,
// recordatorios y limpieza cada hora (no hay quien ejecute `npm run tareas`).
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { ensureCatalog, ensureFoods } = await import("./server/catalog");
  await ensureCatalog().then(ensureFoods).catch(console.error);
  if (process.env.RACIO_DESKTOP !== "1") return;
  const { runTasks } = await import("./server/tasks");
  const run = () => runTasks().catch(console.error);
  void run();
  setInterval(run, 36e5);
  const { flushOutbox } = await import("./server/smtp");
  setInterval(() => flushOutbox().catch(console.error), 60_000);
}
