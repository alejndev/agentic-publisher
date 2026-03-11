import { Article } from '../types';
import { parseRSS } from '../rss';

// OpenAI no expone imagen en su RSS, se usa una estática como en el workflow original
const OPENAI_IMAGE = 'https://www.trecebits.com/wp-content/uploads/2023/03/openAI.webp';

export async function fetchOpenAI(): Promise<Article | null> {
  const res = await fetch('https://openai.com/news/rss.xml');
  const items = parseRSS(await res.text());
  if (!items.length) return null;

  const item = items[0];

  return {
    title: item.title,
    content: item.content.replace(/\n/g, ''),
    image: OPENAI_IMAGE,
    link: item.link,
    source: 'OpenAI',
  };
}
