<script lang="ts">
  import { tick, untrack } from 'svelte';
  import { app, inTauri, nowIso, renderer, transport, type FeedMode } from './state.svelte';
  import { addRecipeSource, addSource, buildEdition, buildFeedList, forgetEphemeral, InvalidUrlError, previewEphemeral, refresh, removeSource, retainItem, setSourceEphemeral, setSourceReading, sourceStates, type EditionView } from '../profile/operations';
  import { readsWithBrowser } from '../collector/collector';
  import { DEFAULT_EPHEMERAL, MAX_FORGET_HOURS, MAX_GAP_MINUTES, termsFromText } from '../collector/ephemeral';
  import { RecipeError } from '../collector/recipe';
  import { refKey } from '../feed/fold';
  import { createListLoadState, MAX_LIST_LIMIT, nextEntryFocus, truncateSourceTitle } from '../feed/list';
  import type { EphemeralPolicy, Entry, ExtensionOffer, ExtensionOfferResult, NodeBase, NodeId, SedimentItem, SourceNode, Store, Transport } from '../contracts';
  import { sameAddress } from '../bridge/protocol';
  import { seededTransport } from '../bridge/seeded-transport';
  import { listenForExtension } from './extension-listener';
  import { listenForDesktopOffers } from './desktop-offer';
  import WhyLine from './WhyLine.svelte';
  import { t } from './i18n';
  import { removalWarning } from './remove-source';
  import { formatDuration, timeAgo } from './time';

  const PAGE_SIZE = 30;
  const loading = createListLoadState(PAGE_SIZE);
  type FeedList = Awaited<ReturnType<typeof buildFeedList>>;
  let url = $state('');
  let name = $state('');
  // Lo que la extensión ofreció (ADR 0029): la dirección va al formulario y el HTML espera a que la persona agregue.
  let offer = $state.raw<Extract<ExtensionOffer, { type: 'site' }> | null>(null);
  let recipeText = $state('');
  let busyAction = $state<'collect' | 'remove' | null>(null);
  const busy = $derived(busyAction !== null);
  let message = $state<string | null>(null);
  let problem = $state<string | null>(null);
  let seed = $state(newSeed());
  let view = $state.raw<EditionView | null>(null);
  let list = $state.raw<FeedList | null>(null);
  let sourceId = $state<NodeId | undefined>();
  let listSection: HTMLElement | undefined = $state();
  let loadProblem = $state<string | null>(null);
  let states = $state.raw<Awaited<ReturnType<typeof sourceStates>>>([]);
  let confirmingSourceId = $state<NodeId | undefined>();
  let cancelRemovalButton = $state<HTMLButtonElement>();
  let sourcesTitle = $state<HTMLHeadingElement>();
  let retained = $state<string | null>(null);
  let now = $state(new Date());
  // El panel de una fuente efímera (D124): lo que la persona va escribiendo, antes de guardarlo.
  let editingId = $state<NodeId | undefined>();
  let draft = $state({ on: false, hours: DEFAULT_EPHEMERAL.forgetAfterHours, replace: false, gap: DEFAULT_EPHEMERAL.minGapMinutes, exclude: '', include: '' });
  let preview = $state<{ total: number; gone: number } | null>(null);
  let ephemeralTrigger: HTMLButtonElement | undefined;

  function newSeed(): string {
    return crypto.getRandomValues(new Uint32Array(2)).join('-');
  }

  const listKey = (item: SedimentItem) => refKey({ layer: 'sediment', source: item.source, key: item.key });

  async function readList(store: Parameters<typeof buildFeedList>[0], limit: number, selected?: NodeId): Promise<FeedList> {
    const opts = { now: new Date(), ...(selected ? { sourceIds: [selected] } : {}) };
    let page = await buildFeedList(store, { ...opts, offset: 0, limit });
    if (limit <= MAX_LIST_LIMIT || !page.hasMore) return page;

    // Conserva el tramo visible completo aunque haga falta leerlo en varias páginas.
    const entries = new Map(page.entries.map((item) => [listKey(item), item]));
    let offset = page.entries.length;
    while (page.hasMore && entries.size < limit) {
      page = await buildFeedList(store, { ...opts, offset, limit: limit - entries.size });
      if (page.entries.length === 0) break;
      for (const item of page.entries) {
        const key = listKey(item);
        if (!entries.has(key)) entries.set(key, item);
      }
      offset += page.entries.length;
    }
    return { ...page, entries: [...entries.values()] };
  }

  function focusListHeading() {
    listSection?.querySelector<HTMLElement>('#list-title')?.focus();
  }

  async function load(store = app.session?.store, visibleCount?: number): Promise<Awaited<ReturnType<typeof sourceStates>> | undefined> {
    if (!store) return;
    const request = loading.start(visibleCount);
    if (!request) return;
    loadProblem = null;
    const mode = app.feedMode;
    const isCurrent = () => store === app.session?.store && mode === app.feedMode && loading.isLatest(request);
    try {
      const [nextStates, nextView] = await Promise.all([
        sourceStates(store),
        mode === 'list' ? readList(store, request.limit, sourceId) : buildEdition(store, seed, nowIso()),
      ]);
      if (!loading.finish(request, isCurrent()) || !isCurrent()) return;
      states = nextStates;
      if ('entries' in nextView) {
        const active = document.activeElement;
        if (sourceId && !nextView.sources.has(sourceId)) {
          if (listSection?.contains(active) && active?.matches('button[aria-pressed="true"]')) focusListHeading();
          return selectSource();
        }
        const previous = list?.entries ?? [];
        list = nextView;
        if (active && listSection?.contains(active)) {
          const key = active.closest('li.entry')?.querySelector<HTMLElement>('[data-fk]')?.dataset.fk;
          const fromMore = active.matches('.show-more') && (visibleCount !== undefined || !nextView.hasMore);
          const current = nextView.entries.map(listKey);
          const focusEntry = fromMore || (key !== undefined && !current.includes(key));
          await tick();
          if (isCurrent() && (document.activeElement === active || document.activeElement === document.body)) {
            if (focusEntry) {
              const target = nextEntryFocus(previous.map(listKey), current, key);
              const title = listSection?.querySelectorAll<HTMLElement>('[data-fk]');
              const nextTitle = Array.from(title ?? []).find((heading) => heading.dataset.fk === target);
              if (nextTitle) nextTitle.focus();
              else focusListHeading();
            } else if (!active.isConnected) {
              focusListHeading();
            }
          }
        }
      } else {
        view = nextView;
      }
      return nextStates;
    } catch (err) {
      if (loading.finish(request, false) && isCurrent()) {
        loadProblem = mode === 'list'
          ? t('feed.list.load.error')
          : t('error.unexpected', { detail: err instanceof Error ? err.message : String(err) });
      }
    }
  }

  $effect(() => {
    const store = app.session?.store;
    if (store) untrack(() => { void load(store); });
  });

  $effect(() => {
    const timer = setInterval(() => { now = new Date(); }, 60_000);
    return () => clearInterval(timer);
  });

  const sourceTitle = (id: string): string => {
    const sources = app.feedMode === 'list' ? list?.sources : view?.sources;
    return sources?.get(id as NodeId)?.title ?? '?';
  };
  const itemOf = (e: Entry): SedimentItem | undefined => (e.ref.layer === 'sediment' ? view?.items.get(refKey(e.ref)) : undefined);
  const ownOf = (e: Entry): NodeBase | undefined => (e.ref.layer === 'territory' ? view?.territory.get(e.ref.id) : undefined);
  const ownTitle = (n: NodeBase): string => {
    const r = n as unknown as { title?: string; excerpt?: string };
    return r.title ?? r.excerpt?.slice(0, 80) ?? '';
  };
  const lensEntries = $derived(view?.edition.blocks.flatMap((b) => (b.kind === 'lens' ? b.entries : [])) ?? []);
  const activeSources = $derived(states.filter(({ source }) => !source.paused));
  const when = (iso?: string) => (iso ? new Date(iso).toLocaleString('es') : '');

  function selectMode(mode: FeedMode, button: HTMLButtonElement) {
    button.focus();
    if (mode === app.feedMode) {
      if (mode === 'list' && loadProblem) void load();
      return;
    }
    app.feedMode = mode;
    retained = null;
    void load();
  }

  function selectSource(id?: NodeId, button?: HTMLButtonElement) {
    button?.focus();
    if (id === sourceId) return loadProblem ? load() : undefined;
    sourceId = id;
    loading.reset();
    list = null;
    return load();
  }

  function showMore(event: MouseEvent & { currentTarget: HTMLButtonElement }) {
    if (!list?.hasMore) return;
    event.currentTarget.focus();
    // Se vuelve a leer el tramo visible completo para que una baja no desplace un ítem fuera de la lista.
    void load(undefined, list.entries.length);
  }

  function receiveOffer(next: ExtensionOffer): ExtensionOfferResult {
    if (busy) return { type: 'rejected', reason: 'busy' };
    problem = null;
    if (next.type === 'recipe') {
      // Una receta se pone en su formulario tal cual, para que la persona la lea y decida.
      recipeText = next.recipe;
      message = t('feed.extension.recipe', { host: new URL((JSON.parse(next.recipe) as { pagina: string }).pagina).host });
      return { type: 'received' };
    }
    offer = next;
    url = next.url;
    name = '';
    message = t('feed.extension.offer', { host: new URL(next.url).host });
    return { type: 'received' };
  }

  // Mientras esta pantalla está abierta, la extensión puede ofrecerle un sitio: por el puente de la pestaña en la web
  // y por la puerta local de la app en escritorio (D123). Nada se agrega sin que la persona lo pulse.
  $effect(() => (inTauri ? listenForDesktopOffers(receiveOffer) : listenForExtension(receiveOffer)));

  function submit(e?: SubmitEvent, demo = false) {
    e?.preventDefault();
    const address = demo ? location.origin + '/demo-feed.xml' : url;
    // Si la persona no tocó la dirección ofrecida, la primera lectura usa la página tal como la vio su navegador.
    const seeded = !demo && offer && sameAddress(address, offer.url) ? offer : null;
    return addAndRefresh(
      (store) => addSource(store, address, nowIso(), demo ? undefined : name),
      () => { url = name = ''; offer = null; },
      seeded ? seededTransport(transport, seeded) : transport,
    );
  }

  function submitRecipe(e: SubmitEvent) {
    e.preventDefault();
    return addAndRefresh((store) => addRecipeSource(store, recipeText, nowIso()), () => { recipeText = ''; });
  }

  async function addAndRefresh(save: (store: Store) => Promise<SourceNode>, clear: () => void, via: Transport = transport) {
    const s = app.session;
    if (!s || busy) return;
    message = problem = null;
    busyAction = 'collect';
    try {
      const source = await save(s.store);
      const report = await refresh(s.store, via, nowIso(), [source.id], renderer);
      const r = report.sources.find((x) => x.source === source.id);
      if (r?.error) problem = t('feed.add.failed', { detail: r.error.detail });
      else if (!r?.duplicateOf) message = t('feed.add.ok', { count: r?.newItems ?? 0 });
      clear();
      app.bump();
      const sources = await load(s.store);
      if (r?.duplicateOf) message = sources?.some(({ source }) => source.id === r.source) ? t('feed.duplicate.kept') : t('feed.add.duplicate');
      // La persona debe saber que no hay feed: las entradas salen de leer la página, y eso puede fallar de otra manera.
      else if (!r?.error && sources?.some(({ source }) => source.id === r?.source && source.connector === 'page-auto')) message += ` ${t('feed.page.read')}`;
    } catch (err) {
      if (err instanceof RecipeError) problem = err.message;
      else if (err instanceof InvalidUrlError) problem = t('feed.add.invalid');
      else problem = t('error.unexpected', { detail: err instanceof Error ? err.message : String(err) });
    } finally {
      busyAction = null;
    }
  }

  /** Lo que se dice de las fuentes efímeras tras una lectura: las que esperan su turno y lo que se olvidó. */
  function ephemeralNotes(report: Awaited<ReturnType<typeof refresh>>): string {
    const waiting = report.sources.filter((x) => x.skipped === 'not-due' && x.waitMinutes !== undefined);
    const notes = waiting.map((x) => t('feed.ephemeral.wait', { source: titleOf(x.source), minutes: x.waitMinutes! }));
    if (report.forgotten) notes.push(t('feed.ephemeral.forgotten', { count: report.forgotten }));
    return notes.length ? ` ${notes.join(' ')}` : '';
  }
  const titleOf = (id: NodeId): string => states.find(({ source }) => source.id === id)?.source.title ?? '?';

  async function refreshAll() {
    const s = app.session;
    if (!s) return;
    message = problem = null;
    busyAction = 'collect';
    try {
      const report = await refresh(s.store, transport, nowIso(), undefined, renderer);
      message = t('feed.refresh.done', { count: report.sources.reduce((n, x) => n + x.newItems, 0) });
      const cut = report.sources.filter((x) => x.skipped === 'budget').length;
      if (cut) message += ` ${t('feed.refresh.cut', { count: cut })}`;
      message += ephemeralNotes(report);
      app.bump();
      const sources = await load(s.store);
      const duplicates = report.sources.filter((r) => r.duplicateOf);
      if (duplicates.some((r) => sources?.some(({ source }) => source.id === r.source))) message += ` ${t('feed.duplicate.kept')}`;
      if (duplicates.some((r) => !sources?.some(({ source }) => source.id === r.source))) message += ` ${t('feed.add.duplicate')}`;
    } finally {
      busyAction = null;
    }
  }

  /** Cambia una fuente de página entre leerse con el navegador (por la extensión) y descargarse como siempre. */
  async function toggleReading(source: SourceNode) {
    const s = app.session;
    if (!s || busy) return;
    message = problem = null;
    const browser = !readsWithBrowser(source);
    busyAction = 'collect';
    try {
      await setSourceReading(s.store, source.id, browser, nowIso());
      if (browser) {
        // Se prueba enseguida: si la extensión no contesta o falta el permiso, se dice ahora y no en la próxima actualización.
        const report = await refresh(s.store, transport, nowIso(), [source.id], renderer);
        const r = report.sources.find((x) => x.source === source.id);
        if (r?.error) problem = t('feed.add.failed', { detail: r.error.detail });
        else if (r?.skipped === 'not-due') message = ephemeralNotes(report).trim();
        else message = t('feed.render.enabled', { source: source.title, count: r?.newItems ?? 0 });
      } else {
        message = t('feed.render.disabled', { source: source.title });
      }
      app.bump();
      await load(s.store);
    } catch (err) {
      problem = t('error.unexpected', { detail: err instanceof Error ? err.message : String(err) });
    } finally {
      busyAction = null;
    }
  }

  function openEphemeral(source: SourceNode, button: HTMLButtonElement) {
    const policy = source.ephemeral ?? DEFAULT_EPHEMERAL;
    draft = {
      on: source.ephemeral !== undefined,
      hours: policy.forgetAfterHours,
      replace: policy.replaceOnRead === true,
      gap: policy.minGapMinutes,
      exclude: (policy.exclude ?? []).join('\n'),
      include: (policy.include ?? []).join('\n'),
    };
    ephemeralTrigger = button;
    confirmingSourceId = undefined;
    editingId = source.id;
  }

  async function closeEphemeral() {
    editingId = undefined;
    await tick();
    ephemeralTrigger?.focus();
  }

  const draftPolicy = (): Partial<EphemeralPolicy> => ({
    forgetAfterHours: Number(draft.hours),
    minGapMinutes: Number(draft.gap),
    replaceOnRead: draft.replace,
    exclude: termsFromText(draft.exclude),
    include: termsFromText(draft.include),
  });

  // Antes de guardar, la consecuencia (D110): cuántas de las entradas de ahora se irían con estos ajustes.
  $effect(() => {
    const store = app.session?.store;
    const id = editingId;
    if (!store || !id || !draft.on) {
      preview = null;
      return;
    }
    const policy = draftPolicy();
    let stale = false;
    previewEphemeral(store, id, policy, nowIso()).then((result) => { if (!stale) preview = result; }, () => { if (!stale) preview = null; });
    return () => { stale = true; };
  });

  async function saveEphemeral(event: SubmitEvent, source: SourceNode) {
    event.preventDefault();
    const s = app.session;
    if (!s || busy) return;
    message = problem = null;
    busyAction = 'collect';
    try {
      await setSourceEphemeral(s.store, source.id, draft.on ? draftPolicy() : null, nowIso());
      // Lo que los ajustes nuevos dejan fuera se borra ya, no en la próxima lectura.
      if (draft.on) await forgetEphemeral(s.store, nowIso());
      message = t(draft.on ? 'feed.ephemeral.saved' : 'feed.ephemeral.off', { source: source.title });
      app.bump();
      await closeEphemeral();
      await load(s.store);
    } catch (err) {
      problem = t('feed.ephemeral.error', { detail: err instanceof Error ? err.message : String(err) });
    } finally {
      busyAction = null;
    }
  }

  const rulesOf = (read: NonNullable<(typeof states)[number]['lastRead']>): string => [
    ...Object.entries(read.byRule ?? {}).map(([rule, count]) => `«${rule}» ${count}`),
    ...(read.outsideInclude ? [t('feed.ephemeral.read.outside', { count: read.outsideInclude })] : []),
  ].join(', ');

  async function askToRemove(id: NodeId) {
    editingId = undefined;
    confirmingSourceId = id;
    await tick();
    cancelRemovalButton?.focus();
  }

  async function cancelRemoval(button: HTMLButtonElement) {
    const row = button.closest('li');
    confirmingSourceId = undefined;
    await tick();
    row?.querySelector('button')?.focus();
  }

  async function confirmRemoval(source: SourceNode) {
    const s = app.session;
    if (!s || busy) return;
    message = problem = null;
    busyAction = 'remove';
    try {
      await removeSource(s.store, source.id);
      confirmingSourceId = undefined;
      if (sourceId === source.id) {
        sourceId = undefined;
        loading.reset();
      }
      states = states.filter((entry) => entry.source.id !== source.id);
      app.bump();
      await load(s.store);
      message = t('feed.sources.remove.done', { source: source.title });
      await tick();
      sourcesTitle?.focus();
    } catch (err) {
      problem = t('error.unexpected', { detail: err instanceof Error ? err.message : String(err) });
    } finally {
      busyAction = null;
      if (confirmingSourceId === source.id) {
        await tick();
        cancelRemovalButton?.focus();
      }
    }
  }

  async function retain(item: SedimentItem, button: HTMLButtonElement) {
    if (app.feedMode === 'list') button.focus();
    const s = app.session;
    if (!s) return;
    retained = null;
    await retainItem(s.store, item, nowIso());
    retained = app.feedMode === 'list' ? t('feed.list.retained') : t('feed.entry.retained');
    app.bump();
    await load();
  }

  async function anotherEdition() {
    seed = newSeed();
    retained = null;
    await load();
  }
</script>

{#snippet card(item: SedimentItem, route?: Entry['why']['route'], key?: string)}
  {@const thumbnail = item.media?.find((media) => media.mediaType?.startsWith('image/') && media.url.startsWith('https://'))}
  {@const date = app.feedMode === 'list' && Number.isNaN(Date.parse(item.published ?? '')) ? item.retrieved : item.published}
  {@const age = date ? timeAgo(date, now) : ''}
  {@const seconds = item.extra?.durationSeconds}
  {@const duration = typeof seconds === 'number' ? formatDuration(seconds) : ''}
  <li class="entry rz-board" class:illustrated={thumbnail}>
    <span class="rz-glass" aria-hidden="true"></span>
    <span class="rz-tag" aria-hidden="true"></span>
    {#if thumbnail}
      <!-- Amenaza 12: el servidor de la imagen ve la IP al cargarla.
           La carga diferida espera a que se acerque a la vista y no-referrer omite la página de origen. -->
      <span class="rz-view"><img class="thumbnail" src={thumbnail.url} alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" /></span>
    {/if}
    <div class="entry-content">
      {#if key === undefined}
        <h3>{item.title}</h3>
      {:else}
        <h3 tabindex="-1" data-fk={key}>{item.title}</h3>
      {/if}
      <p class="meta">
        {#if key !== undefined}
          {t('feed.list.from')} <bdi>{sourceTitle(item.source)}</bdi>
        {:else}
          {t('feed.entry.from', { source: sourceTitle(item.source) })}
        {/if}
        {#if date && age} · <time datetime={date} title={when(date)}>{age}</time>{/if}
        {#if duration}{` · ${t('feed.entry.duration', { duration })}`}{/if}
        {item.author ? ` · ${item.author}` : ''}
      </p>
      {#if item.summary}<p>{item.summary}</p>{/if}
      {#if route}<WhyLine {route} {sourceTitle} />{/if}
      <div class="row">
        <button class="primary" title={t('feed.entry.retain.hint')} onclick={(event) => retain(item, event.currentTarget)}>{t('feed.entry.retain')}</button>
        {#if item.url}
          <a class="button" href={item.url} target="_blank" rel="noopener noreferrer">{app.feedMode === 'list' ? t('feed.list.open') : t('feed.entry.open')}</a>
        {/if}
      </div>
    </div>
  </li>
{/snippet}

<section aria-labelledby="feed-title" class="stack rz-page">
  <div class="rz-hero" aria-hidden="true"></div>
  <h1 id="feed-title">{t('feed.title')}</h1>

  <div class="rz-shell">
  <div class="rz-rail">
  <details class="panel rz-pane" open={states.length === 0 || offer !== null || recipeText !== ''}>
    <summary>{t('feed.add.title')}</summary>
    <form onsubmit={submit} class="stack">
      <div class="field">
        <label for="src-url">{t('feed.add.url')}</label>
        <input id="src-url" type="text" inputmode="url" bind:value={url} placeholder="https://" autocomplete="off" aria-describedby="src-hint" required />
        <p id="src-hint" class="hint">{t('feed.add.url.hint')}</p>
      </div>
      <div class="field">
        <label for="src-name">{t('feed.add.name')}</label>
        <input id="src-name" type="text" bind:value={name} autocomplete="off" maxlength="80" />
      </div>
      <div class="row">
        <button class="primary" type="submit" disabled={busy}>{t('feed.add.submit')}</button>
        {#if !inTauri}
          <button type="button" disabled={busy} onclick={() => submit(undefined, true)}>{t('feed.add.demo')}</button>
        {/if}
      </div>
    </form>
    <details open={recipeText !== ''}>
      <summary>{t('feed.recipe.paste')}</summary>
      <form onsubmit={submitRecipe} class="stack">
        <div class="field">
          <label for="src-recipe">{t('feed.recipe.json')}</label>
          <textarea id="src-recipe" bind:value={recipeText} rows="8" spellcheck={false} required></textarea>
        </div>
        <div class="row">
          <button class="primary" type="submit" disabled={busy}>{t('feed.recipe.submit')}</button>
        </div>
      </form>
    </details>
  </details>

  <div role="status" aria-live="polite">
    {#if busyAction === 'collect'}<p class="hint">{t('feed.add.busy')}</p>{/if}
    {#if message}<p class="ok">{message}</p>{/if}
    {#if problem}<p class="error" role="alert">{problem}</p>{/if}
  </div>

  <section aria-labelledby="sources-title" class="rz-pane">
    <div class="row between">
      <h2 id="sources-title" tabindex="-1" bind:this={sourcesTitle}>{t('feed.sources.title')}</h2>
      {#if states.length}<button disabled={busy} onclick={refreshAll}>{busyAction === 'collect' ? t('feed.refresh.busy') : t('feed.refresh')}</button>{/if}
    </div>
    {#if states.length === 0}
      <p class="hint">{t('feed.sources.empty')}</p>
    {:else}
      <ul class="plain">
        {#each states as s (s.source.id)}
          <li class="source-row" data-state={s.lastError ? 'error' : s.lastOk ? 'ok' : 'new'}>
            <div class="row between">
              <div>
                <strong id={`source-title-${s.source.id}`}>{s.source.title}</strong>
                <span class="hint">
                  {s.lastError ? t('feed.sources.error', { detail: s.lastError }) : s.lastOk ? t('feed.sources.ok', { when: when(s.lastOk) }) : t('feed.sources.never')}
                  {#if s.source.connector === 'page-auto'}· {t('feed.page.read')}{/if}
                  {#if readsWithBrowser(s.source)}· {t('feed.render.on')}{/if}
                  {#if s.source.ephemeral}· {s.source.ephemeral.replaceOnRead ? t('feed.ephemeral.badge.replace') : t('feed.ephemeral.badge', { hours: s.source.ephemeral.forgetAfterHours })}{/if}
                </span>
              </div>
              {#if confirmingSourceId !== s.source.id}
                <div class="row">
                  {#if s.source.kind === 'page' && !inTauri}
                    <button type="button" disabled={busy} aria-describedby={`source-title-${s.source.id}`} onclick={() => toggleReading(s.source)}>{readsWithBrowser(s.source) ? t('feed.render.disable') : t('feed.render.enable')}</button>
                  {/if}
                  <button type="button" disabled={busy} aria-expanded={editingId === s.source.id} aria-describedby={`source-title-${s.source.id}`} onclick={(event) => (editingId === s.source.id ? closeEphemeral() : openEphemeral(s.source, event.currentTarget))}>{t('feed.ephemeral.open')}</button>
                  <button type="button" disabled={busy} aria-describedby={`source-title-${s.source.id}`} onclick={() => askToRemove(s.source.id)}>{t('feed.sources.remove')}</button>
                </div>
              {/if}
            </div>
            {#if s.lastRead}
              <p class="hint">
                {t('feed.ephemeral.read', { found: s.lastRead.found, known: s.lastRead.known, filtered: s.lastRead.filtered, fresh: s.lastRead.fresh })}
                {#if s.lastRead.filtered > 0 && rulesOf(s.lastRead)}{t('feed.ephemeral.read.rules', { rules: rulesOf(s.lastRead) })}{/if}
              </p>
            {/if}
            {#if editingId === s.source.id}
              <form class="stack ephemeral" onsubmit={(event) => saveEphemeral(event, s.source)} aria-labelledby={`source-title-${s.source.id}`}>
                <p class="hint">{t('feed.ephemeral.intro')}</p>
                <label class="check"><input type="checkbox" bind:checked={draft.on} /> {t('feed.ephemeral.on')}</label>
                {#if draft.on}
                  <div class="field">
                    <label for={`eph-hours-${s.source.id}`}>{t('feed.ephemeral.hours')}</label>
                    <input id={`eph-hours-${s.source.id}`} type="number" min="1" max={MAX_FORGET_HOURS} step="1" bind:value={draft.hours} aria-describedby={`eph-hours-hint-${s.source.id}`} />
                    <p id={`eph-hours-hint-${s.source.id}`} class="hint">{t('feed.ephemeral.hours.hint')}</p>
                  </div>
                  <div class="field">
                    <label class="check"><input type="checkbox" bind:checked={draft.replace} aria-describedby={`eph-replace-hint-${s.source.id}`} /> {t('feed.ephemeral.replace')}</label>
                    <p id={`eph-replace-hint-${s.source.id}`} class="hint">{t('feed.ephemeral.replace.hint')}</p>
                  </div>
                  <div class="field">
                    <label for={`eph-gap-${s.source.id}`}>{t('feed.ephemeral.gap')}</label>
                    <input id={`eph-gap-${s.source.id}`} type="number" min="0" max={MAX_GAP_MINUTES} step="1" bind:value={draft.gap} aria-describedby={`eph-gap-hint-${s.source.id}`} />
                    <p id={`eph-gap-hint-${s.source.id}`} class="hint">{t('feed.ephemeral.gap.hint')}</p>
                  </div>
                  <div class="field">
                    <label for={`eph-exclude-${s.source.id}`}>{t('feed.ephemeral.exclude')}</label>
                    <textarea id={`eph-exclude-${s.source.id}`} rows="4" spellcheck={false} bind:value={draft.exclude} aria-describedby={`eph-exclude-hint-${s.source.id}`}></textarea>
                    <p id={`eph-exclude-hint-${s.source.id}`} class="hint">{t('feed.ephemeral.exclude.hint')}</p>
                  </div>
                  <div class="field">
                    <label for={`eph-include-${s.source.id}`}>{t('feed.ephemeral.include')}</label>
                    <textarea id={`eph-include-${s.source.id}`} rows="3" spellcheck={false} bind:value={draft.include} aria-describedby={`eph-include-hint-${s.source.id}`}></textarea>
                    <p id={`eph-include-hint-${s.source.id}`} class="hint">{t('feed.ephemeral.include.hint')}</p>
                  </div>
                  {#if s.source.kind === 'page' && readsWithBrowser(s.source)}<p class="hint" role="note">{t('feed.ephemeral.risk')}</p>{/if}
                  <p class="hint" role="status">{preview ? (preview.total === 0 ? t('feed.ephemeral.preview.none') : t('feed.ephemeral.preview', { total: preview.total, gone: preview.gone })) : ''}</p>
                {/if}
                <div class="row">
                  <button class="primary" type="submit" disabled={busy}>{t('feed.ephemeral.save')}</button>
                  <button type="button" disabled={busy} onclick={closeEphemeral}>{t('feed.ephemeral.cancel')}</button>
                </div>
              </form>
            {/if}
            {#if confirmingSourceId === s.source.id}
              <p id="remove-source-warning" class="hint">{removalWarning(s.source.title, t)}</p>
              <div class="row">
                <button type="button" disabled={busy} onclick={() => confirmRemoval(s.source)}>{t('feed.sources.remove.confirm')}</button>
                <button type="button" disabled={busy} aria-describedby="remove-source-warning" bind:this={cancelRemovalButton} onclick={(event) => cancelRemoval(event.currentTarget)}>{t('feed.sources.remove.cancel')}</button>
              </div>
            {/if}
          </li>
        {/each}
      </ul>
    {/if}
  </section>

  <div class="row feed-controls rz-mode" role="group" aria-label={t('feed.mode.label')}>
    <button type="button" aria-pressed={app.feedMode === 'list'} onclick={(event) => selectMode('list', event.currentTarget)}>{t('feed.mode.list')}</button>
    <button type="button" aria-pressed={app.feedMode === 'edition'} onclick={(event) => selectMode('edition', event.currentTarget)}>{t('feed.mode.edition')}</button>
  </div>
  </div>

  <div class="rz-stream">
  <section bind:this={listSection} aria-labelledby={app.feedMode === 'list' ? 'list-title' : 'edition-title'}>
    {#if app.feedMode === 'list'}
      <h2 id="list-title" class="visually-hidden" tabindex="-1">{t('feed.mode.list')}</h2>
      {#if activeSources.length}
        <div class="row feed-controls rz-chips" role="group" aria-label={t('feed.sources.title')}>
          <button type="button" aria-pressed={!sourceId} onclick={(event) => selectSource(undefined, event.currentTarget)}>{t('feed.list.all')}</button>
          {#each activeSources as { source } (source.id)}
            <button type="button" aria-pressed={sourceId === source.id} title={source.title} onclick={(event) => selectSource(source.id, event.currentTarget)}>
              <bdi>{truncateSourceTitle(source.title)}</bdi>
            </button>
          {/each}
        </div>
      {/if}
    {:else}
      <div class="row between">
        <h2 id="edition-title">{t('feed.edition.title')}</h2>
        {#if states.length}<button onclick={anotherEdition}>{t('feed.edition.new')}</button>{/if}
      </div>
    {/if}

    <div role="status" aria-live="polite">
      {#if loadProblem}<p class="error" role="alert">{loadProblem}</p>{/if}
      {#if retained}<p class="ok">{retained}</p>{/if}
      {#if app.feedMode === 'list' && list}
        <p class="hint">{t('feed.list.showing', { count: list.entries.length, total: list.total })}</p>
      {/if}
    </div>

    {#if app.feedMode === 'list'}
      {#if list}
        {#if list.entries.length === 0}
          <p class="hint">{states.length === 0 ? t('feed.edition.empty') : t('feed.edition.allretained')}</p>
        {:else}
          <ol class="plain editions rz-trail">
            {#each list.entries as item (listKey(item))}
              {@render card(item, undefined, listKey(item))}
            {/each}
          </ol>
          {#if list.hasMore}
            <button type="button" class="show-more" onclick={showMore}>{t('feed.list.more')}</button>
          {:else if states.some(({ source }) => source.ephemeral)}
            <p class="hint">{t('feed.ephemeral.end')}</p>
          {/if}
        {/if}
      {/if}
    {:else if view}
      {#if lensEntries.length === 0}
        <p class="hint">{states.length === 0 ? t('feed.edition.empty') : t('feed.edition.allretained')}</p>
      {/if}
      <ol class="plain editions rz-trail">
        {#each view.edition.blocks as block}
          {#if block.kind === 'lens'}
            {#each block.entries as entry (refKey(entry.ref))}
              {@const item = itemOf(entry)}
              {#if item}
                {@render card(item, entry.why.route)}
              {/if}
            {/each}
          {:else}
            {@const own = block.with ? ownOf(block.with) : undefined}
            <li class="interval rz-pause" aria-label={t('feed.interval')}>
              <span class="rz-glass" aria-hidden="true"></span>
              <div class="rz-cells" aria-hidden="true"></div>
              <h3>{t('feed.interval')}</h3>
              {#if own && block.with}
                <p>{t('feed.interval.own')} <strong>{ownTitle(own)}</strong></p>
                <WhyLine route={block.with.why.route} />
              {:else}
                <p class="hint">{t('feed.interval.empty')}</p>
              {/if}
            </li>
          {/if}
        {/each}
      </ol>
    {/if}
  </section>
  </div>
  </div>
</section>

<style>
  .feed-controls button { max-width: 100%; overflow-wrap: anywhere; }
  /* El botón activo es un panel en negativo, como los bloques blancos de una placa: tinta clara sobre el fondo oscuro. */
  .feed-controls button[aria-pressed="true"] { background: var(--ink); color: var(--ground); border-color: var(--ink); }
  .source-row { margin-block: 0.5rem; }
  .ephemeral { margin-top: 0.6rem; padding-top: 0.8rem; border-top: 1px solid var(--edge); }
  .check { display: flex; align-items: center; gap: 0.6rem; }
  .check input { width: 1.25rem; height: 1.25rem; flex: none; }
  .show-more { margin-top: 0.8rem; }
  .editions { display: grid; gap: 1.3rem; margin-top: 1rem; }
  .entry { padding: 1.3rem 1.6rem 1.9rem; }
  .illustrated { display: grid; grid-template-columns: minmax(0, 9.5rem) minmax(0, 1fr); gap: 1.3rem; align-items: start; }
  .entry-content { overflow-wrap: anywhere; }
  /* El encapsulado de un chip: marco, relleno y un borde de metal. */
  .thumbnail { display: block; width: 100%; aspect-ratio: 4 / 3; object-fit: cover; border: 1px solid var(--edge); border-radius: 0.3rem; }
  .entry h3 { margin: 0 0 0.3rem; padding-right: 3rem; font: 700 1.25rem/1.2 var(--display); }
  .entry p { margin: 0.4rem 0; }
  .entry-content > p:not(.meta) { line-height: 1.65; }
  .meta { color: var(--muted); font: 400 0.78rem/1.55 var(--mono); letter-spacing: 0.02em; }
  .meta::before { content: '\25C6' / ''; color: var(--accent); margin-right: 0.45rem; font-size: 0.6rem; vertical-align: 0.12em; }
  .interval { padding: 1rem 1.4rem 1.3rem; }
  .interval h3 { margin: 0; font: 600 1rem var(--display); color: var(--light); }
  .interval p { margin-bottom: 0; max-width: 62%; }
  .between { justify-content: space-between; align-items: center; }
  details.panel summary { font: 700 1.05rem var(--display); cursor: pointer; min-height: 1.8rem; display: flex; align-items: center; }
  details.panel { padding: 0.8rem 1.15rem; }
  details.panel summary::after { content: '+'; margin-left: auto; font: 400 1.5rem/1 var(--body); color: var(--accent); }
  details.panel[open] summary::after { content: '\2212'; }
  .source-row .row { align-items: center; }
  .visually-hidden { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
  .ok { color: var(--light); font-weight: 500; }
  @media (max-width: 420px) {
    .illustrated { grid-template-columns: minmax(0, 1fr); }
    .entry { padding: 1.1rem 1.1rem 1.8rem; }
  }
</style>
