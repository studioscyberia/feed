<script lang="ts">
  import { untrack } from 'svelte';
  import { app, nowIso, transport, type FeedMode } from './state.svelte';
  import { addSource, buildEdition, buildFeedList, InvalidUrlError, refresh, retainItem, sourceStates, type EditionView } from '../profile/operations';
  import { refKey } from '../feed/fold';
  import type { Entry, NodeBase, NodeId, SedimentItem } from '../contracts';
  import WhyLine from './WhyLine.svelte';
  import { t } from './i18n';
  import { formatDuration, timeAgo } from './time';

  const PAGE_SIZE = 30;
  let url = $state('');
  let name = $state('');
  let busy = $state(false);
  let message = $state<string | null>(null);
  let problem = $state<string | null>(null);
  let seed = $state(newSeed());
  let view = $state.raw<EditionView | null>(null);
  let list = $state.raw<Awaited<ReturnType<typeof buildFeedList>> | null>(null);
  let sourceId = $state<NodeId | undefined>();
  let limit = $state(PAGE_SIZE);
  let states = $state.raw<Awaited<ReturnType<typeof sourceStates>>>([]);
  let retained = $state<string | null>(null);
  let now = $state(new Date());
  let loadId = 0;

  function newSeed(): string {
    return crypto.getRandomValues(new Uint32Array(2)).join('-');
  }

  async function load(store = app.session?.store): Promise<Awaited<ReturnType<typeof sourceStates>> | undefined> {
    if (!store) return;
    const id = ++loadId;
    const mode = app.feedMode;
    const [nextStates, nextView] = await Promise.all([
      sourceStates(store),
      mode === 'list'
        ? buildFeedList(store, { now: new Date(), offset: 0, limit, ...(sourceId ? { sourceIds: [sourceId] } : {}) })
        : buildEdition(store, seed, nowIso()),
    ]);
    if (id === loadId && store === app.session?.store) {
      states = nextStates;
      if ('entries' in nextView) {
        if (sourceId && !nextView.sources.has(sourceId)) return selectSource();
        list = nextView;
      } else {
        view = nextView;
      }
    }
    return nextStates;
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

  function selectMode(mode: FeedMode) {
    if (mode === app.feedMode) return;
    app.feedMode = mode;
    retained = null;
    void load();
  }

  function selectSource(id?: NodeId) {
    if (id === sourceId) return;
    sourceId = id;
    limit = PAGE_SIZE;
    list = null;
    return load();
  }

  function showMore() {
    if (!list?.hasMore) return;
    const nextLimit = list.entries.length + PAGE_SIZE;
    if (limit === nextLimit) return;
    // Se vuelve a leer el tramo visible completo para que una baja no desplace un ítem fuera de la lista.
    limit = nextLimit;
    void load();
  }

  async function submit(e?: SubmitEvent, demo = false) {
    e?.preventDefault();
    const s = app.session;
    if (!s) return;
    message = problem = null;
    busy = true;
    try {
      const address = demo ? `${location.origin}/demo-feed.xml` : url;
      const source = await addSource(s.store, address, nowIso(), demo ? undefined : name);
      const report = await refresh(s.store, transport, nowIso(), [source.id]);
      const r = report.sources.find((x) => x.source === source.id);
      if (r?.error) problem = t('feed.add.failed', { detail: r.error.detail });
      else if (!r?.duplicateOf) message = t('feed.add.ok', { count: r?.newItems ?? 0 });
      url = name = '';
      app.bump();
      const sources = await load(s.store);
      if (r?.duplicateOf) message = sources?.some(({ source }) => source.id === r.source) ? t('feed.duplicate.kept') : t('feed.add.duplicate');
    } catch (err) {
      problem = err instanceof InvalidUrlError ? t('feed.add.invalid') : t('error.unexpected', { detail: err instanceof Error ? err.message : String(err) });
    } finally {
      busy = false;
    }
  }

  async function refreshAll() {
    const s = app.session;
    if (!s) return;
    message = problem = null;
    busy = true;
    try {
      const report = await refresh(s.store, transport, nowIso());
      message = t('feed.refresh.done', { count: report.sources.reduce((n, x) => n + x.newItems, 0) });
      app.bump();
      const sources = await load(s.store);
      const duplicates = report.sources.filter((r) => r.duplicateOf);
      if (duplicates.some((r) => sources?.some(({ source }) => source.id === r.source))) message += ` ${t('feed.duplicate.kept')}`;
      if (duplicates.some((r) => !sources?.some(({ source }) => source.id === r.source))) message += ` ${t('feed.add.duplicate')}`;
    } finally {
      busy = false;
    }
  }

  async function retain(item: SedimentItem) {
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

{#snippet card(item: SedimentItem, route?: Entry['why']['route'])}
  {@const thumbnail = item.media?.find((media) => media.mediaType?.startsWith('image/') && media.url.startsWith('https://'))}
  {@const date = app.feedMode === 'list' && Number.isNaN(Date.parse(item.published ?? '')) ? item.retrieved : item.published}
  {@const age = date ? timeAgo(date, now) : ''}
  {@const seconds = item.extra?.durationSeconds}
  {@const duration = typeof seconds === 'number' ? formatDuration(seconds) : ''}
  <li class="entry" class:illustrated={thumbnail}>
    {#if thumbnail}
      <!-- Amenaza 12: el servidor de la imagen ve la IP al cargarla.
           La carga diferida espera a que se acerque a la vista y no-referrer omite la página de origen. -->
      <img class="thumbnail" src={thumbnail.url} alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" />
    {/if}
    <div class="entry-content">
      <h3>{item.title}</h3>
      <p class="meta">
        {t('feed.entry.from', { source: sourceTitle(item.source) })}
        {#if date && age} · <time datetime={date} title={when(date)}>{age}</time>{/if}
        {#if duration}{` · ${t('feed.entry.duration', { duration })}`}{/if}
        {item.author ? ` · ${item.author}` : ''}
      </p>
      {#if item.summary}<p>{item.summary}</p>{/if}
      {#if route}<WhyLine {route} {sourceTitle} />{/if}
      <div class="row">
        <button class="primary" title={t('feed.entry.retain.hint')} onclick={() => retain(item)}>{t('feed.entry.retain')}</button>
        {#if item.url}
          <a class="button" href={item.url} target="_blank" rel="noopener noreferrer">{app.feedMode === 'list' ? t('feed.list.open') : t('feed.entry.open')}</a>
        {/if}
      </div>
    </div>
  </li>
{/snippet}

<section aria-labelledby="feed-title" class="stack">
  <h1 id="feed-title">{t('feed.title')}</h1>

  <details class="panel" open={states.length === 0}>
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
        <button type="button" disabled={busy} onclick={() => submit(undefined, true)}>{t('feed.add.demo')}</button>
      </div>
    </form>
  </details>

  <div role="status" aria-live="polite" class="status">
    {#if busy}<p class="hint">{t('feed.add.busy')}</p>{/if}
    {#if message}<p class="ok">{message}</p>{/if}
    {#if problem}<p class="error" role="alert">{problem}</p>{/if}
  </div>

  <section aria-labelledby="sources-title">
    <div class="row between">
      <h2 id="sources-title">{t('feed.sources.title')}</h2>
      {#if states.length}<button disabled={busy} onclick={refreshAll}>{busy ? t('feed.refresh.busy') : t('feed.refresh')}</button>{/if}
    </div>
    {#if states.length === 0}
      <p class="hint">{t('feed.sources.empty')}</p>
    {:else}
      <ul class="plain">
        {#each states as s (s.source.id)}
          <li>
            <strong>{s.source.title}</strong>
            <span class="hint">
              {s.lastError ? t('feed.sources.error', { detail: s.lastError }) : s.lastOk ? t('feed.sources.ok', { when: when(s.lastOk) }) : t('feed.sources.never')}
            </span>
          </li>
        {/each}
      </ul>
    {/if}
  </section>

  <div>
    <div class="row feed-controls" role="group" aria-label={t('feed.mode.label')}>
      <button type="button" aria-pressed={app.feedMode === 'list'} onclick={() => selectMode('list')}>{t('feed.mode.list')}</button>
      <button type="button" aria-pressed={app.feedMode === 'edition'} onclick={() => selectMode('edition')}>{t('feed.mode.edition')}</button>
    </div>
    <div role="status">
      {#if retained}<p class="ok">{retained}</p>{/if}
    </div>
  </div>

  {#if app.feedMode === 'list'}
    <section aria-label={t('feed.mode.list')}>
      {#if activeSources.length}
        <div class="row feed-controls" role="group" aria-label={t('feed.sources.title')}>
          <button type="button" aria-pressed={!sourceId} onclick={() => selectSource()}>{t('feed.list.all')}</button>
          {#each activeSources as { source } (source.id)}
            <button type="button" aria-pressed={sourceId === source.id} onclick={() => selectSource(source.id)}>{source.title}</button>
          {/each}
        </div>
      {/if}
      {#if list}
        {#if list.entries.length === 0}
          <p class="hint">{states.length === 0 ? t('feed.edition.empty') : t('feed.edition.allretained')}</p>
        {:else}
          <p class="hint">{t('feed.list.showing', { count: list.entries.length, total: list.total })}</p>
          <ol class="plain editions">
            {#each list.entries as item (refKey({ layer: 'sediment', source: item.source, key: item.key }))}
              {@render card(item)}
            {/each}
          </ol>
          {#if list.hasMore}
            <button type="button" class="show-more" onclick={showMore}>{t('feed.list.more')}</button>
          {/if}
        {/if}
      {/if}
    </section>
  {:else}
    <section aria-labelledby="edition-title">
      <div class="row between">
        <h2 id="edition-title">{t('feed.edition.title')}</h2>
        {#if states.length}<button onclick={anotherEdition}>{t('feed.edition.new')}</button>{/if}
      </div>

      {#if view}
        {#if lensEntries.length === 0}
          <p class="hint">{states.length === 0 ? t('feed.edition.empty') : t('feed.edition.allretained')}</p>
        {/if}
        <ol class="plain editions">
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
              <li class="interval" aria-label={t('feed.interval')}>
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
  {/if}
</section>

<style>
  .feed-controls button { max-width: 100%; overflow-wrap: anywhere; }
  .feed-controls button[aria-pressed="true"] { background: var(--ink); color: var(--ground); }
  .show-more { margin-top: 0.8rem; }
  .editions { display: grid; gap: 1rem; margin-top: 0.8rem; }
  .entry { padding: 1rem; border: 2px solid var(--muted); border-radius: 0.6rem; }
  .illustrated { display: grid; grid-template-columns: minmax(0, 9rem) minmax(0, 1fr); gap: 1rem; align-items: start; }
  .entry-content { overflow-wrap: anywhere; }
  .thumbnail { display: block; width: 100%; aspect-ratio: 4 / 3; object-fit: cover; border-radius: 0.3rem; }
  @media (max-width: 420px) {
    .illustrated { grid-template-columns: minmax(0, 1fr); }
  }
  .entry h3 { margin: 0 0 0.2rem; font: 700 1.15rem var(--display); }
  .entry p { margin: 0.35rem 0; }
  .meta { color: var(--muted); font-size: 0.9rem; }
  .interval { padding: 0.9rem 1rem; border: 2px dashed var(--muted); border-radius: 0.6rem; }
  .interval h3 { margin: 0; font: 600 1rem var(--display); color: var(--muted); }
  .between { justify-content: space-between; align-items: center; }
  details.panel { border: 2px solid var(--muted); border-radius: 0.6rem; padding: 0.7rem 1rem; }
  details.panel summary { font: 700 1.05rem var(--display); cursor: pointer; min-height: 1.8rem; }
  .status { min-height: 1.5rem; }
  .ok { color: var(--ink); font-weight: 600; }
</style>
