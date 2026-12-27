<script lang="ts">
  import { untrack } from 'svelte';
  import type { Passphrase } from '../contracts';
  import { WEAK_PASSPHRASE_BELOW, passphraseStrength } from '../identity/keyring';
  import type { HttpClient } from '../sync/github-store';
  import { connectFirst, connectJoin, disconnect, syncNow, syncStatus, type SyncStatus, type SyncSummary } from '../sync/profile-sync';
  import { parseRepoAddress } from '../sync/repo-address';
  import { app, inTauri } from './state.svelte';
  import { syncErrorText } from './sync-problems';
  import { t } from './i18n';

  let mode = $state<'first' | 'join'>('first');
  let repoText = $state('');
  let token = $state('');
  let pass = $state('');
  let repeat = $state('');
  let busy = $state(false);
  let problem = $state<string | null>(null);
  let result = $state<string | null>(null);
  let status = $state<SyncStatus | null>(null);

  // Si el perfil ya tiene llave (por un intento anterior), la frase es la que ya existe y no se pide dos veces.
  const hasKey = $derived.by(() => {
    void app.tick;
    return app.session?.keyring != null;
  });
  const creating = $derived(mode === 'first' && !hasKey);
  const weak = $derived(creating && pass.length > 0 && passphraseStrength(pass) < WEAK_PASSPHRASE_BELOW);
  const when = (iso: string) => new Date(iso).toLocaleString('es');

  async function refresh() {
    status = app.session ? await syncStatus(app.session) : null;
  }
  $effect(() => {
    void app.tick;
    void app.session;
    untrack(() => void refresh());
  });

  // El cliente HTTP nativo solo existe dentro de Tauri; en el navegador esta pantalla no llega a pedirlo.
  async function http(): Promise<HttpClient> {
    const { tauriHttpClient } = await import('../sync/tauri-http');
    return tauriHttpClient();
  }

  function done(summary: SyncSummary) {
    result = summary.conflicts > 0 ? t('sync.done.conflicts', { count: summary.conflicts }) : t('sync.done', { applied: summary.applied });
    app.reloadFeed();
  }

  // Derivar la llave tarda medio segundo: se deja pintar «Sincronizando…» antes de empezar.
  const paint = () => new Promise((resolve) => setTimeout(resolve, 40));

  async function run(work: () => Promise<void>) {
    if (busy) return;
    problem = result = null;
    busy = true;
    await paint();
    try {
      await work();
    } catch (error) {
      problem = syncErrorText(error);
    } finally {
      busy = false;
      await refresh();
      app.bump();
    }
  }

  function connect(event: SubmitEvent) {
    event.preventDefault();
    const session = app.session;
    if (!session) return;
    const repo = parseRepoAddress(repoText);
    if (!repo) {
      problem = t('sync.repo.invalid');
      return;
    }
    if (creating && pass !== repeat) {
      problem = t('sync.pass.mismatch');
      return;
    }
    void run(async () => {
      const deps = { http: await http(), onWords: (words: string[]) => (app.words = words) };
      const input = { repo, token, passphrase: pass as Passphrase };
      const summary = mode === 'first' ? await connectFirst(session, input, deps) : await connectJoin(session, input, deps);
      token = pass = repeat = '';
      done(summary);
    });
  }

  function syncAgain(event: SubmitEvent) {
    event.preventDefault();
    const session = app.session;
    if (!session) return;
    void run(async () => {
      if (!session.signer) {
        await session.unlock(pass as Passphrase);
        pass = '';
      }
      done(await syncNow(session, { http: await http() }));
    });
  }

  function leave() {
    const session = app.session;
    if (!session) return;
    void run(async () => {
      await disconnect(session);
      result = t('sync.disconnected');
    });
  }
</script>

<div class="stack sync">
  <p class="hint">{t('sync.panel.hint')}</p>

  {#if !inTauri}
    <p class="hint">{t('sync.web')}</p>
  {:else}
    {#if app.words}
      <section class="stack words" aria-labelledby="sync-words">
        <h3 id="sync-words">{t('sync.words.title')}</h3>
        <ol class="plain">
          {#each app.words as word, i (i)}<li><span class="n">{i + 1}</span> {word}</li>{/each}
        </ol>
        <p class="hint">{t('sync.words.hint')}</p>
        <div class="row"><button class="primary" type="button" onclick={() => (app.words = null)}>{t('sync.words.done')}</button></div>
      </section>
    {/if}

    {#if status?.connected}
      <p class="ok" role="status">{t('sync.status.connected', { repo: status.label ?? '' })}</p>
      <p class="hint">{status.lastSync ? t('sync.status.last', { when: when(status.lastSync) }) : t('sync.status.never')}</p>
      {#if status.conflictCopies > 0}<p class="hint">{t('sync.conflicts.pending', { count: status.conflictCopies })}</p>{/if}
      <form class="stack" onsubmit={syncAgain}>
        {#if status.locked}
          <p class="hint">{t('sync.locked')}</p>
          <div class="field">
            <label for="sync-again-pass">{t('sync.pass')}</label>
            <input id="sync-again-pass" type="password" bind:value={pass} autocomplete="current-password" required />
          </div>
        {/if}
        <div class="row"><button class="primary" type="submit" disabled={busy}>{t('sync.now')}</button></div>
      </form>
      <div class="stack">
        <p class="hint">{t('sync.disconnect.hint')}</p>
        <div class="row"><button type="button" onclick={leave} disabled={busy}>{t('sync.disconnect')}</button></div>
      </div>
    {:else}
      <fieldset class="mode">
        <legend>{t('sync.mode')}</legend>
        <div class="row rz-mode" role="group" aria-label={t('sync.mode')}>
          <button type="button" aria-pressed={mode === 'first'} onclick={() => (mode = 'first')}>{t('sync.mode.first')}</button>
          <button type="button" aria-pressed={mode === 'join'} onclick={() => (mode = 'join')}>{t('sync.mode.join')}</button>
        </div>
        <p class="hint">{mode === 'first' ? t('sync.mode.first.hint') : t('sync.mode.join.hint')}</p>
      </fieldset>

      <details class="help">
        <summary>{t('sync.help.title')}</summary>
        <ol>
          <li>{t('sync.help.1')}</li>
          <li>{t('sync.help.2')}</li>
          <li>{t('sync.help.3')}</li>
        </ol>
      </details>

      <form class="stack" onsubmit={connect}>
        <div class="field">
          <label for="sync-repo">{t('sync.repo')}</label>
          <input id="sync-repo" type="text" bind:value={repoText} placeholder={t('sync.repo.placeholder')} autocomplete="off" autocapitalize="off" spellcheck="false" required />
        </div>
        <div class="field">
          <label for="sync-token">{t('sync.token')}</label>
          <input id="sync-token" type="password" bind:value={token} autocomplete="off" required />
        </div>
        <div class="field">
          <label for="sync-pass">{creating ? t('sync.pass.new') : t('sync.pass')}</label>
          <input id="sync-pass" type="password" bind:value={pass} autocomplete={creating ? 'new-password' : 'current-password'} required />
          {#if weak}<p class="hint" role="status">{t('sync.pass.weak')}</p>{/if}
        </div>
        {#if creating}
          <div class="field">
            <label for="sync-repeat">{t('sync.pass.repeat')}</label>
            <input id="sync-repeat" type="password" bind:value={repeat} autocomplete="new-password" required />
          </div>
          <p class="hint">{t('sync.pass.warning')}</p>
        {/if}
        <div class="row">
          <button class="primary" type="submit" disabled={busy}>{mode === 'first' ? t('sync.connect.first') : t('sync.connect.join')}</button>
        </div>
      </form>
    {/if}

    {#if busy}<p class="hint" role="status">{t('sync.busy')}</p>{/if}
    {#if problem}<p class="error" role="alert">{problem}</p>{/if}
    {#if result}<p class="ok" role="status">{result}</p>{/if}
  {/if}
</div>

<style>
  .sync { max-height: calc(100vh - 7rem); overflow-y: auto; }
  .mode { border: 0; margin: 0; padding: 0; min-width: 0; display: grid; gap: 0.35rem; }
  .mode legend { padding: 0; font: 600 0.8rem var(--mono); letter-spacing: 0.04em; text-transform: uppercase; color: var(--muted); }
  .help summary { cursor: pointer; font: 600 0.85rem var(--body); }
  .help ol { margin: 0.5rem 0 0; padding-left: 1.2rem; font-size: 0.875rem; display: grid; gap: 0.3rem; }
  .words ol { display: grid; grid-template-columns: repeat(auto-fill, minmax(7.5rem, 1fr)); gap: 0.25rem 0.75rem; font: 500 0.95rem var(--mono); }
  .words .n { color: var(--muted); display: inline-block; min-width: 1.6rem; }
  .words h3 { font-size: 1.05rem; }
</style>
