<script lang="ts">
  import { app } from './state.svelte';
  import { WrongPassphraseError } from '../identity/keyring';
  import type { Passphrase } from '../contracts';
  import { t } from './i18n';

  let { onunlocked }: { onunlocked?: () => void } = $props();
  let pass = $state('');
  let busy = $state(false);
  let error = $state<string | null>(null);

  async function submit(e: SubmitEvent) {
    e.preventDefault();
    const session = app.session;
    if (!session) return;
    error = null;
    busy = true;
    await new Promise((r) => setTimeout(r, 40));
    try {
      await session.unlock(pass as Passphrase);
      pass = '';
      app.bump();
      onunlocked?.();
    } catch (err) {
      error = err instanceof WrongPassphraseError ? t('lock.wrong') : t('error.unexpected', { detail: err instanceof Error ? err.message : String(err) });
    } finally {
      busy = false;
    }
  }
</script>

{#if !app.session?.keyring}
  <p class="error" role="alert">{t('lock.nokeyring')}</p>
{:else}
  <form onsubmit={submit} class="stack">
    <div class="field">
      <label for="unlock-pass">{t('lock.label')}</label>
      <input id="unlock-pass" type="password" bind:value={pass} autocomplete="current-password" required />
    </div>
    {#if error}<p class="error" role="alert">{error}</p>{/if}
    {#if busy}<p role="status" class="hint">{t('lock.busy')}</p>{/if}
    <div class="row"><button class="primary" type="submit" disabled={busy}>{t('lock.submit')}</button></div>
  </form>
{/if}
