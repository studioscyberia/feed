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

  // El color de la persona viste su propia app (D44, D120). Las variables van sobre <html> para que el fondo de toda
  // la página, y no solo el de `.shell`, siga a la piel; `data-skin` enciende o apaga las placas, las venas y los brillos.
  const cssVars = {
    ground: '--ground', surf: '--surf', line: '--line', edge: '--edge', ink: '--ink', muted: '--muted',
    accent: '--accent', light: '--light', cell: '--cell', onAccent: '--on-accent', danger: '--danger',
  } as const;
  $effect(() => {
    const root = document.documentElement;
    for (const [key, name] of Object.entries(cssVars)) root.style.setProperty(name, app.skin[key as keyof typeof cssVars]);
    root.dataset.skin = app.sober ? 'sober' : 'micelio';
    // La disposición de la pantalla: «consola» (carril lateral en pantallas anchas) o «cristal» (una columna).
    root.dataset.vista ??= 'consola';
  });
</script>

<svelte:head>
  <title>{t('app.name')}</title>
</svelte:head>

<div class="shell">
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
      <strong class="brand">
        <svg class="logo" viewBox="0 0 32 32" aria-hidden="true" focusable="false">
          <path d="M16 29V17M16 17C16 12 10 11 7 5M16 17c0-5 6-6 9-12M16 21c-4 0-6-2-8-5" />
          <circle cx="7" cy="5" r="2.2" /><circle cx="25" cy="5" r="2.2" /><circle cx="8" cy="16" r="1.8" />
          <circle class="cell" cx="16" cy="17" r="2.4" />
        </svg>
        {t('app.name')}
      </strong>
      {#if app.session}
        <p class="hint" role="status">
          {app.persistent ? t(inTauri ? 'app.autosave.local' : 'app.autosave.browser') : t('app.autosave.volatile')}
        </p>
      {/if}
      <button type="button" class="calm" aria-pressed={app.sober} title={t('skin.sober.hint')} onclick={() => (app.sober = !app.sober)}>
        {t('skin.sober')}
      </button>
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
  .shell { min-height: 100vh; color: var(--ink); }
  .skip { position: absolute; left: -999px; }
  .skip:focus { left: 0.5rem; top: 0.5rem; z-index: 10; background: var(--ground); padding: 0.5rem 1rem; }
  .top {
    position: relative;
    display: flex; flex-wrap: wrap; gap: 0.5rem 1rem; align-items: center; justify-content: space-between;
    padding: 0.75rem 1rem;
    border-bottom: 1px solid var(--line);
    background: color-mix(in srgb, var(--ground) 86%, transparent);
  }
  /* La franja de pistas bajo la cabecera: un adorno que se apaga con --orn. */
  .top::after {
    content: ''; position: absolute; left: 0; right: 0; bottom: -8px; height: 14px; pointer-events: none;
    background: linear-gradient(90deg, var(--accent), var(--light) 50%, var(--accent));
    opacity: calc(0.75 * var(--orn));
    -webkit-mask: url('./skin/banda.svg') 0 0 / 160px 14px repeat-x;
    mask: url('./skin/banda.svg') 0 0 / 160px 14px repeat-x;
  }
  .brand { display: inline-flex; align-items: center; gap: 0.55rem; font: 700 1.25rem var(--display); color: var(--accent); letter-spacing: -0.01em; }
  .logo { width: 1.7rem; height: 1.7rem; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
  .logo circle { fill: var(--ground); }
  .logo .cell { fill: var(--cell); stroke: var(--cell); }
  .top .hint { flex: 1 1 14rem; margin: 0; }
  .calm { min-height: 2.5rem; padding: 0.3rem 0.9rem; font-size: 0.85rem; }
  .calm[aria-pressed='true'] { background: var(--ink); color: var(--ground); border-color: var(--ink); }
  main { max-width: 46rem; margin: 0 auto; padding: 1.6rem 1rem 4rem; }
  @media (max-width: 520px) {
    .top { display: grid; grid-template-columns: 1fr auto; gap: 0.4rem 0.75rem; padding: 0.6rem 0.75rem; }
    .top .hint { grid-column: 1 / -1; order: 3; font-size: 0.75rem; }
    main { padding: 1.2rem 0.75rem 3rem; }
  }
</style>
