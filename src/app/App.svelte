<script lang="ts">
  import { onMount } from 'svelte';
  import { app, inTauri } from './state.svelte';
  import Feed from './Feed.svelte';
  import { t } from './i18n';

  onMount(() => {
    void app.start();
    if (inTauri) return;
    const warn = (event: BeforeUnloadEvent) => {
      if (app.backup?.state === 'pending') {
        event.preventDefault();
        event.returnValue = true;
      }
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  });

  const style = $derived(`--ground:${app.colors.ground};--ink:${app.colors.ink};--accent:${app.colors.accent};--muted:${app.colors.muted}`);
</script>

<svelte:head>
  <title>{t('app.name')}</title>
</svelte:head>

<div class="shell" {style}>
  {#if app.blocked}
    <main id="main" tabindex="-1">
      <div role="alert">
        <h1>{t('app.name')}</h1>
        <p class="error">{app.blocked}</p>
      </div>
    </main>
  {:else}
    <a class="skip" href="#main">{t('app.skip')}</a>

    <header class="top">
      <strong class="brand">{t('app.name')}</strong>
      {#if app.session}
        <p class="hint" role="status">
          {app.persistent ? t(inTauri ? 'app.autosave.local' : 'app.autosave.browser') : t('app.autosave.volatile')}
        </p>
      {/if}
    </header>

    <main id="main" tabindex="-1">
      {#if app.startupError}<p class="error" role="alert">{app.startupError}</p>{/if}
      {#if app.profileNotice}<p class="error" role="alert">{app.profileNotice}</p>{/if}
      {#if app.autosaveError}<p class="error" role="alert">{app.autosaveError}</p>{/if}
      {#if app.session}<Feed />{/if}
    </main>
  {/if}
</div>

<style>
  .shell { min-height: 100vh; background: var(--ground); color: var(--ink); }
  .skip { position: absolute; left: -999px; }
  .skip:focus { left: 0.5rem; top: 0.5rem; z-index: 10; background: var(--ground); padding: 0.5rem 1rem; }
  .top { display: flex; flex-wrap: wrap; gap: 0.6rem 1rem; align-items: center; justify-content: space-between; padding: 0.8rem 1rem; border-bottom: 2px solid var(--muted); }
  .brand { font: 700 1.2rem var(--display); color: var(--accent); }
  main { max-width: 46rem; margin: 0 auto; padding: 1.2rem 1rem 3rem; }
</style>
