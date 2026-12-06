/**
 * Convierte un texto en un slug normalizado para URLs amigables.
 * Ejemplo: "Restaurante Magnífico Italiano" -> "restaurante-magnifico-italiano"
 */
export function slugify(text: string): string {
  if (!text) return '';
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

