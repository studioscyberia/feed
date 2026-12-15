<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import { browser } from 'wxt/browser';
  import { t } from '../../../src/app/i18n';
  import { askDesktop } from '../../../src/bridge/desktop';
  import InstanceForm from '../../../src/bridge/InstanceForm.svelte';
  import { DEFAULT_INSTANCE, parseOffer } from '../../../src/bridge/protocol';
  import { sendOffer, type OfferApi, type OfferOutcome } from '../../../src/bridge/send-offer';
  import { loadInstance } from '../../../src/bridge/settings';
  import type { RawFetch } from '../../../src/bridge/snapshot';
  import { PICK_ATTRIBUTE, type InferOutput } from '../../../src/collector/recipe-infer';
  import { BROWSER_READING, recipeText } from '../../../src/collector/recipe-parse';
  import { defaultInferRunner } from '../../../src/collector/recipe-infer-runner';
  import { RecipeTimeoutError } from '../../../src/collector/worker-run';
  import { capturePage, type InjectApi } from '../../../src/picker/capture';
  import { previewDocument } from '../../../src/picker/preview';
  import { judgeRecipe, type Verdict } from '../../../src/picker/verdict';

  type Found = Extract<InferOutput, { ok: true }>;
  type Box = { top: number; left: number; width: number; height: number };
  type Phase =
    | { kind: 'loading' }
    | { kind: 'unreadable' }
    | { kind: 'too-large' }
    | { kind: 'ready'; page: { url: string; title: string; srcdoc: string; raw: RawFetch } };
  type Picked = { kind: 'idle' } | { kind: 'working' } | { kind: 'failed'; error: string } | { kind: 'found'; result: Found; verdict: Verdict | null };

  // Mismo tope de texto que el recolector: aquí no se guarda nada, pero así se lee lo mismo que lee la app.
  const MAX_TEXT_CHARS = 8000;
  // Un marco más alto que esto deja de pintarse bien en los navegadores.
  const MAX_FRAME_HEIGHT = 30_000;

  let phase = $state.raw<Phase>({ kind: 'loading' });
  let picked = $state.raw<Picked>({ kind: 'idle' });
  let instance = $state(DEFAULT_INSTANCE);
  let sending = $state(false);
  let outcome = $state<OfferOutcome | 'not-public' | null>(null);
  let frame = $state<HTMLIFrameElement>();
  let frameHeight = $state(600);
  let hover = $state<Box | null>(null);
  let marks = $state<Box[]>([]);
  let observer: ResizeObserver | undefined;
  // Capa 6 (ADR 0031): leer la página con el navegador al actualizar. Pide un permiso, sitio por sitio.
  let render = $state(false);
  let granted = $state(false);
  let permissionProblem = $state<string | null>(null);

  // Lo que se usa del navegador para encontrar la pestaña de la app y mandarle la oferta.
  const api: OfferApi = {
    queryTabs: (patterns) => browser.tabs.query({ url: [...patterns] }),
    sendToTab: (tabId, message) => browser.tabs.sendMessage(tabId, message),
    // La app de escritorio no es una pestaña: escucha en una puerta local de este equipo (D123).
    askDesktop: (port, path, body) => askDesktop(fetch, port, path, body),
    async show(tab) {
      if (tab.id === undefined) return;
      await browser.tabs.update(tab.id, { active: true });
      const { windowId } = await browser.tabs.get(tab.id);
      await browser.windows.update(windowId, { focused: true });
    },
  };

  // Corre una función dentro de la pestaña que se lee. Falla (y devuelve nada) si la persona no pulsó el icono en ella.
  const inject: InjectApi = async (tabId, func, max) => {
    try {
      const [injected] = await browser.scripting.executeScript({ target: { tabId }, func, args: [max] });
      return injected?.result as Awaited<ReturnType<typeof func>> | undefined;
    } catch {
      return undefined;
    }
  };

  onMount(async () => {
    instance = await loadInstance(browser.storage.local);
    const tabId = Number(new URLSearchParams(location.search).get('tab'));
    if (!Number.isInteger(tabId) || tabId <= 0) {
      phase = { kind: 'unreadable' };
      return;
    }
    const capture = await capturePage(inject, tabId);
    if (!capture.ok) {
      phase = { kind: capture.reason };
      return;
    }
    phase = { kind: 'ready', page: { url: capture.url, title: capture.title, srcdoc: previewDocument(capture.html, capture.url), raw: capture.raw } };
    granted = await browser.permissions.contains({ origins: [pattern(capture.url)] }).catch(() => false);
  });

  const pattern = (url: string) => `${new URL(url).origin}/*`;
  const hostOf = (url: string) => new URL(url).host;
  /** La receta que se enseña y se manda: con `lectura: navegador` si la persona lo pidió. */
  const offerText = $derived(picked.kind === 'found' ? recipeText(picked.result.recipe, render ? BROWSER_READING : undefined) : '');

  // El permiso se pide aquí, al pulsar: el navegador solo lo permite como respuesta directa a un gesto de la persona.
  async function toggleRender() {
    if (phase.kind !== 'ready') return;
    permissionProblem = null;
    if (render) {
      render = false;
      return;
    }
    if (!granted) granted = await browser.permissions.request({ origins: [pattern(phase.page.url)] }).catch(() => false);
    if (!granted) {
      permissionProblem = t('picker.render.denied');
      return;
    }
    render = true;
  }

  async function revoke() {
    if (phase.kind !== 'ready') return;
    permissionProblem = null;
    if (await browser.permissions.remove({ origins: [pattern(phase.page.url)] }).catch(() => false)) {
      granted = false;
      render = false;
    }
  }

  const boxOf = (element: Element): Box => {
    const rect = element.getBoundingClientRect();
    return { top: rect.top, left: rect.left, width: rect.width, height: rect.height };
  };

  /** El elemento sobre el que está el ratón o el foco; nunca la página entera. */
  function targetOf(event: Event): Element | null {
    const node = event.target as Node | null;
    const element = node?.nodeType === 1 ? (node as Element) : (node?.parentElement ?? null);
    return element && !/^(?:html|body)$/i.test(element.localName) ? element : null;
  }

  /** Marca en la réplica todas las entradas que recoge la receta. */
  function showMarks(doc: Document | null | undefined, result: Found) {
    try {
      marks = doc ? [...doc.querySelectorAll(result.recipe.entrada)].map(boxOf) : [];
    } catch {
      marks = []; // un selector que este navegador no entiende: no se marca nada
    }
  }

  /** Cuando la réplica termina de cargar, se le pone atención: ratón, teclado y su alto. */
  function attach() {
    const doc = frame?.contentDocument;
    if (!doc) return;
    const fit = () => {
      frameHeight = Math.min(doc.documentElement.scrollHeight, MAX_FRAME_HEIGHT);
      if (picked.kind === 'found') showMarks(doc, picked.result);
    };
    const over = (event: Event) => {
      const element = targetOf(event);
      hover = element ? boxOf(element) : null;
    };
    doc.addEventListener('mouseover', over);
    doc.addEventListener('focusin', over); // con el teclado: Tab hasta un enlace de la entrada y Intro
    doc.addEventListener('mouseleave', () => (hover = null));
    // En captura y sin dejar pasar: pulsar un enlace aquí señala, no navega.
    doc.addEventListener(
      'click',
      (event) => {
        event.preventDefault();
        event.stopPropagation();
        void pick(targetOf(event));
      },
      true,
    );
    // Las imágenes y estilos que cargan después, o un cambio de ancho de la ventana, cambian el alto de la página.
    doc.addEventListener('load', fit, true);
    observer?.disconnect();
    observer = new ResizeObserver(fit);
    if (frame) observer.observe(frame);
    fit();
  }

  onDestroy(() => observer?.disconnect());

  async function pick(element: Element | null) {
    if (!element || phase.kind !== 'ready' || picked.kind === 'working') return;
    const { page } = phase;
    const doc = element.ownerDocument;
    // Lo señalado se marca con un atributo en el HTML que se analiza, y se quita enseguida de la réplica.
    element.setAttribute(PICK_ATTRIBUTE, '');
    const html = doc.documentElement.outerHTML;
    element.removeAttribute(PICK_ATTRIBUTE);

    picked = { kind: 'working' };
    outcome = null;
    marks = [];
    let output: InferOutput;
    try {
      output = await defaultInferRunner({ html, finalUrl: page.url, maxTextChars: MAX_TEXT_CHARS, now: new Date().toISOString() });
    } catch (error) {
      picked = { kind: 'failed', error: error instanceof RecipeTimeoutError ? 'timeout' : 'worker' };
      return;
    }
    if (!output.ok) {
      picked = { kind: 'failed', error: output.error };
      return;
    }
    picked = { kind: 'found', result: output, verdict: null };
    showMarks(doc, output);
    // Lo que importa: ¿la encontraría la app, que descarga la página sin JavaScript?
    const verdict = await judgeRecipe(output.recipe, output.total, page.raw, page.url, new Date().toISOString());
    if (picked.kind === 'found' && picked.result === output) picked = { kind: 'found', result: output, verdict };
  }

  function again() {
    picked = { kind: 'idle' };
    outcome = null;
    marks = [];
  }

  async function send() {
    if (picked.kind !== 'found' || sending) return;
    const offer = parseOffer({ type: 'recipe', recipe: offerText });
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

  const missingFields = (found: Found) => found.missing.map((field) => t(`picker.field.${field}`)).join(', ');
  const day = (iso: string) => new Date(iso).toLocaleDateString('es', { day: 'numeric', month: 'short', year: 'numeric' });
</script>

<main>
  <div class="panel stack">
    <h1>{t('picker.title')}</h1>

    <div role="status" aria-live="polite" class="stack">
      {#if phase.kind === 'loading'}
        <p class="hint">{t('picker.loading')}</p>
      {:else if phase.kind === 'unreadable'}
        <p class="error">{t('picker.unreadable')}</p>
      {:else if phase.kind === 'too-large'}
        <p class="error">{t('picker.too-large')}</p>
      {:else if picked.kind === 'idle'}
        <p>{t('picker.help')}</p>
      {:else if picked.kind === 'working'}
        <p class="hint">{t('picker.working')}</p>
      {:else if picked.kind === 'failed'}
        <p class="error">{t(`picker.failed.${picked.error}`)}</p>
      {:else}
        {@const found = picked.result}
        <p>{t('picker.found', { count: found.total })}</p>
        <ol class="entries">
          {#each found.items as item}
            <li>{item.title}{#if item.published} <time datetime={item.published}>{day(item.published)}</time>{/if}</li>
          {/each}
        </ol>
        {#if found.missing.length > 0}
          <p class="hint">{t('picker.missing', { fields: missingFields(found) })}</p>
        {/if}
        {#if render && phase.kind === 'ready'}
          <p class="ok">{t('picker.verdict.browser', { host: hostOf(phase.page.url) })}</p>
        {:else if picked.verdict === null}
          <p class="hint">{t('picker.verdict.checking')}</p>
        {:else if picked.verdict.kind === 'works'}
          <p class="ok">{t('picker.verdict.works', { count: picked.verdict.total })}</p>
        {:else if picked.verdict.kind === 'partial'}
          <p class="warn">{t('picker.verdict.partial', { count: picked.verdict.total, browser: picked.verdict.browser })}</p>
        {:else if picked.verdict.kind === 'empty'}
          <p class="warn">{t('picker.verdict.empty')}</p>
        {:else}
          <p class="hint">{t('picker.verdict.unknown')}</p>
        {/if}
        {#if phase.kind === 'ready'}
          <div class="stack">
            <button type="button" aria-pressed={render} aria-describedby="render-hint" onclick={toggleRender}>{t('picker.render.label')}</button>
            <p id="render-hint" class="hint">{t('picker.render.hint', { host: hostOf(phase.page.url) })}</p>
            {#if permissionProblem}<p class="error" role="alert">{permissionProblem}</p>{/if}
            {#if granted}
              <p class="hint">{t('picker.render.granted', { host: hostOf(phase.page.url) })}</p>
              <div class="row"><button type="button" onclick={revoke}>{t('picker.render.revoke')}</button></div>
            {/if}
          </div>
        {/if}
        <details>
          <summary>{t('picker.recipe')}</summary>
          <pre>{offerText}</pre>
        </details>
      {/if}

      {#if outcome === 'received'}
        <p class="ok">{t('picker.sent')}</p>
      {:else if outcome}
        <p class="error" role="alert">{t(`picker.${outcome}`, { instance })}</p>
      {/if}
    </div>

    {#if picked.kind === 'found'}
      <div class="row">
        <button class="primary" type="button" onclick={send} disabled={sending}>{sending ? t('picker.sending') : t('picker.send')}</button>
        <button type="button" onclick={again}>{t('picker.again')}</button>
      </div>
    {:else if picked.kind === 'failed'}
      <div class="row"><button type="button" onclick={again}>{t('picker.again')}</button></div>
    {/if}

    <p class="hint">{t('picker.privacy')}</p>

    <InstanceForm store={browser.storage.local} bind:instance />
  </div>

  {#if phase.kind === 'ready'}
    <div class="stage">
      <iframe bind:this={frame} class="frame" title={phase.page.title || t('picker.frame')} sandbox="allow-same-origin" srcdoc={phase.page.srcdoc} style:height="{frameHeight}px" onload={attach}></iframe>
      {#each marks as box}
        <div class="box mark" style:top="{box.top}px" style:left="{box.left}px" style:width="{box.width}px" style:height="{box.height}px"></div>
      {/each}
      {#if hover && picked.kind !== 'working'}
        <div class="box hover" style:top="{hover.top}px" style:left="{hover.left}px" style:width="{hover.width}px" style:height="{hover.height}px"></div>
      {/if}
    </div>
  {/if}
</main>
