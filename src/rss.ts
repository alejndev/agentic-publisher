export interface RSSItem {
  title: string;
  link: string;
  content: string;
}

function extractTag(xml: string, tag: string): string {
  // Try CDATA
  const cdata = new RegExp(`<${tag}[^>]*><!\\[CDATA\\[([\\s\\S]*?)\\]\\]><\\/${tag}>`, 'i').exec(xml);
  if (cdata) return cdata[1];

  // Try plain text
  const plain = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i').exec(xml);
  if (plain) return plain[1].trim();

  // Try Atom <link href="..."/>
  if (tag === 'link') {
    const href = /<link[^>]+href="([^"]+)"/.exec(xml);
    if (href) return href[1];
  }

  return '';
}

export function parseRSS(xml: string): RSSItem[] {
  const items: RSSItem[] = [];

  const rssItems = xml.match(/<item[^>]*>[\s\S]*?<\/item>/gi) ?? [];
  const atomEntries = xml.match(/<entry[^>]*>[\s\S]*?<\/entry>/gi) ?? [];
  const elements = rssItems.length > 0 ? rssItems : atomEntries;

  for (const el of elements) {
    const title = extractTag(el, 'title');
    const link = extractTag(el, 'link');
    const content =
      extractTag(el, 'content:encoded') ||
      extractTag(el, 'content') ||
      extractTag(el, 'description') ||
      extractTag(el, 'summary');

    if (title && link) {
      items.push({ title, link, content });
    }
  }

  return items;
}
