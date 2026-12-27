import { describe, expect, it } from 'vitest';
import { canUpdateNow, type NetworkKind } from './update-policy';

describe('canUpdateNow', () => {
  // Lo que vale con cualquier regla razonable: sin conexión no se actualiza, y la mejor situación
  // (Wi-Fi y sin ahorro) siempre es «adelante». Si reescribes la pieza, esto debe seguir pasando.
  it('sin conexión nunca dice adelante', () => {
    for (const saver of [false, true]) expect(canUpdateNow('none', saver).action).not.toBe('go');
  });

  it('con Wi-Fi y sin ahorro de batería dice adelante', () => {
    expect(canUpdateNow('wifi', false)).toEqual({ action: 'go' });
  });

  it('siempre da un motivo cuando no dice adelante', () => {
    const networks: NetworkKind[] = ['wifi', 'cellular', 'none', 'unknown'];
    for (const network of networks) {
      for (const saver of [false, true]) {
        const verdict = canUpdateNow(network, saver);
        if (verdict.action !== 'go') expect(verdict.reason).toBeTruthy();
      }
    }
  });

  // Lo que sigue es el valor de fábrica (la versión provisional). Si cambias la regla, cámbialo.
  describe('valor de fábrica', () => {
    it('sin conexión se salta, y lo dice', () => {
      expect(canUpdateNow('none', false)).toEqual({ action: 'skip', reason: 'offline' });
    });

    it('con datos móviles pregunta', () => {
      expect(canUpdateNow('cellular', false)).toEqual({ action: 'ask', reason: 'cellular' });
    });

    it('con el ahorro de batería encendido pregunta', () => {
      expect(canUpdateNow('wifi', true)).toEqual({ action: 'ask', reason: 'battery-saver' });
    });

    it('si no se sabe la conexión, no bloquea', () => {
      expect(canUpdateNow('unknown', false)).toEqual({ action: 'go' });
    });
  });
});
