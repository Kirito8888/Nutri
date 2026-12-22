// Lee un archivo opcional de un formulario.
export async function upload(form: FormData, field: string) {
  const file = form.get(field);
  return file instanceof File && file.size ? { name: file.name, bytes: new Uint8Array(await file.arrayBuffer()) } : undefined;
}
