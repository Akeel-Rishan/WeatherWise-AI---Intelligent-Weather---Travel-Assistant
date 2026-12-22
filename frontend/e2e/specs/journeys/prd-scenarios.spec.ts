import { test, expect } from '../../fixtures/test';

const personas = [
  {
    name: 'Akeel',
    question: 'I have lectures today. When should I play cricket in Colombo?',
    tool: 'Activity suitability',
    card: /^Activity suitability/,
  },
  {
    name: 'Sarah',
    question:
      'I want to travel this weekend. Compare Ella, Kandy and Nuwara Eliya for outdoor sightseeing.',
    tool: 'Destination comparison',
    card: /^Destination comparison/,
  },
  {
    name: 'Daniel',
    question: 'Find a two-hour window in Colombo tomorrow with the lowest chance of rain.',
    tool: 'Hourly forecast',
    card: /^Hourly forecast/,
  },
  {
    name: 'Amanda',
    question: 'Is Saturday suitable for an outdoor event in Colombo?',
    tool: 'Activity suitability',
    card: /^Activity suitability/,
  },
];

for (const persona of personas) {
  test('[US-09][F04] PRD scenario for ' + persona.name + ' @journey', async ({ app, page }) => {
    await app.goto('/assistant');
    await page.getByRole('textbox', { name: 'Message the assistant' }).fill(persona.question);
    await page.getByRole('button', { name: 'Send message' }).click();
    await expect(page.getByRole('region', { name: persona.card })).toBeVisible();
    await page.getByRole('button', { name: 'Details' }).click();
    await expect(page.getByText('Figures checked against live data')).toBeVisible();
    const tools = page.getByRole('list', { name: 'Tools used' }).getByRole('listitem');
    await expect(tools).toHaveCount(1);
    await expect(tools).toContainText(persona.tool);
  });
}
