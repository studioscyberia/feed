<script lang="ts">
  import { app } from './state.svelte';
  import { t } from './i18n';

  let noted = $state(false);
  const words = $derived(app.words ?? []);

  function done() {
    // Las palabras se muestran una sola vez: al continuar se sueltan de la memoria de la pantalla.
    app.words = null;
  }
</script>

<section class="words" aria-labelledby="words-title">
  <h1 id="words-title">{t('door.words.title')}</h1>
  <p class="alert" role="alert">{t('door.words.warning')}</p>
  <ol class="grid">
    {#each words as w}
      <li><span class="word">{w}</span></li>
    {/each}
  </ol>
  <label class="check">
    <input type="checkbox" bind:checked={noted} />
    {t('door.words.done')}
  </label>
  <div class="row">
    <button class="primary" disabled={!noted} onclick={done}>{t('door.words.continue')}</button>
  </div>
</section>

<style>
  .words { max-width: 40rem; margin: 0 auto; }
  .alert { padding: 0.8rem 1rem; border: 1px solid var(--danger); border-radius: 0.25rem 0.9rem 0.25rem 0.9rem; background: color-mix(in srgb, var(--danger) 12%, var(--surf)); }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(9rem, 1fr)); gap: 0.5rem 1rem; padding-left: 2.2rem; margin: 1.2rem 0; counter-reset: w; }
  .grid li { padding: 0.25rem 0; }
  .word { font: 500 1.1rem var(--mono); }
  .check { display: flex; gap: 0.6rem; align-items: center; margin: 1rem 0; font-weight: 600; }
  .check input { width: 1.4rem; height: 1.4rem; accent-color: var(--accent); }
</style>
