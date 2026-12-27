<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import { app, inTauri, type Estilo, type Textura, type Vidrio, type Vista } from './state.svelte';
  import Feed from './Feed.svelte';
  import SyncPanel from './SyncPanel.svelte';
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
    // Los mandos de la piel (D121): cada uno es un atributo de <html> y el CSS decide qué hace con él.
    // En modo sobrio ningún estilo se pinta: el valor «sobrio» no coincide con ninguna regla de estilo.
    root.dataset.estilo = app.sober ? 'sobrio' : app.estilo;
    root.dataset.vidrio = app.vidrio;
    root.dataset.textura = app.textura;
    root.dataset.vista = app.vista;
  });

  // Los mandos del panel «Piel»: cada grupo es un mando con sus opciones. Las claves van escritas a mano para que
  // la prueba de textos compruebe que existen todas.
  const mandos = $derived([
    {
      name: t('skin.estilo'),
      options: [
        { id: 'soplado', label: t('skin.estilo.soplado'), hint: t('skin.estilo.soplado.hint') },
        { id: 'bordado', label: t('skin.estilo.bordado'), hint: t('skin.estilo.bordado.hint') },
        { id: 'facetado', label: t('skin.estilo.facetado'), hint: t('skin.estilo.facetado.hint') },
      ],
      current: app.estilo as string,
      set: (id: string) => (app.estilo = id as Estilo),
    },
    {
      name: t('skin.vidrio'),
      options: [
        { id: 'solido', label: t('skin.vidrio.solido'), hint: '' },
        { id: 'medio', label: t('skin.vidrio.medio'), hint: '' },
        { id: 'claro', label: t('skin.vidrio.claro'), hint: '' },
      ],
      current: app.vidrio as string,
      set: (id: string) => (app.vidrio = id as Vidrio),
    },
    {
      name: t('skin.textura'),
      options: [
        { id: 'viva', label: t('skin.textura.viva'), hint: '' },
        { id: 'tenue', label: t('skin.textura.tenue'), hint: '' },
      ],
      current: app.textura as string,
      set: (id: string) => (app.textura = id as Textura),
    },
    {
      name: t('skin.vista'),
      options: [
        { id: 'carril', label: t('skin.vista.carril'), hint: '' },
        { id: 'columna', label: t('skin.vista.columna'), hint: '' },
      ],
      current: app.vista as string,
      set: (id: string) => (app.vista = id as Vista),
    },
  ]);

  let panelOpen = $state(false);
  let syncOpen = $state(false);
  // Un panel a la vez: abrir uno cierra el otro.
  $effect(() => { if (syncOpen) untrack(() => (panelOpen = false)); });
  $effect(() => { if (panelOpen) untrack(() => (syncOpen = false)); });
</script>

<svelte:head>
  <title>{t('app.name')}</title>
</svelte:head>

<svelte:window onkeydown={(event) => { if (event.key === 'Escape') panelOpen = syncOpen = false; }} />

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
      <div class="tools">
        {#if app.session}
          <details class="piel" bind:open={syncOpen}>
            <summary>{t('sync.panel')}</summary>
            <div class="piel-panel rz-pane"><SyncPanel /></div>
          </details>
        {/if}
        <details class="piel" bind:open={panelOpen}>
          <summary>{t('skin.panel')}</summary>
          <div class="piel-panel rz-pane">
            <p class="hint">{t('skin.panel.hint')}</p>
            {#each mandos as mando (mando.name)}
              <fieldset class="mando">
                <legend>{mando.name}</legend>
                <div class="row rz-mode" role="group" aria-label={mando.name}>
                  {#each mando.options as option (option.id)}
                    <button type="button" aria-pressed={mando.current === option.id} onclick={() => mando.set(option.id)}>
                      {option.label}
                    </button>
                  {/each}
                </div>
                {#each mando.options as option (option.id)}
                  {#if option.hint && mando.current === option.id}<p class="hint">{option.hint}</p>{/if}
                {/each}
              </fieldset>
            {/each}
          </div>
        </details>
        <button type="button" class="calm" aria-pressed={app.sober} title={t('skin.sober.hint')} onclick={() => (app.sober = !app.sober)}>
          {t('skin.sober')}
        </button>
      </div>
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
  .tools { display: flex; gap: 0.5rem; align-items: center; }
  .calm, .piel > summary { min-height: 2.5rem; padding: 0.3rem 0.9rem; font-size: 0.85rem; }
  .piel { position: relative; }
  .piel > summary {
    display: inline-flex; align-items: center; cursor: pointer; list-style: none;
    font: 600 0.85rem var(--display); color: var(--ink);
    border: 1px solid var(--edge); border-radius: 0.25rem 0.9rem; background: color-mix(in srgb, var(--ground) 45%, var(--surf));
  }
  .piel > summary::-webkit-details-marker { display: none; }
  .piel[open] > summary, .piel > summary:hover { border-color: var(--accent); }
  .piel-panel { position: absolute; right: 0; top: calc(100% + 0.6rem); z-index: 20; width: min(23rem, calc(100vw - 1.5rem)); display: grid; gap: 0.7rem; }
  .piel-panel .hint { margin: 0; }
  .mando { border: 0; margin: 0; padding: 0; min-width: 0; display: grid; gap: 0.35rem; }
  .mando legend { padding: 0; font: 600 0.8rem var(--mono); letter-spacing: 0.04em; text-transform: uppercase; color: var(--muted); }
  .calm[aria-pressed='true'] { background: var(--ink); color: var(--ground); border-color: var(--ink); }
  main { max-width: 46rem; margin: 0 auto; padding: 1.6rem 1rem 4rem; }
  @media (max-width: 520px) {
    .top { display: grid; grid-template-columns: 1fr auto; gap: 0.4rem 0.75rem; padding: 0.6rem 0.75rem; }
    .top .hint { grid-column: 1 / -1; order: 3; font-size: 0.75rem; }
    /* El panel de la piel se ancla a la cabecera entera y ocupa el ancho de la pantalla. */
    .piel { position: static; }
    .piel-panel { left: 0.75rem; right: 0.75rem; width: auto; top: calc(100% + 0.5rem); }
    main { padding: 1.2rem 0.75rem 3rem; }
  }
</style>
