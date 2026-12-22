export default function AccessLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-screen max-w-mobile flex-col justify-center gap-4 p-4">
      <p className="text-center text-xl text-accent">Nutri</p>
      {children}
    </main>
  );
}
