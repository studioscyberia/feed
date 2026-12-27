/**
 * Un fallo del espejo con su código (`StoreError`, ADR 0001). Los almacenes que no devuelven el
 * fallo sino que lo lanzan (leer un archivo dañado, una red caída) lanzan esto; `syncOnce` lo
 * recoge y lo entrega en `result.error` sin tocar la base.
 */
import type { StoreError } from '../contracts';

export class StoreFailure extends Error {
  constructor(readonly error: StoreError) {
    super(error.message);
    this.name = 'StoreFailure';
  }
}

/** El repositorio ya guarda la copia de otro perfil (otra semilla): no se mezclan dos perfiles en uno. */
export class ForeignCopyError extends StoreFailure {
  constructor() {
    super({ code: 'denied', message: 'Este repositorio ya guarda la copia de otro perfil.' });
    this.name = 'ForeignCopyError';
  }
}
