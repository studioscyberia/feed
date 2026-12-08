import type { Connector } from '../contracts';
import { t } from '../app/i18n';
import { FeedParseError } from './feed-common';
import { fetchPage } from './page-fetch';
import { MAX_ELEMENTS } from './recipe-extract';
import { parseRecipe } from './recipe-parse';
import { defaultRecipeRunner, RecipeTimeoutError, type RecipeRunner } from './recipe-runner';

export { parseRecipe, RecipeError, type Recipe } from './recipe-parse';

export function makePageRecipe(run: RecipeRunner = defaultRecipeRunner): Connector {
  return {
    id: 'page-recipe',
    kinds: ['page'],
    async collect(source, ctx) {
      const text = source.params?.recipe;
      if (typeof text !== 'string') throw new FeedParseError(t('feed.recipe.error.stored'));
      const receta = parseRecipe(text);
      const page = new URL(receta.pagina);
      // Una receta es explícita sobre dónde está la página: no sigue redirecciones, que piden otra receta.
      const { html, finalUrl } = await fetchPage(ctx, page, {
        maxRedirects: 0,
        robotsMessage: (host) => t('feed.recipe.error.robots', { host }),
        redirectMessage: () => t('feed.recipe.error.redirect'),
      });

      // El HTML ajeno se analiza fuera del hilo de la interfaz (recipe-runner.ts).
      let result;
      try {
        result = await run({
          html, recipe: receta, finalUrl,
          maxTextChars: ctx.maxTextChars, source: source.id, now: ctx.now, transport: ctx.transport.kind,
        });
      } catch (error) {
        if (error instanceof RecipeTimeoutError) throw new FeedParseError(t('feed.recipe.error.timeout', { seconds: Math.round(error.ms / 1000) }), 'timeout');
        throw new FeedParseError(t('feed.recipe.error.worker', { detail: error instanceof Error ? error.message : String(error) }), 'unavailable');
      }
      if (!result.ok && result.error === 'too-many-elements') {
        throw new FeedParseError(t('feed.recipe.error.too-many-elements', { max: MAX_ELEMENTS.toLocaleString('es') }));
      }
      if (!result.ok) throw new FeedParseError(t('feed.recipe.error.no-entries'));
      return { items: result.items, state: ctx.state };
    },
  };
}

export const pageRecipe = makePageRecipe();
