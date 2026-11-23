<script lang="ts">
  import { app, nowIso, transport } from './state.svelte';
  import { addSource, buildEdition, InvalidUrlError, refresh, retainItem, sourceStates, type EditionView } from '../profile/operations';
  import { refKey } from '../feed/fold';
  import type { Entry, NodeBase, SedimentItem } from '../contracts';
  import WhyLine from './WhyLine.svelte';
  import { t } from './i18n';
  import { formatDuration, timeAgo } from './time';

  let url = $state('');
  let name = $state('');
  let busy = $state(false);
  let message = $state<string | null>(null);
  let problem = $state<string | null>(null);
  let seed = $state(newSeed());
  let view = $state.raw<EditionView | null>(null);
  let states = $state.raw<Awaited<ReturnType<typeof sourceStates>>>([]);
  let retained = $state<string | null>(null);
  let now = $state(new Date());

  function newSeed(): string {
    return crypto.getRandomValues(new Uint32Array(2)).join('-');
  }

  async function load(store = app.session?.store) {
    if (!store) return;
    const nextView = await buildEdition(store, seed, nowIso());
    view = nextView;
    states = await sourceStates(store);
    return nextView.sources;
  }

  $effect(() => {
    void app.session;
    void load();
  });

  $effect(() => {
    const timer = setInterval(() => { now = new Date(); }, 60_000);
    return () => clearInterval(timer);
  });

  const sourceTitle = (id: string): string => view?.sources.get(id as never)?.title ?? '?';
  const itemOf = (e: Entry): SedimentItem | undefined => (e.ref.layer === 'sediment' ? view?.items.get(refKey(e.ref)) : undefined);
  const ownOf = (e: Entry): NodeBase | undefined => (e.ref.layer === 'territory' ? view?.territory.get(e.ref.id) : undefined);
  const ownTitle = (n: NodeBase): string => {
    const r = n as unknown as { title?: string; excerpt?: string };
    return r.title ?? r.excerpt?.slice(0, 80) ?? '';
  };
  const lensEntries = $derived(view?.edition.blocks.flatMap((b) => (b.kind === 'lens' ? b.entries : [])) ?? []);
  const when = (iso?: string) => (iso ? new Date(iso).toLocaleString('es') : '');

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
      if (r?.duplicateOf) message = sources?.has(r.source) ? t('feed.duplicate.kept') : t('feed.add.duplicate');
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
      if (duplicates.some((r) => sources?.has(r.source))) message += ` ${t('feed.duplicate.kept')}`;
      if (duplicates.some((r) => !sources?.has(r.source))) message += ` ${t('feed.add.duplicate')}`;
    } finally {
      busy = false;
    }
  }

  async function retain(item: SedimentItem) {
    const s = app.session;
    if (!s) return;
    await retainItem(s.store, item, nowIso());
    retained = t('feed.entry.retained');
    app.bump();
    await load();
  }

  async function anotherEdition() {
    seed = newSeed();
    retained = null;
    await load();
  }
</script>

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

  <section aria-labelledby="edition-title">
    <div class="row between">
      <h2 id="edition-title">{t('feed.edition.title')}</h2>
      {#if states.length}<button onclick={anotherEdition}>{t('feed.edition.new')}</button>{/if}
    </div>
    {#if retained}<p class="ok" role="status">{retained}</p>{/if}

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
                {@const thumbnail = item.media?.find((media) => media.mediaType?.startsWith('image/') && media.url.startsWith('https://'))}
                {@const published = item.published}
                {@const age = published ? timeAgo(published, now) : ''}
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
                      {#if published && age} · <time datetime={published} title={when(published)}>{age}</time>{/if}
                      {#if duration}{` · ${t('feed.entry.duration', { duration })}`}{/if}
                      {item.author ? ` · ${item.author}` : ''}
                    </p>
                    {#if item.summary}<p>{item.summary}</p>{/if}
                    <WhyLine route={entry.why.route} {sourceTitle} />
                    <div class="row">
                      <button class="primary" title={t('feed.entry.retain.hint')} onclick={() => retain(item)}>{t('feed.entry.retain')}</button>
                      {#if item.url}<a class="button" href={item.url} target="_blank" rel="noopener noreferrer">{t('feed.entry.open')}</a>{/if}
                    </div>
                  </div>
                </li>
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
</section>

<style>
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
