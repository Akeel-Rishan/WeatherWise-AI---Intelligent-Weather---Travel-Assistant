import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { z } from 'zod';
import allowlist from './a11y-allowlist.json' with { type: 'json' };

const entries = z
  .array(
    z.strictObject({
      ruleId: z.string().min(1),
      selector: z.string().min(1),
      wcag: z.string().min(1),
      reason: z.string().trim().min(30),
      owner: z.string().min(1),
      added: z.iso.date(),
    }),
  )
  .parse(allowlist);

export async function scan(page: Page) {
  const { violations, incomplete } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
    .analyze();
  const flatten = (rules: typeof violations) =>
    rules.flatMap((rule) =>
      rule.nodes.map((node) => {
        const selector = node.target
          .map((part) => (Array.isArray(part) ? part.join(' ') : part))
          .join(' → ');
        return {
          rule: rule.id,
          impact: node.impact ?? rule.impact ?? 'unknown',
          wcag: rule.tags.filter((tag) => /^wcag\d{3,}$/.test(tag)),
          selector,
          summary: node.failureSummary ?? rule.description,
          help: rule.helpUrl,
          allowlisted: entries.some(
            (entry) => entry.ruleId === rule.id && entry.selector === selector,
          ),
        };
      }),
    );
  return { violations: flatten(violations), incomplete: flatten(incomplete) };
}
