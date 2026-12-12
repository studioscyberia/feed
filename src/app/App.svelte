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
    const { blob, filename } = await s.toBundle();
    saveBlob(blob, filename);
    s.markSaved();
    saved = t('backup.saved', { filename });
    app.bump();
    return true;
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

  // El color de la persona viste su propia app (D44, D112). Las variables van sobre <html> para que el fondo
  // de toda la página, y no solo el de `.shell`, siga a la piel; `data-skin` enciende o apaga los adornos.
  const cssVars = {
    ground: '--ground', surf: '--surf', line: '--line', edge: '--edge', ink: '--ink', muted: '--muted',
    accent: '--accent', light: '--light', onAccent: '--on-accent', danger: '--danger',
  } as const;
  $effect(() => {
    const root = document.documentElement;
    for (const [key, name] of Object.entries(cssVars)) root.style.setProperty(name, app.skin[key as keyof typeof cssVars]);
    root.dataset.skin = app.sober ? 'sober' : 'micelio';
  });
</script>

<div class="shell">
  <a class="skip" href="#main">{t('app.skip')}</a>

  <header class="top">
    <strong class="brand">
      <svg class="mark" width="28" height="28" viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true">
        <path d="M16 29V15M16 15C16 9 11 7 6 6M16 15c0-5 5-7 10-8M16 22c-4-1-7-4-9-8M16 22c4-1 7-4 9-8" />
        <circle cx="6" cy="6" r="2" fill="currentColor" />
        <circle cx="26" cy="7" r="2" fill="currentColor" />
        <circle cx="16" cy="29" r="1.6" fill="currentColor" />
      </svg>
      {app.session ? app.title || t('app.name') : t('app.name')}
    </strong>

    <div class="status-bar">
      {#if app.session && !app.words}
        <span class="backup" role="status" data-state={app.backup?.state}>
          <i class="ring" aria-hidden="true"></i>
          {app.backup?.state === 'safe' ? t('backup.safe') : t('backup.pending')}
        </span>
        <button onclick={save}>{t('backup.save')}</button>
        <button onclick={requestClose}>{t('backup.close')}</button>
      {/if}
      <button class="toggle" aria-pressed={app.sober} title={t('skin.sober.hint')} onclick={() => (app.sober = !app.sober)}>{t('skin.sober')}</button>
    </div>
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
  .shell { min-height: 100vh; }
  .skip { position: absolute; left: -999px; }
  .skip:focus { left: 0.5rem; top: 0.5rem; z-index: 10; background: var(--surf); padding: 0.5rem 1rem; }
  .top { display: flex; flex-wrap: wrap; gap: 0.6rem 1rem; align-items: center; justify-content: space-between; padding: 0.8rem 1.2rem; border-bottom: 1px solid var(--line); background: color-mix(in srgb, var(--surf) 80%, transparent); }
  .brand { display: flex; align-items: center; gap: 0.6rem; font: 700 1.2rem/1.2 var(--display); letter-spacing: -0.01em; color: var(--accent); }
  .status-bar { display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: center; }
  .backup { display: inline-flex; align-items: center; gap: 0.5rem; margin-right: 0.3rem; font: 500 0.8125rem/1.2 var(--mono); color: var(--muted); }
  .ring { width: 0.7rem; height: 0.7rem; border-radius: 50%; border: 1.5px solid var(--light); background: conic-gradient(var(--light) 0 50%, transparent 0); }
  .backup[data-state='safe'] { color: var(--ink); }
  .backup[data-state='safe'] .ring { background: var(--light); }
  .toggle { min-height: 2.75rem; font-weight: 500; color: var(--muted); }
  .toggle[aria-pressed='true'] { color: var(--ink); border-color: var(--light); }
  .tabs { display: flex; flex-wrap: wrap; gap: 0.25rem; padding: 0.4rem 1.2rem 0; border-bottom: 1px solid var(--line); }
  .tab { border: 0; border-bottom: 2px solid transparent; border-radius: 0; background: transparent; padding: 0 1rem; font-weight: 500; color: var(--muted); }
  .tab:hover { border-color: transparent; box-shadow: none; color: var(--ink); }
  .tab[aria-current='page'], .tab[aria-current='page']:hover { color: var(--ink); border-bottom-color: var(--accent); }
  .term { font: 400 0.75rem var(--mono); margin-left: 0.25em; }
  main { max-width: 46rem; margin: 0 auto; padding: 1.4rem 1.2rem 3.5rem; }
  .banner { padding: 0.7rem 1rem; margin-bottom: 1rem; border: 1px dashed var(--edge); border-radius: 0.25rem 0.9rem 0.25rem 0.9rem; background: color-mix(in srgb, var(--light) 8%, transparent); }
  .banner p { margin: 0; }
  .volatile { margin: 0 0 0.8rem; }
  .ok { margin: 0 0 0.8rem; }
  @media (max-width: 420px) {
    .top { padding: 0.7rem 0.8rem; gap: 0.5rem 0.6rem; }
    .brand { font-size: 1.05rem; gap: 0.45rem; }
    .toggle { padding: 0.45rem 0.7rem; font-size: 0.85rem; }
    .tabs { padding: 0.3rem 0.4rem 0; }
    .tab { padding: 0 0.7rem; }
    main { padding: 1.1rem 0.9rem 3rem; }
  }
  .closing { padding: 0.9rem 1rem; margin-bottom: 1rem; border: 1px solid var(--accent); border-radius: 0.25rem 1rem 0.25rem 1rem; background: var(--surf); }
</style>
