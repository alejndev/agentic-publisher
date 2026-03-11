interface ExtractionRule {
  key: string;
  selector: string;
  type: 'text' | 'attribute';
  attribute?: string;
}

export async function extractFromHtml(
  html: string,
  rules: ExtractionRule[]
): Promise<Record<string, string>> {
  const results: Record<string, string> = {};
  for (const rule of rules) results[rule.key] = '';

  const rewriter = new HTMLRewriter();

  for (const rule of rules) {
    const key = rule.key;

    if (rule.type === 'attribute' && rule.attribute) {
      const attr = rule.attribute;
      rewriter.on(rule.selector, {
        element(el) {
          if (!results[key]) {
            results[key] = el.getAttribute(attr) ?? '';
          }
        },
      });
    } else {
      rewriter.on(rule.selector, {
        text(chunk) {
          results[key] += chunk.text;
        },
      });
    }
  }

  await rewriter.transform(new Response(html)).text();

  for (const key of Object.keys(results)) {
    results[key] = results[key].trim();
  }

  return results;
}
