<script lang="ts">
  import { zipSync } from 'fflate';
  import { app, nowIso } from './state.svelte';
  import { planPublish, publish } from '../publisher/publish';
  import { MemoryStore } from '../stores/memory';
  import type { PublishIssue, PublishPlan } from '../contracts';
  import { saveBlob } from './download';
  import Unlock from './Unlock.svelte';
  import { t } from './i18n';

  let plan = $state.raw<PublishPlan | null>(null);
  let message = $state<string | null>(null);
  let problem = $state<string | null>(null);
  let titles = $state.raw<Record<string, string>>({});

  async function load() {
    const s = app.session;
    if (!s) return;
    plan = await planPublish(s.store, s.signer, nowIso());
    // Para nombrar cada aviso por el título de la cosa a la que se refiere.
    const index = JSON.parse(new TextDecoder().decode(plan.files['data/index.json'] ?? new TextEncoder().encode('{}'))) as { nodes?: { id: string; path: string }[] };
    const out: Record<string, string> = {};
    for (const n of index.nodes ?? []) {
      const data = plan.files[n.path];
      if (data) out[n.id] = (JSON.parse(new TextDecoder().decode(data)) as { data: { title?: string; excerpt?: string } }).data.title ?? '';
    }
    titles = out;
  }

  $effect(() => {
    void app.session;
    void app.tick;
    void load();
  });

  const blocking = $derived(plan?.issues.filter((i) => i.level === 'block') ?? []);
  const warnings = $derived(plan?.issues.filter((i) => i.level === 'warn') ?? []);
  const fileList = $derived(plan ? Object.keys(plan.files).sort() : []);
  const previewHtml = $derived(plan ? new TextDecoder().decode(plan.files['index.html'] ?? new Uint8Array()) : '');

  function issueText(i: PublishIssue): string {
    const what = 'node' in i && i.node ? titles[i.node] || i.node.slice(-8) : '';
    return t(`publish.issue.${i.code}`, { what });
  }

  async function download() {
    const s = app.session;
    if (!s || !plan) return;
    message = problem = null;
    try {
      // `publish` comprueba que haya firmante y que nada bloquee; escribe en un almacén temporal.
      const target = new MemoryStore();
      await publish(plan, target, s.signer);
      const files: Record<string, Uint8Array> = {};
      for await (const e of target.list('')) files[e.path] = (await target.read(e.path))!;
      const zipped = zipSync(Object.fromEntries(Object.entries(files).map(([k, v]) => [k, [v, { mtime: new Date(946684800000) }]])));
      const filename = `mundo-publico-${nowIso().slice(0, 10)}.zip`;
      saveBlob(new Blob([zipped as BlobPart], { type: 'application/zip' }), filename);
      message = t('publish.downloaded', { filename });
    } catch (err) {
      problem = t('error.unexpected', { detail: err instanceof Error ? err.message : String(err) });
    }
  }
</script>

<section aria-labelledby="pub-title" class="stack">
  <h1 id="pub-title">{t('publish.title')}</h1>
  <p class="lead">{t('publish.intro')}</p>

  {#if !app.unlocked}
    <div class="panel stack">
      <p>{t('publish.lock')}</p>
      <Unlock />
    </div>
  {/if}

  {#if plan}
    <p class="count"><strong>{plan.visible.nodes === 0 ? t('publish.count.none') : plan.visible.nodes === 1 ? t('publish.count.one') : t('publish.count', { count: plan.visible.nodes })}</strong></p>

    {#if blocking.filter((i) => i.code !== 'unsigned' || app.unlocked).length || warnings.length}
      <section aria-labelledby="issues-title">
        <h2 id="issues-title">{t('publish.issues')}</h2>
        <ul>
          {#each blocking.filter((i) => i.code !== 'unsigned' || app.unlocked) as i}<li class="error">{issueText(i)}</li>{/each}
          {#each warnings as i}<li class="hint">{issueText(i)}</li>{/each}
        </ul>
      </section>
    {/if}

    <section aria-labelledby="preview-title">
      <h2 id="preview-title">{t('publish.preview')}</h2>
      <iframe class="preview" title={t('publish.preview.label')} sandbox="" srcdoc={previewHtml}></iframe>
    </section>

    <section aria-labelledby="files-title">
      <h2 id="files-title">{t('publish.files')}</h2>
      <ul class="files">{#each fileList as f}<li><code>{f}</code></li>{/each}</ul>
    </section>

    <div class="row">
      <button class="primary" onclick={download} disabled={!app.unlocked || blocking.length > 0 || plan.visible.nodes === 0}>{t('publish.download')}</button>
    </div>
    {#if blocking.length > 0 && app.unlocked}<p class="error">{t('publish.blocked')}</p>{/if}
    <div role="status" aria-live="polite">
      {#if message}<p class="ok">{message}</p>{/if}
      {#if problem}<p class="error" role="alert">{problem}</p>{/if}
    </div>
  {/if}
</section>

<style>
  /* La vista previa es la página publicada, que lleva sus propios colores claros. */
  .preview { width: 100%; height: 26rem; border: 1px solid var(--edge); border-radius: 0.25rem 0.9rem 0.25rem 0.9rem; background: #fff; }
  .files { columns: 2 14rem; padding-left: 1.2rem; }
  .count { font-size: 1.1rem; }
  .panel { padding: 1rem; border: 1px solid var(--line); border-radius: 0.25rem 0.9rem 0.25rem 0.9rem; background: var(--surf); }
</style>
