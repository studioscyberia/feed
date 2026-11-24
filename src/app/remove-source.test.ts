import { expect, it } from 'vitest';
import { t } from './i18n';
import { removalWarning } from './remove-source';

it('el aviso para quitar una fuente incluye su nombre', () => {
  expect(removalWarning('Cuadernos del sur', t)).toContain('Cuadernos del sur');
});
