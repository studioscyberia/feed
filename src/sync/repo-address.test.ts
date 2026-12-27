import { describe, expect, it } from 'vitest';
import { parseRepoAddress } from './repo-address';

describe('dirección del repositorio', () => {
  it('entiende «dueño/repositorio» y la dirección web, con o sin .git y barra final', () => {
    const expected = { owner: 'persona', repo: 'mi-feed' };
    expect(parseRepoAddress('persona/mi-feed')).toEqual(expected);
    expect(parseRepoAddress('  persona/mi-feed  ')).toEqual(expected);
    expect(parseRepoAddress('https://github.com/persona/mi-feed')).toEqual(expected);
    expect(parseRepoAddress('https://github.com/persona/mi-feed/')).toEqual(expected);
    expect(parseRepoAddress('https://github.com/persona/mi-feed.git')).toEqual(expected);
  });

  it('lo que no es una dirección da null y no adivina', () => {
    for (const bad of ['', 'persona', 'persona/', '/mi-feed', 'a/b/c', 'persona/mi feed', 'http://github.com/persona/mi-feed', 'https://gitlab.com/persona/mi-feed', 'persona/..', '-persona/mi-feed']) {
      expect(parseRepoAddress(bad), bad).toBeNull();
    }
  });
});
