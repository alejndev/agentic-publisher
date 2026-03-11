import { Env, Article } from './types';

export async function isAlreadyPublished(env: Env, article: Article): Promise<boolean> {
  const key = article.link.slice(0, 512);
  return (await env.PUBLISHED_POSTS.get(key)) !== null;
}

export async function markAsPublished(env: Env, article: Article): Promise<void> {
  const key = article.link.slice(0, 512);
  await env.PUBLISHED_POSTS.put(key, article.title, {
    expirationTtl: 60 * 60 * 24 * 90, // 90 días
  });
}
