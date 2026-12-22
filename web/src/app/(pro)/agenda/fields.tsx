import { Input, Select, Textarea } from "@/components/ui/field";

export function VisitFields({ services, values }: {
  services: { id: string; name: string; durationMin: number }[];
  values: { day?: string; time?: string; duration?: number; serviceId?: string | null; notes?: string | null; videoUrl?: string | null };
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      <Input label="Día" name="day" type="date" defaultValue={values.day} required />
      <Input label="Hora" name="time" type="time" step={300} defaultValue={values.time} required />
      <Input label="Duración" name="duration" type="number" min={5} max={480} step={5} unit="min" defaultValue={values.duration ?? 30} required />
      <div className="sm:col-span-3">
        <Select label="Servicio" name="serviceId" defaultValue={values.serviceId ?? ""}>
          <option value="">Sin servicio</option>
          {services.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.durationMin} min)</option>)}
        </Select>
      </div>
      <div className="sm:col-span-3"><Input label="Enlace de videollamada (opcional)" name="videoUrl" type="url" defaultValue={values.videoUrl ?? ""} placeholder="https://" /></div>
      <div className="sm:col-span-3"><Textarea label="Notas" name="notes" rows={3} maxLength={2000} defaultValue={values.notes ?? ""} /></div>
    </div>
  );
}
