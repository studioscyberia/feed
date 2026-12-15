<script lang="ts">
  /**
   * TODO(human): el componente que pinta el porqué de una entrada a partir de su ruta.
   * Esta versión lista cada paso traducido, separado por «·». Reescríbela a tu gusto: ¿una frase
   * corrida?, ¿una lista?, ¿el paso por el que pasó, enlazado a la fuente?
   * Cada paso es una clave de mensaje (`why.*`) con argumentos; nunca un número ni un puntaje.
   */
  import type { RouteStep } from '../contracts';
  import { t } from './i18n';

  let { route, sourceTitle }: { route: RouteStep[]; sourceTitle?: (id: string) => string } = $props();

  function text(step: RouteStep): string {
    const args: Record<string, string | number> = { ...(step.args ?? {}) };
    if (step.key === 'why.novelty.source' && typeof step.through === 'string') args.source = sourceTitle?.(step.through) ?? '?';
    return t(step.key, args);
  }
</script>

<p class="why">
  <span class="label">{t('feed.entry.why')}</span>
  {#each route as step, i}{i > 0 ? ' · ' : ' '}{text(step)}{/each}
</p>

<style>
  /* Una línea de datos: una regla del color de la luz a la izquierda, como el hilo del que viene. */
  .why { margin: 0.7rem 0 0.4rem; padding-left: 0.75rem; border-left: 2px solid color-mix(in srgb, var(--light) 55%, transparent); font: 400 0.8125rem/1.55 var(--mono); color: var(--muted); }
  .label { font-weight: 500; color: var(--light); }
</style>
