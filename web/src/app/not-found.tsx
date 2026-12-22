import Link from "next/link";

export default function NotFoundPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-mobile flex-col items-center justify-center gap-3 p-4 text-center">
      <h1 className="text-xl">Aquí no hay nada</h1>
      <p className="text-text-muted">La página no existe o ya no tienes acceso a ella.</p>
      <Link href="/" className="font-semibold text-accent">Ir al inicio</Link>
    </main>
  );
}
