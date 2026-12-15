<script lang="ts">
  import { app, nowIso } from './state.svelte';
  import { listRetained, setVisibility } from '../profile/operations';
  import type { NodeBase, NodeId } from '../contracts';
  import { t } from './i18n';

  let nodes = $state.raw<NodeBase[]>([]);
  let confirming = $state<NodeId | null>(null);

  async function load() {
    if (app.session) nodes = await listRetained(app.session.store);
  }

  $effect(() => {
    void app.session;
    void app.tick;
    void load();
  });

  type Shown = { title: string; body: string; url?: string };
  function shown(n: NodeBase): Shown {
    const r = n as unknown as { title?: string; body?: string; excerpt?: string; url?: string; attribution?: { url?: string } };
    const url = r.url ?? r.attribution?.url;
    return { title: r.title ?? r.excerpt?.slice(0, 80) ?? '', body: (r.body ?? r.excerpt ?? '').replace(/^>[ ]?/gm, ''), ...(url ? { url } : {}) };
  }
  const isPublic = (n: NodeBase) => n.visibility === 'public';

  /**
   * TODO(human): el manejador del interruptor «público / privado» de un nodo, y qué aviso se
   * muestra antes de hacerlo público. Esta versión: pasar a público pide confirmación con un
   * aviso (ver `territory.confirm.*` en es.json); volver a privado es inmediato, sin avisos.
   * Piensa si el aviso debe repetirse siempre o solo la primera vez.
   */
  async function toggle(n: NodeBase) {
    if (!app.session) return;
    if (isPublic(n)) {
      await setVisibility(app.session.store, n.id, 'private', nowIso());
      app.bump();
    } else {
      confirming = n.id;
    }
  }

  async function confirm(id: NodeId) {
    if (!app.session) return;
    await setVisibility(app.session.store, id, 'public', nowIso());
    confirming = null;
    app.bump();
  }
</script>

<section aria-labelledby="terr-title" class="stack">
  <h1 id="terr-title">{t('territory.title')}</h1>
  <p class="lead">{t('territory.intro')}</p>

  {#if nodes.length === 0}
    <p class="hint">{t('territory.empty')}</p>
  {:else}
    <ul class="plain list">
      {#each nodes as n (n.id)}
        {@const s = shown(n)}
        <li class="item">
          <h2>{s.title}</h2>
          {#if s.body}<blockquote>{s.body}</blockquote>{/if}
          {#if s.url}<p class="meta"><a href={s.url} target="_blank" rel="noopener noreferrer">{t('territory.source')}</a></p>{/if}
          <p class="state" class:public={isPublic(n)}>{isPublic(n) ? t('territory.public') : t('territory.private')}</p>

          {#if confirming === n.id}
            <div class="confirm" role="alertdialog" aria-labelledby="c-{n.id}" aria-describedby="d-{n.id}">
              <strong id="c-{n.id}">{t('territory.confirm.title')}</strong>
              <p id="d-{n.id}">{t('territory.confirm.text')}</p>
              <div class="row">
                <button class="primary" onclick={() => confirm(n.id)}>{t('territory.confirm.yes')}</button>
                <button onclick={() => (confirming = null)}>{t('territory.confirm.no')}</button>
              </div>
            </div>
          {:else}
            <div class="row"><button onclick={() => toggle(n)}>{isPublic(n) ? t('territory.makePrivate') : t('territory.makePublic')}</button></div>
          {/if}
        </li>
      {/each}
    </ul>
  {/if}
</section>

<style>
  .list { display: grid; gap: 1rem; }
  .item { padding: 1.1rem 1.25rem; border: 1px solid var(--line); border-radius: 0.25rem 1.1rem 0.25rem 1.1rem; background: var(--surf); }
  .item h2 { margin: 0 0 0.4rem; font: 700 1.2rem var(--display); }
  blockquote { margin: 0.4rem 0; padding-left: 1rem; border-left: 2px solid var(--light); white-space: pre-line; }
  .state { font: 500 0.8125rem var(--mono); color: var(--muted); margin: 0.4rem 0; }
  .state.public { color: var(--ink); }
  .state.public::before { content: '\25CF  '; color: var(--light); }
  .meta { margin: 0.3rem 0; }
  .confirm { padding: 0.8rem 1rem; border: 1px solid var(--accent); border-radius: 0.25rem 0.9rem 0.25rem 0.9rem; background: color-mix(in srgb, var(--accent) 8%, var(--surf)); }
</style>
