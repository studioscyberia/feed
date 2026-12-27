import { describe, expect, it } from 'vitest';
import { hasKey } from './i18n';
import { PROBLEM_KINDS, STORE_CODES, problemText, syncErrorText } from './sync-problems';
import { SyncProblemError } from '../sync/profile-sync';

describe('textos de los fallos de sincronización', () => {
  it('cada tipo de fallo y cada código del almacén tienen su texto', () => {
    for (const kind of Object.keys(PROBLEM_KINDS)) expect(hasKey(`sync.problem.${kind}`), kind).toBe(true);
    for (const code of Object.keys(STORE_CODES)) expect(hasKey(`sync.problem.store.${code}`), code).toBe(true);
  });

  it('un fallo del almacén se dice por su código, sin repetir el mensaje en inglés de GitHub', () => {
    const text = problemText({ kind: 'store', error: { code: 'denied', message: 'Bad credentials github_pat_secreto' } });
    expect(text).toContain('Contents');
    expect(text).not.toContain('github_pat_secreto');
  });

  it('lo inesperado sale con su motivo y lo conocido sin él', () => {
    expect(syncErrorText(new SyncProblemError({ kind: 'locked' }))).toBe(problemText({ kind: 'locked' }));
    expect(syncErrorText(new Error('algo raro'))).toContain('algo raro');
  });
});
