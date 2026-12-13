<script lang="ts">
  import { app } from './state.svelte';
  import { createProfile, openFromBundle, OpenError } from '../profile/session';
  import { BundleError } from '../stores/bundle';
  import { passphraseStrength, WEAK_PASSPHRASE_BELOW } from '../identity/keyring';
  import { deriveTokens, DEFAULT_COLOR } from '../world/tokens';
  import { readLatestSavedBundle } from './download';
  import type { Passphrase } from '../contracts';
  import { t } from './i18n';

  let mode = $state<'choose' | 'create' | 'open'>('choose');
  let color = $state(DEFAULT_COLOR);
  let name = $state('');
  let pass = $state('');
  let pass2 = $state('');
  let busy = $state(false);
  let error = $state<string | null>(null);
  const inTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

  const colors = $derived(deriveTokens({ kind: 'color', value: color }).colors);
  const strength = $derived(passphraseStrength(pass));

  // La app se viste con el color que vas eligiendo: mira cómo cambia su luz antes de crear nada (D44, D120).
  $effect(() => {
    app.previewColor(mode === 'create' ? color : DEFAULT_COLOR);
  });

  function go(next: typeof mode) {
    mode = next;
    error = null;
  }

  async function paint() {
    // Deja que el navegador pinte el aviso antes de la derivación de la llave, que ocupa el hilo unos segundos.
    await new Promise((r) => setTimeout(r, 40));
  }

  async function create(e: SubmitEvent) {
    e.preventDefault();
    error = null;
    if (pass.length < 8) return void (error = t('door.create.pass.short'));
    if (pass !== pass2) return void (error = t('door.create.pass.mismatch'));
    busy = true;
    await paint();
    try {
      const { session, words } = await createProfile({ mark: { kind: 'color', value: color }, passphrase: pass as Passphrase, name });
      pass = pass2 = '';
      await app.enter(session, words);
    } catch (err) {
      error = t('error.unexpected', { detail: err instanceof Error ? err.message : String(err) });
    } finally {
      busy = false;
    }
  }

  async function openFile(e: Event) {
    const input = e.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    error = null;
    busy = true;
    await paint();
    try {
      const session = await openFromBundle(new Uint8Array(await file.arrayBuffer()));
      await app.enter(session);
    } catch (err) {
      if (err instanceof BundleError) error = t(`door.error.bundle.${err.code}`);
      else if (err instanceof OpenError) error = t(`door.error.open.${err.code}`);
      else error = t('door.error.generic');
      input.value = '';
    } finally {
      busy = false;
    }
  }

  async function openLatestBundle() {
    if (!inTauri) return;
    error = null;
    busy = true;
    await paint();
    try {
      const bytes = await readLatestSavedBundle();
      if (!bytes) {
        error = t('door.open.latest.none');
        return;
      }
      const session = await openFromBundle(bytes);
      await app.enter(session);
    } catch (err) {
      if (err instanceof BundleError) error = t(`door.error.bundle.${err.code}`);
      else if (err instanceof OpenError) error = t(`door.error.open.${err.code}`);
      else error = t('door.error.generic');
    } finally {
      busy = false;
    }
  }
</script>

<section class="door" aria-labelledby="door-title">
  <h1 id="door-title">{t('door.title')}</h1>
  <p class="lead">{t('door.intro')}</p>

  {#if mode === 'choose'}
    <div class="choices">
      <button class="card" onclick={() => go('create')}>
        <strong>{t('door.choose.create')}</strong>
        <span>{t('door.choose.create.hint')}</span>
      </button>
      <button class="card" onclick={() => go('open')}>
        <strong>{t('door.choose.open')}</strong>
        <span>{t('door.choose.open.hint')}</span>
      </button>
    </div>
  {:else if mode === 'create'}
    <form onsubmit={create} class="stack" aria-describedby={error ? 'door-error' : undefined}>
      <h2>{t('door.create.title')}</h2>

      <div class="field">
        <label for="color">{t('door.create.color')}</label>
        <input id="color" type="color" bind:value={color} class="color" aria-describedby="color-hint" />
        <p id="color-hint" class="hint">{t('door.create.color.hint')}</p>
      </div>

      <div class="preview" role="img" aria-label={t('door.create.preview')} style:background={colors.ground} style:color={colors.ink} style:border-color={colors.muted}>
        <strong style:color={colors.accent}>{name.trim() || t('door.create.preview.title')}</strong>
        <span>{t('door.create.preview.text')}</span>
        <span style:color={colors.muted}>{t('door.create.preview')}</span>
      </div>

      <div class="field">
        <label for="name">{t('door.create.name')}</label>
        <input id="name" type="text" bind:value={name} autocomplete="off" maxlength="60" aria-describedby="name-hint" />
        <p id="name-hint" class="hint">{t('door.create.name.hint')}</p>
      </div>

      <div class="field">
        <label for="pass">{t('door.create.pass')}</label>
        <input id="pass" type="password" bind:value={pass} autocomplete="new-password" aria-describedby="pass-hint pass-weak" required />
        <p id="pass-hint" class="hint">{t('door.create.pass.hint')}</p>
        <p id="pass-weak" class="hint warn" role="status">{pass.length > 0 && strength < WEAK_PASSPHRASE_BELOW ? t('door.create.pass.weak') : ''}</p>
      </div>

      <div class="field">
        <label for="pass2">{t('door.create.pass2')}</label>
        <input id="pass2" type="password" bind:value={pass2} autocomplete="new-password" required />
      </div>

      {#if error}<p id="door-error" class="error" role="alert">{error}</p>{/if}
      {#if busy}<p role="status" class="hint">{t('door.create.busy')}</p>{/if}

      <div class="row">
        <button type="submit" class="primary" disabled={busy}>{t('door.create.submit')}</button>
        <button type="button" onclick={() => go('choose')} disabled={busy}>{t('door.back')}</button>
      </div>
    </form>
  {:else}
    <div class="stack">
      <h2>{t('door.open.title')}</h2>
      <div class="field">
        <label for="file">{t('door.open.file')}</label>
        <input id="file" type="file" accept=".mundo,.zip,application/zip" onchange={openFile} disabled={busy} aria-describedby="file-hint" />
        <p id="file-hint" class="hint">{t('door.open.hint')}</p>
        {#if inTauri}<button type="button" onclick={openLatestBundle} disabled={busy}>{t('door.open.latest')}</button>{/if}
      </div>
      {#if busy}<p role="status" class="hint">{t('door.open.busy')}</p>{/if}
      {#if error}<p class="error" role="alert">{error}</p>{/if}
      <div class="row"><button type="button" onclick={() => go('choose')} disabled={busy}>{t('door.back')}</button></div>
    </div>
  {/if}
</section>

<style>
  .door { max-width: 36rem; margin: 0 auto; }
  .lead { font-size: 1.05rem; }
  .choices { display: grid; gap: 1rem; grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr)); margin-top: 1.5rem; }
  .card { display: grid; gap: 0.35rem; text-align: left; padding: 1.1rem; min-height: 6rem; border: 1px solid var(--line); border-radius: 0.25rem 1.1rem 0.25rem 1.1rem; background: var(--surf); color: var(--ink); cursor: pointer; font: inherit; }
  .card strong { color: var(--accent); font: 700 1.15rem var(--display); }
  .card:hover { border-color: var(--accent); }
  .color { width: 6rem; height: 3.2rem; padding: 0.2rem; border: 1px solid var(--edge); border-radius: 0.25rem 0.65rem 0.25rem 0.65rem; background: var(--surf); cursor: pointer; }
  /* La vista previa muestra la página publicada (clara, D77): lleva sus propios colores en línea. */
  .preview { display: grid; gap: 0.25rem; padding: 1rem; border: 1px solid; border-radius: 0.25rem 1rem 0.25rem 1rem; }
  .preview strong { font: 700 1.3rem var(--display); }
  .warn { color: var(--ink); font-weight: 600; min-height: 1.4em; }
</style>
