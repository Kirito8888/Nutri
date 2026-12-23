import { branding } from "@/server/branding";

export async function PrintHeader({ professionalId, title, subtitle }: { professionalId: string; title: string; subtitle?: string }) {
  const b = await branding(professionalId);
  return (
    <header className="border-b-2 border-accent pb-3" style={b.color ? { borderColor: b.color } : undefined}>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="font-semibold text-accent break-words" style={b.color ? { color: b.color } : undefined}>{b.name}</p>
          <p className="text-xs text-text-muted break-words">{[b.licenseNumber && `Colegiado ${b.licenseNumber}`, b.phone, b.address].filter(Boolean).join(" · ")}</p>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element -- incrustada, sin optimizador */}
        {b.logo && <img src={b.logo} alt={`Logo de ${b.name}`} className="max-h-16 max-w-40 object-contain" />}
      </div>
      <h1 className="mt-3 text-xl break-words">{title}</h1>
      {subtitle && <p className="text-text-muted">{subtitle}</p>}
    </header>
  );
}

export async function PrintFooter({ professionalId }: { professionalId: string }) {
  const { footer } = await branding(professionalId);
  return footer ? <footer className="border-t border-border pt-2 text-xs whitespace-pre-wrap text-text-muted">{footer}</footer> : null;
}
