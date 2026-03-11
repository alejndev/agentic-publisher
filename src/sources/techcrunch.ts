import { Article } from '../types';
import { parseRSS } from '../rss';
import { extractFromHtml } from '../html';

const HEADERS = { 'User-Agent': 'Mozilla/5.0 (compatible; Publisher/1.0)' };

export async function fetchTechcrunch(): Promise<Article | null> {
  const rssRes = await fetch('https://techcrunch.com/category/artificial-intelligence/feed/');
  const items = parseRSS(await rssRes.text());
  if (!items.length) return null;

  const item = items[0];
  const articleRes = await fetch(item.link, { headers: HEADERS });
  const extracted = await extractFromHtml(await articleRes.text(), [
    { key: 'image', selector: 'meta[property="og:image"]', type: 'attribute', attribute: 'content' },
    { key: 'content', selector: '.entry-content.wp-block-post-content.is-layout-constrained.wp-block-post-content-is-layout-constrained', type: 'text' },
  ]);

  return {
    title: item.title,
    content: extracted['content'] || item.content,
    image: extracted['image'],
    link: item.link,
    source: 'TechCrunch',
  };
}
