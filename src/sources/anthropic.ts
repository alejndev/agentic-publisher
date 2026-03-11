import { Article } from '../types';
import { extractFromHtml } from '../html';

const HEADERS = { 'User-Agent': 'Mozilla/5.0 (compatible; Publisher/1.0)' };

export async function fetchAnthropic(): Promise<Article | null> {
  const newsRes = await fetch('https://www.anthropic.com/news', { headers: HEADERS });
  const linkData = await extractFromHtml(await newsRes.text(), [
    {
      key: 'link',
      selector: '#main-content > article > section:nth-child(3) > div:nth-child(2) > div > div > ul > li a',
      type: 'attribute',
      attribute: 'href',
    },
  ]);

  if (!linkData['link']) return null;

  const fullLink = `https://www.anthropic.com${linkData['link']}`;
  const articleRes = await fetch(fullLink, { headers: HEADERS });
  const extracted = await extractFromHtml(await articleRes.text(), [
    { key: 'image', selector: 'meta[property="og:image"]', type: 'attribute', attribute: 'content' },
    { key: 'content', selector: '#main-content>article>div:nth-child(2)>article>div>div', type: 'text' },
    { key: 'title', selector: 'h1', type: 'text' },
  ]);

  return {
    title: extracted['title'],
    content: extracted['content'],
    image: extracted['image'],
    link: fullLink,
    source: 'Anthropic',
  };
}
