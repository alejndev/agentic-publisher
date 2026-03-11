import { Article } from '../types';
import { parseRSS } from '../rss';

function extractFirstUrl(text: string): string {
  const match = /https?:\/\/[^\s"'<>]+/.exec(text);
  return match ? match[0].replace(/["']/g, '') : '';
}

export async function fetchN8nBlog(): Promise<Article | null> {
  const res = await fetch('https://blog.n8n.io/rss/');
  const items = parseRSS(await res.text());
  if (!items.length) return null;

  const item = items[0];

  return {
    title: item.title,
    content: item.content.replace(/\n/g, ''),
    image: extractFirstUrl(item.content),
    link: item.link,
    source: 'n8n Blog',
  };
}
