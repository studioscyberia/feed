/**
 * De un fallo de la sincronización al texto que ve la persona. Los dos mapas están tipados contra
 * las uniones (`SyncProblem`, `StoreErrorCode`): si alguien añade un tipo de fallo y no su texto,
 * no compila; y la prueba comprueba que cada texto exista en `es.json`.
 */
import type { StoreErrorCode } from '../contracts';
import { WrongPassphraseError } from '../identity/keyring';
import { SyncProblemError, type SyncProblem } from '../sync/profile-sync';
import { errorDetail } from './autosave';
import { t } from './i18n';

export const PROBLEM_KINDS: Record<Exclude<SyncProblem['kind'], 'store'>, true> = {
  locked: true,
  'not-connected': true,
  'no-token': true,
  'wrong-passphrase': true,
  'repo-public': true,
  'repo-has-copy': true,
  'repo-other-profile': true,
  'has-own-key': true,
  'no-copy': true,
  'empty-copy': true,
  'newer-version': true,
  mismatch: true,
};

export const STORE_CODES: Record<StoreErrorCode, true> = {
  'not-found': true,
  conflict: true,
  denied: true,
  offline: true,
  quota: true,
  'too-large': true,
  'rate-limited': true,
  corrupt: true,
  unsupported: true,
};

export function problemText(problem: SyncProblem): string {
  return problem.kind === 'store' ? t(`sync.problem.store.${problem.error.code}`) : t(`sync.problem.${problem.kind}`);
}

/** El texto de cualquier cosa que lance la sincronización. Lo inesperado se dice con su motivo, nunca con datos de la persona. */
export function syncErrorText(error: unknown): string {
  if (error instanceof SyncProblemError) return problemText(error.problem);
  if (error instanceof WrongPassphraseError) return problemText({ kind: 'wrong-passphrase' });
  return t('error.unexpected', { detail: errorDetail(error) });
}
