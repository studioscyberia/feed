<script lang="ts">
  import { onMount } from 'svelte';
  import { browser } from 'wxt/browser';
  import { t } from '../../../src/app/i18n';
  import { DEFAULT_INSTANCE, MAX_OFFER_BYTES, parseOffer } from '../../../src/bridge/protocol';
  import { readSite, type SiteReading } from '../../../src/bridge/read-site';
  import { sendOffer, type OfferApi, type OfferOutcome } from '../../../src/bridge/send-offer';
  import { loadInstance, saveInstance } from '../../../src/bridge/settings';
  import { snapshotDocument, type Snapshot } from '../../../src/bridge/snapshot';

  type Phase =
    | { kind: 'loading' }
    | { kind: 'unreadable' }
    | { kind: 'ready'; page: { url: string; html: string }; reading: SiteReading };

  let phase = $state.raw<Phase>({ kind: 'loading' });
  let instance = $state(DEFAULT_INSTANCE);
  let instanceDraft = $state(DEFAULT_INSTANCE);
  let instanceMessage = $state<string | null>(null);
  let instanceProblem = $state<string | null>(null);
  let sending = $state(false);
  let outcome = $state<OfferOutcome | 'not-public' | null>(null);

  const canSend = $derived(phase.kind === 'ready' && (phase.reading.kind === 'feed' || phase.reading.kind === 'page'));

  // Lo que se usa del navegador para encontrar la pestaña de la app y mandarle la oferta.
  const api: OfferApi = {
    queryTabs: (patterns) => browser.tabs.query({ url: [...patterns] }),
    sendToTab: (tabId, message) => browser.tabs.sendMessage(tabId, message),
    async show(tab) {
      if (tab.id === undefined) return;
      await browser.tabs.update(tab.id, { active: true });
      const { windowId } = await browser.tabs.get(tab.id);
      await browser.windows.update(windowId, { focused: true });
    },
  };

  onMount(async () => {
    instance = instanceDraft = await loadInstance(browser.storage.local);
    // Solo fuera de la versión de producción (`wxt dev`, pruebas): `popup.html?tab=<id>` abierto en una pestaña lee esa pestaña.
    const forced = import.meta.env.MODE === 'production' ? 0 : Number(new URLSearchParams(location.search).get('tab'));
    const [tab] = forced ? [await browser.tabs.get(forced)] : await browser.tabs.query({ active: true, currentWindow: true });
    if (tab?.id === undefined || !/^https?:/i.test(tab.url ?? '')) {
      phase = { kind: 'unreadable' };
      return;
    }
    // Se lee la pestaña tal como está ahora: `activeTab` solo vale desde que la persona pulsó el icono.
    let snapshot: Snapshot | undefined;
    try {
      const [injected] = await browser.scripting.executeScript({ target: { tabId: tab.id }, func: snapshotDocument, args: [MAX_OFFER_BYTES] });
      snapshot = injected?.result as Snapshot | undefined;
    } catch {
      snapshot = undefined;
    }
    if (!snapshot) {
      phase = { kind: 'unreadable' };
      return;
    }
    if (!snapshot.ok) {
      phase = { kind: 'ready', page: { url: tab.url!, html: '' }, reading: { kind: 'too-large' } };
      return;
    }
    const page = { url: snapshot.url, html: snapshot.html };
    phase = { kind: 'ready', page, reading: await readSite(page) };
  });

  async function send() {
    if (phase.kind !== 'ready' || sending) return;
    const offer = parseOffer({ type: 'site', url: phase.page.url, html: phase.page.html });
    if (!offer) {
      // La app solo lee sitios públicos: una dirección de la red local o una página de este equipo no se ofrece.
      outcome = 'not-public';
      return;
    }
    sending = true;
    outcome = null;
    try {
      outcome = await sendOffer(api, instance, offer);
    } finally {
      sending = false;
    }
  }

  async function saveAddress(event: SubmitEvent) {
    event.preventDefault();
    instanceMessage = instanceProblem = null;
    const saved = await saveInstance(browser.storage.local, instanceDraft);
    if (!saved) {
      instanceProblem = t('extension.instance.invalid');
      return;
    }
    instance = instanceDraft = saved;
    instanceMessage = t('extension.instance.saved');
  }

  const day = (iso: string) => new Date(iso).toLocaleDateString('es', { day: 'numeric', month: 'short', year: 'numeric' });
</script>

<main class="stack">
  <h1>{t('extension.title')}</h1>

  <div role="status" aria-live="polite" class="stack">
    {#if phase.kind === 'loading'}
      <p class="hint">{t('extension.loading')}</p>
    {:else if phase.kind === 'unreadable'}
      <p class="error">{t('extension.unreadable')}</p>
    {:else}
      {@const reading = phase.reading}
      {#if reading.kind === 'feed'}
        <p>{t('extension.feed')}</p>
        <p class="url">{reading.feed.title ? `${reading.feed.title} · ` : ''}{reading.feed.url}</p>
      {:else if reading.kind === 'page'}
        <p>{t('extension.page', { count: reading.total, via: t(`extension.via.${reading.via}`) })}</p>
        <ol class="entries">
          {#each reading.entries as entry}
            <li>{entry.title}{#if entry.published} <time datetime={entry.published}>{day(entry.published)}</time>{/if}</li>
          {/each}
        </ol>
        {#if reading.total > reading.entries.length}<p class="hint">{t('extension.page.more', { shown: reading.entries.length })}</p>{/if}
      {:else if reading.kind === 'nothing'}
        <p class="error">{t('extension.nothing')}</p>
      {:else if reading.kind === 'too-large'}
        <p class="error">{t('extension.too-large')}</p>
      {:else}
        <p class="error">{t(`extension.failed.${reading.reason}`)}</p>
      {/if}
    {/if}

    {#if outcome === 'received'}
      <p class="ok">{t('extension.sent')}</p>
    {:else if outcome}
      <p class="error" role="alert">{t(`extension.${outcome}`, { instance })}</p>
    {/if}
  </div>

  {#if canSend}
    <div class="row">
      <button class="primary" type="button" onclick={send} disabled={sending}>{sending ? t('extension.sending') : t('extension.send')}</button>
    </div>
  {/if}

  <p class="hint">{t('extension.privacy')}</p>

  <details>
    <summary>{t('extension.instance.title')}</summary>
    <form onsubmit={saveAddress} class="stack">
      <div class="field">
        <label for="instance">{t('extension.instance.label')}</label>
        <input id="instance" type="text" inputmode="url" bind:value={instanceDraft} autocomplete="off" aria-describedby="instance-hint" required />
        <p id="instance-hint" class="hint">{t('extension.instance.hint')}</p>
      </div>
      <div class="row"><button type="submit">{t('extension.instance.save')}</button></div>
      {#if instanceMessage}<p class="ok" role="status">{instanceMessage}</p>{/if}
      {#if instanceProblem}<p class="error" role="alert">{instanceProblem}</p>{/if}
    </form>
  </details>
</main>
