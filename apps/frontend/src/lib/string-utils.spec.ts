import { slugify } from './string-utils';

describe('slugify helper', () => {
  it('debe transformar nombres con espacios y tildes a slug en minusculas y sin acentos', () => {
    expect(slugify('Restaurante Magnífico Italiano')).toBe('restaurante-magnifico-italiano');
  });

  it('debe manejar caracteres especiales y multiples espacios consecutivos', () => {
    expect(slugify('  Café & Bistro @ París !!!  ')).toBe('cafe-bistro-paris');
  });

  it('debe manejar cadenas vacias o solo simbolos', () => {
    expect(slugify('')).toBe('');
    expect(slugify('---***---')).toBe('');
  });
});

