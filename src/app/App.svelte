<script lang="ts">
  import { app } from './state.svelte';
  import Door from './Door.svelte';
  import Words from './Words.svelte';
  import Feed from './Feed.svelte';
  import Territory from './Territory.svelte';
  import Publish from './Publish.svelte';
  import Unlock from './Unlock.svelte';
  import { saveBlob } from './download';
  import { t } from './i18n';
  import type { View } from './state.svelte';

  let closing = $state(false);
  let saved = $state<string | null>(null);

  // El aviso de «maleta guardada» es de la sesión que la guardó.
  $effect(() => {
    void app.session;
    saved = null;
  });

  const views: { id: View; label: string; term: string }[] = [
    { id: 'feed', label: 'nav.feed', term: 'nav.terms.feed' },
    { id: 'territory', label: 'nav.territory', term: 'nav.terms.territory' },
    { id: 'publish', label: 'nav.publish', term: '' },
  ];

  async function save(): Promise<boolean> {
    const s = app.session;
    if (!s) return false;
    try {
      const { blob, filename } = await s.toBundle();
      const path = await saveBlob(blob, filename);
      s.markSaved();
      saved = path ? t('backup.saved.path', { path }) : t('backup.saved', { filename });
      app.bump();
      return true;
    } catch {
      saved = t('backup.save.failed');
      return false;
    }
  }

  async function saveAndClose() {
    if (await save()) await finish();
  }

  async function finish() {
    closing = false;
    await app.leave();
  }

  function requestClose() {
    if (app.backup?.state === 'safe') void finish();
    else closing = true;
  }

  // Si hay cambios que no están en ninguna maleta, el navegador avisa antes de cerrar la pestaña.
  $effect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (app.session && app.backup && app.backup.state !== 'safe') {
        e.preventDefault();
        e.returnValue = t('app.unsaved.leave');
      }
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  });

  // El diseño de la persona viste su propia app: el color es la materia (D44).
  const style = $derived(`--ground:${app.colors.ground};--ink:${app.colors.ink};--accent:${app.colors.accent};--muted:${app.colors.muted}`);
</script>

<div class="shell" {style}>
  <a class="skip" href="#main">{t('app.skip')}</a>

  <header class="top">
    <strong class="brand">{app.session ? app.title || t('app.name') : t('app.name')}</strong>

    {#if app.session && !app.words}
      <div class="status-bar">
        <span class="backup" role="status" data-state={app.backup?.state}>
          <span aria-hidden="true">{app.backup?.state === 'safe' ? '●' : '◐'}</span>
          {app.backup?.state === 'safe' ? t('backup.safe') : t('backup.pending')}
        </span>
        <button onclick={save}>{t('backup.save')}</button>
        <button onclick={requestClose}>{t('backup.close')}</button>
      </div>
    {/if}
  </header>

  {#if app.session && !app.words}
    <nav class="tabs" aria-label={t('nav.label')}>
      {#each views as v}
        <button class="tab" aria-current={app.view === v.id ? 'page' : undefined} onclick={() => (app.view = v.id)}>
          {t(v.label)}{#if v.term} <span class="term">· {t(v.term)}</span>{/if}
        </button>
      {/each}
    </nav>
  {/if}

  <main id="main" tabindex="-1">
    {#if !app.session}
      <Door />
    {:else if app.words}
      <Words />
    {:else}
      {#if !app.unlocked}
        <aside class="banner">
          <p>{t('lock.banner')}</p>
        </aside>
      {/if}
      {#if app.backup?.state !== 'safe'}<p class="hint volatile">{t('backup.volatile')}</p>{/if}
      <div role="status" aria-live="polite">{#if saved}<p class="ok">{saved}</p>{/if}</div>

      {#if closing}
        <div class="closing" role="alertdialog" aria-labelledby="close-title" aria-describedby="close-text">
          <strong id="close-title">{t('backup.close.title')}</strong>
          <p id="close-text">{t('backup.close.unsaved')}</p>
          <div class="row">
            <button class="primary" onclick={saveAndClose}>{t('backup.close.saveAndClose')}</button>
            <button onclick={finish}>{t('backup.close.discard')}</button>
            <button onclick={() => (closing = false)}>{t('backup.close.cancel')}</button>
          </div>
        </div>
      {/if}

      {#if app.view === 'feed'}<Feed />{:else if app.view === 'territory'}<Territory />{:else}<Publish />{/if}
    {/if}
  </main>
</div>

<style>
  .shell { min-height: 100vh; background: var(--ground); color: var(--ink); }
  .skip { position: absolute; left: -999px; }
  .skip:focus { left: 0.5rem; top: 0.5rem; z-index: 10; background: var(--ground); padding: 0.5rem 1rem; }
  .top { display: flex; flex-wrap: wrap; gap: 0.6rem 1rem; align-items: center; justify-content: space-between; padding: 0.8rem 1rem; border-bottom: 2px solid var(--muted); }
  .brand { font: 700 1.2rem var(--display); color: var(--accent); }
  .status-bar { display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: center; }
  .backup { font-size: 0.95rem; font-weight: 600; }
  .backup[data-state='safe'] { color: var(--ink); }
  .tabs { display: flex; flex-wrap: wrap; gap: 0.4rem; padding: 0.6rem 1rem 0; }
  .tab { border-radius: 0.5rem 0.5rem 0 0; border-bottom: 3px solid transparent; background: transparent; }
  .tab[aria-current='page'] { border-bottom-color: var(--accent); font-weight: 700; }
  .term { color: var(--muted); font-size: 0.85em; margin-left: 0.25em; }
  main { max-width: 46rem; margin: 0 auto; padding: 1.2rem 1rem 3rem; }
  .banner { padding: 0.7rem 1rem; margin-bottom: 1rem; border-left: 5px solid var(--accent); background: color-mix(in srgb, var(--accent) 10%, transparent); }
  .banner p { margin: 0; }
  .volatile { margin: 0 0 0.8rem; }
  .ok { font-weight: 600; margin: 0 0 0.8rem; }
  .closing { padding: 0.9rem 1rem; margin-bottom: 1rem; border: 2px solid var(--accent); border-radius: 0.6rem; background: color-mix(in srgb, var(--accent) 8%, transparent); }
</style>
