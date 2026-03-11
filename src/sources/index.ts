import { Article } from '../types';
import { fetchWired } from './wired';
import { fetchTechcrunch } from './techcrunch';
import { fetchAnthropic } from './anthropic';
import { fetchN8nBlog } from './n8n-blog';
import { fetchOpenAI } from './openai-news';
import { fetchSteinberger } from './steinberger';

export interface Source {
  name: string;
  fetch: () => Promise<Article | null>;
}

export function getSources(): Source[] {
  return [
    { name: 'Wired', fetch: fetchWired },
    { name: 'TechCrunch', fetch: fetchTechcrunch },
    { name: 'Anthropic', fetch: fetchAnthropic },
    { name: 'n8n Blog', fetch: fetchN8nBlog },
    { name: 'OpenAI', fetch: fetchOpenAI },
    { name: 'Steinberger', fetch: fetchSteinberger },
  ];
}
