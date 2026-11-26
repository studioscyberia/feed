import { afterEach, describe, expect, it, vi } from 'vitest';
import { RecipeTimeoutError, runInWorker, type WorkerLike } from './recipe-runner';
import type { ExtractInput, ExtractOutput } from './recipe-extract';

const input = { html: '<p>x</p>' } as unknown as ExtractInput;

/** Un worker falso: responde, falla o se queda callado, y registra si lo mataron. */
function fakeWorker(behaviour: 'answer' | 'silent' | 'crash', answer: ExtractOutput = { ok: true, items: [] }) {
  const worker: WorkerLike & { terminated: boolean; received: unknown[] } = {
    terminated: false,
    received: [],
    onmessage: null,
    onerror: null,
    postMessage(message: unknown) {
      this.received.push(message);
      if (behaviour === 'answer') queueMicrotask(() => this.onmessage?.({ data: answer }));
      if (behaviour === 'crash') queueMicrotask(() => this.onerror?.({ message: 'se rompió' }));
    },
    terminate() {
      this.terminated = true;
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

  it('una respuesta que llega después del tiempo límite se ignora', async () => {
    vi.useFakeTimers();
    const worker = fakeWorker('silent');
    const caught = runInWorker(() => worker, input, 100).catch((error: unknown) => error);
    await vi.advanceTimersByTimeAsync(100);
    worker.onmessage?.({ data: { ok: true, items: [] } });
    expect(await caught).toBeInstanceOf(RecipeTimeoutError);
  });
});
