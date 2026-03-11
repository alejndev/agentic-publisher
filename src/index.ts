import { Env } from './types';
import { getSources } from './sources';
import { isAlreadyPublished, markAsPublished } from './dedup';
import { generatePost } from './gemini';
import { publishToLinkedIn } from './linkedin';
import { buildAuthRedirect, handleCallback, getTokenStatus, checkTokenAndNotify } from './auth';

async function runPublisher(env: Env): Promise<void> {
  const sources = getSources();

  for (const source of sources) {
    try {
      console.log(`[${source.name}] Fetching...`);
      const article = await source.fetch();

      if (!article) {
        console.log(`[${source.name}] No article found`);
        continue;
      }

      if (await isAlreadyPublished(env, article)) {
        console.log(`[${source.name}] Already published: ${article.title}`);
        continue;
      }

      console.log(`[${source.name}] Generating post: ${article.title}`);
      const postText = await generatePost(env, article);

      console.log(`[${source.name}] Publishing to LinkedIn...`);
      await publishToLinkedIn(env, postText, article.image, article.link);

      await markAsPublished(env, article);
      console.log(`[${source.name}] Done ✓`);

    } catch (err) {
      console.error(`[${source.name}] Error:`, err instanceof Error ? err.message : err);
    }
  }
}

export default {
  async scheduled(event: ScheduledEvent, env: Env, ctx: ExecutionContext): Promise<void> {
    if (event.cron === '0 8 * * *') {
      // Cron diario: chequear si el token de LinkedIn está por vencer
      ctx.waitUntil(checkTokenAndNotify(env));
    } else {
      // Crons de publicación: 9h, 11h, 13h, 17h
      ctx.waitUntil(runPublisher(env));
    }
  },

  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const { pathname } = new URL(request.url);

    // Paso 1: visitar /auth → redirige a LinkedIn para autorizar
    if (pathname === '/auth') {
      return buildAuthRedirect(request, env);
    }

    // Paso 2: LinkedIn redirige aquí con el código → guarda los tokens en KV
    if (pathname === '/callback') {
      return handleCallback(request, env);
    }

    // Estado del token LinkedIn
    if (pathname === '/status') {
      return getTokenStatus(env);
    }

    // Trigger manual (útil para testing)
    if (pathname === '/run') {
      ctx.waitUntil(runPublisher(env));
      return new Response('Publisher iniciado', { status: 200 });
    }

    return new Response('agentic-publisher running', { status: 200 });
  },
};
