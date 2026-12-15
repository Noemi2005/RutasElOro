/** Devuelve la fecha local en formato YYYY-MM-DD (sin desfase por zona horaria). */
export function fechaLocalISO(fecha: Date = new Date()): string {
  const anio = fecha.getFullYear();
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  const dia = String(fecha.getDate()).padStart(2, '0');
  return `${anio}-${mes}-${dia}`;
}

/** Indica si una fecha YYYY-MM-DD es anterior al día de hoy. */
export function esFechaAnteriorAHoy(fecha: string): boolean {
  if (!fecha) return true;
  return fecha < fechaLocalISO();
}
