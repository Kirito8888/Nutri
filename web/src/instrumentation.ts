// En la app de escritorio no hay quien ejecute `npm run tareas`: recordatorios y limpieza van cada hora.
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.RACIO_DESKTOP !== "1") return;
  const { runTasks } = await import("./server/tasks");
  const run = () => runTasks().catch(console.error);
  void run();
  setInterval(run, 36e5);
}
