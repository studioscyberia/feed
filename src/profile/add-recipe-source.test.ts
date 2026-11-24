import { describe, expect, it } from 'vitest';
import { readSources } from '../collector/collector';
import { MemoryStore } from '../stores/memory';
import { NOW } from '../testkit';
import { addRecipeSource, addSource } from './operations';

const recipe = { receta: 1, pagina: 'ejemplo.test/lecturas/', entrada: 'article', campos: { titulo: 'h2', enlace: 'h2 a@href' } };
const page = 'https://ejemplo.test/lecturas/';

describe('agregar una fuente por receta', () => {
  it('guarda la receta normalizada y reutiliza la fuente con esa página y conector', async () => {
    const store = new MemoryStore();
    await addSource(store, page, NOW);
    const saved = await addRecipeSource(store, JSON.stringify(recipe, null, 2), NOW);
    expect(saved).toMatchObject({
      kind: 'page', connector: 'page-recipe', url: page, title: 'ejemplo.test',
      params: { recipe: JSON.stringify({ ...recipe, pagina: page }) },
    });
    const repeat = await addRecipeSource(store, JSON.stringify({ ...recipe, pagina: page, titulo: 'Otro nombre' }), NOW);
    expect(repeat).toEqual(saved);
    const sources = await readSources(store);
    expect(sources).toHaveLength(2);
    expect(sources).toContainEqual(saved);
  });

  it('usa el título de la fuente si está presente', async () => {
    const store = new MemoryStore();
    const saved = await addRecipeSource(store, JSON.stringify({ ...recipe, titulo: 'Lecturas de ejemplo' }), NOW);
    expect(saved.title).toBe('Lecturas de ejemplo');
  });

  it('reutiliza la fuente aunque cambien el esquema, el puerto por defecto, la barra y el fragmento', async () => {
    const store = new MemoryStore();
    const saved = await addRecipeSource(store, JSON.stringify({ ...recipe, pagina: 'http://ejemplo.test:80/lecturas#uno' }), NOW);
    const repeat = await addRecipeSource(store, JSON.stringify({ ...recipe, pagina: 'https://ejemplo.test:443/lecturas/#dos' }), NOW);

    expect(repeat).toEqual(saved);
    expect(await readSources(store)).toEqual([saved]);
  });

  it('una receta inválida no crea nada', async () => {
    const store = new MemoryStore();
    await expect(addRecipeSource(store, JSON.stringify({ ...recipe, receta: 2 }), NOW)).rejects.toThrow(/receta.*1/);
    expect(await readSources(store)).toEqual([]);
  });
});
