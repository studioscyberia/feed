<script lang="ts">
  import { app, nowIso, transport } from './state.svelte';
  import { addSource, buildEdition, InvalidUrlError, refresh, retainItem, sourceStates, type EditionView } from '../profile/operations';
  import { refKey } from '../feed/fold';
  import type { Entry, NodeBase, SedimentItem } from '../contracts';
  import WhyLine from './WhyLine.svelte';
  import { t } from './i18n';

  let url = $state('');
  let name = $state('');
  let busy = $state(false);
  let message = $state<string | null>(null);
  let problem = $state<string | null>(null);
  let seed = $state(newSeed());
  let view = $state.raw<EditionView | null>(null);
  let states = $state.raw<Awaited<ReturnType<typeof sourceStates>>>([]);
  let retained = $state<string | null>(null);

  function newSeed(): string {
    return crypto.getRandomValues(new Uint32Array(2)).join('-');
  }

  async function load() {
    const s = app.session;
    if (!s) return;
    view = await buildEdition(s.store, seed, nowIso());
    states = await sourceStates(s.store);
  }

  $effect(() => {
    void app.session;
    void load();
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
      else message = t('feed.add.ok', { count: r?.newItems ?? 0 });
      url = name = '';
      app.bump();
      await load();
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
      await load();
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
          <li class="src">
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
      <div class="trail">
        <!-- El hilo: une las entradas de la edición. Es adorno: el modo sobrio lo apaga (D112). -->
        <svg class="vine" viewBox="0 0 24 1000" preserveAspectRatio="none" aria-hidden="true">
          <path d="M12 0C2 90 22 170 12 260S2 430 12 520 22 690 12 780 2 900 12 1000" />
        </svg>
      <ol class="plain editions">
        {#each view.edition.blocks as block}
          {#if block.kind === 'lens'}
            {#each block.entries as entry (refKey(entry.ref))}
              {@const item = itemOf(entry)}
              {#if item}
                <li class="entry">
                  <h3>{item.title}</h3>
                  <p class="meta">{t('feed.entry.from', { source: sourceTitle(item.source) })}{item.published ? ` · ${item.published.slice(0, 10)}` : ''}{item.author ? ` · ${item.author}` : ''}</p>
                  {#if item.summary}<p>{item.summary}</p>{/if}
                  <WhyLine route={entry.why.route} {sourceTitle} />
                  <div class="row">
                    <button class="primary" title={t('feed.entry.retain.hint')} onclick={() => retain(item)}>{t('feed.entry.retain')}</button>
                    {#if item.url}<a class="button" href={item.url} target="_blank" rel="noopener noreferrer">{t('feed.entry.open')}</a>{/if}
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
      </div>
    {/if}
  </section>
</section>

<style>
  .trail { position: relative; margin-top: 0.8rem; }
  .vine { position: absolute; left: 0; top: 0.6rem; width: 1.5rem; height: calc(100% - 1.2rem); overflow: visible; opacity: var(--orn); pointer-events: none; }
  .vine path { fill: none; stroke: var(--light); stroke-width: 1.5; opacity: 0.8; vector-effect: non-scaling-stroke; }
  .editions { display: grid; gap: 1.1rem; padding-left: 2.6rem; position: relative; }
  .entry, .interval { position: relative; padding: 1.1rem 1.25rem 1.25rem; border-radius: 0.25rem 1.1rem 0.25rem 1.1rem; }
  /* El nodo del hilo, junto a cada entrada. */
  .entry::before, .interval::before { content: ''; position: absolute; left: -2.25rem; top: 1.5rem; width: 0.75rem; height: 0.75rem; border-radius: 50%; background: var(--ground); border: 1.5px solid var(--light); }
  .entry { background: var(--surf); border: 1px solid var(--line); display: grid; gap: 0.5rem; }
  /* La esquina «de circuito»: adorno que se apaga con --orn. */
  .entry::after { content: ''; position: absolute; top: 0.45rem; left: 0.45rem; width: 0.9rem; height: 0.9rem; border-left: 1px solid var(--accent); border-top: 1px solid var(--accent); opacity: calc(0.5 * var(--orn)); pointer-events: none; }
  .entry:hover, .entry:focus-within { border-color: var(--edge); box-shadow: 0 0 1.9rem -0.8rem color-mix(in srgb, var(--accent) calc(100% * var(--orn)), transparent); }
  .entry h3 { margin: 0; }
  .entry p { margin: 0; }
  .meta { color: var(--muted); font: 400 0.78rem/1.5 var(--mono); }
  .interval { border: 1px dashed var(--edge); display: grid; gap: 0.3rem; background: color-mix(in srgb, var(--light) 6%, transparent); }
  .interval::before { background: var(--light); }
  .interval h3 { margin: 0; font: 500 0.95rem var(--display); color: var(--light); }
  .interval p { margin: 0; }
  .between { justify-content: space-between; align-items: center; }
  details.panel { border: 1px solid var(--line); border-radius: 0.25rem 0.9rem 0.25rem 0.9rem; padding: 0 1rem; background: var(--surf); }
  details.panel[open] { padding-bottom: 1rem; }
  details.panel summary { font: 600 1rem var(--display); cursor: pointer; min-height: 3rem; display: flex; align-items: center; }
  details.panel summary::after { content: '+'; margin-left: auto; font: 400 1.5rem/1 var(--body); color: var(--muted); }
  details.panel[open] summary::after { content: '\2212'; }
  .status { min-height: 1.5rem; }
  .src { display: flex; flex-wrap: wrap; gap: 0.1rem 0.8rem; align-items: baseline; }
  .src .hint { margin: 0; }
  /* En móvil el hilo se estrecha para que las tarjetas ganen ancho. */
  @media (max-width: 420px) {
    .vine { width: 1rem; }
    .editions { padding-left: 1.5rem; gap: 0.9rem; }
    .entry::before, .interval::before { left: -1.375rem; }
    .entry, .interval { padding: 1rem 1rem 1.1rem; }
  }
</style>
