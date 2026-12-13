<script lang="ts">
  /** «Dirección de tu Feed»: lo único que las extensiones recuerdan (ADR 0016). Común a las dos ventanas. */
  import { t } from '../app/i18n';
  import { saveInstance, type KeyValueStore } from './settings';

  let { store, instance = $bindable() }: { store: KeyValueStore; instance: string } = $props();

  let draft = $state(instance);
  let message = $state<string | null>(null);
  let problem = $state<string | null>(null);

  // Cuando la ventana carga la dirección guardada, el borrador la sigue (hasta que la persona lo cambie).
  $effect(() => {
    draft = instance;
  });

  async function save(event: SubmitEvent) {
    event.preventDefault();
    message = problem = null;
    const saved = await saveInstance(store, draft);
    if (!saved) {
      problem = t('extension.instance.invalid');
      return;
    }
    instance = draft = saved;
    message = t('extension.instance.saved');
  }
</script>

<details>
  <summary>{t('extension.instance.title')}</summary>
  <form onsubmit={save} class="stack">
    <div class="field">
      <label for="instance">{t('extension.instance.label')}</label>
      <input id="instance" type="text" inputmode="url" bind:value={draft} autocomplete="off" aria-describedby="instance-hint" required />
      <p id="instance-hint" class="hint">{t('extension.instance.hint')}</p>
    </div>
    <div class="row"><button type="submit">{t('extension.instance.save')}</button></div>
    {#if message}<p class="ok" role="status">{message}</p>{/if}
    {#if problem}<p class="error" role="alert">{problem}</p>{/if}
  </form>
</details>
