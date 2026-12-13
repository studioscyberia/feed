import { afterEach, describe, expect, it, vi } from 'vitest';
import { RecipeTimeoutError, runInWorker, type WorkerLike } from './recipe-runner';
import type { ExtractInput, ExtractOutput } from './recipe-extract';

const input = { html: '<p>x</p>' } as unknown as ExtractInput;

/** Un worker falso: responde, falla o se queda callado, y registra si lo mataron y cuántas veces. */
function fakeWorker(behaviour: 'answer' | 'silent' | 'crash' | 'unreadable', answer: ExtractOutput = { ok: true, items: [] }) {
  const worker: WorkerLike & { terminated: boolean; terminations: number; received: unknown[] } = {
    terminated: false,
    terminations: 0,
    received: [],
    onmessage: null,
    onerror: null,
    onmessageerror: null,
    postMessage(message: unknown) {
      this.received.push(message);
      if (behaviour === 'answer') queueMicrotask(() => this.onmessage?.({ data: answer }));
      if (behaviour === 'crash') queueMicrotask(() => this.onerror?.({ message: 'se rompió' }));
      if (behaviour === 'unreadable') queueMicrotask(() => this.onmessageerror?.({}));
    },
    terminate() {
      this.terminated = true;
      this.terminations += 1;
    },
  };
  return worker;
}

afterEach(() => vi.useRealTimers());

describe('receta en un hilo aparte', () => {
  it('devuelve lo que responde el worker, le pasa la entrada y lo termina', async () => {
    const worker = fakeWorker('answer', { ok: false, error: 'no-entries' });
    await expect(runInWorker(() => worker, input, 5000)).resolves.toEqual({ ok: false, error: 'no-entries' });
    expect(worker.received).toEqual([input]);
    expect(worker.terminated).toBe(true);
  });

  it('mata al worker que no responde a tiempo y lo informa como tiempo agotado', async () => {
    vi.useFakeTimers();
    const worker = fakeWorker('silent');
    const result = runInWorker(() => worker, input, 5000);
    const caught = result.catch((error: unknown) => error);
    await vi.advanceTimersByTimeAsync(4999);
    expect(worker.terminated).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    const error = await caught;
    expect(error).toBeInstanceOf(RecipeTimeoutError);
    expect((error as RecipeTimeoutError).ms).toBe(5000);
    expect(worker.terminated).toBe(true);
  });

  it('si el worker falla, lo termina y rechaza sin esperar al tiempo límite', async () => {
    const worker = fakeWorker('crash');
    await expect(runInWorker(() => worker, input, 5000)).rejects.toThrow('se rompió');
    expect(worker.terminated).toBe(true);
  });

  it('si la respuesta del worker no se puede leer, rechaza al instante y no lo cuenta como tiempo agotado', async () => {
    vi.useFakeTimers();
    const worker = fakeWorker('unreadable');
    const error = await runInWorker(() => worker, input, 5000).catch((e: unknown) => e);
    expect(error).not.toBeInstanceOf(RecipeTimeoutError);
    expect((error as Error).message).toMatch(/no se pudo leer/);
    expect(worker.terminated).toBe(true);
    // Rechazó sin avanzar el reloj: no esperó al plazo y no dejó el temporizador vivo.
    expect(vi.getTimerCount()).toBe(0);
  });

  it('una respuesta que llega después del tiempo límite se ignora', async () => {
    vi.useFakeTimers();
    const worker = fakeWorker('silent');
    const caught = runInWorker(() => worker, input, 100).catch((error: unknown) => error);
    await vi.advanceTimersByTimeAsync(100);
    worker.onmessage?.({ data: { ok: true, items: [] } });
    expect(await caught).toBeInstanceOf(RecipeTimeoutError);
    // La guardia `settled` evita cerrar dos veces: sin ella, la respuesta tardía volvería a llamar a terminate().
    expect(worker.terminations).toBe(1);
  });

  it('si llegan dos avisos seguidos (respuesta y luego fallo), solo el primero cuenta y el worker se cierra una vez', async () => {
    const worker = fakeWorker('answer');
    await expect(runInWorker(() => worker, input, 5000)).resolves.toEqual({ ok: true, items: [] });
    worker.onerror?.({ message: 'aviso tardío' });
    expect(worker.terminations).toBe(1);
  });

  it.each(['answer', 'crash', 'unreadable'] as const)('si el worker acaba antes del plazo (%s), cancela el reloj y no deja temporizadores vivos', async (behaviour) => {
    vi.useFakeTimers();
    await runInWorker(() => fakeWorker(behaviour), input, 5000).catch(() => undefined);
    // Sin clearTimeout, el reloj de 5 s seguiría pendiente después de terminar.
    expect(vi.getTimerCount()).toBe(0);
  });

  // TODO(human): que el plazo por defecto sea de verdad 5 s, sin importar el tamaño de la página.
  // Pista: importa `recipeTimeoutMs` de './recipe-runner' y comprueba su resultado con dos tamaños distintos.
  it.todo('el plazo por defecto es de 5000 ms, con una página pequeña y con una enorme');
});
