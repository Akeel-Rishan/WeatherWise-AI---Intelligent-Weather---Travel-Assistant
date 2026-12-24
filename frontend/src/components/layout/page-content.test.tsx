import { render, screen } from '@testing-library/react';
import { CloudSun, MessagesSquare } from 'lucide-react';
import { expect, test } from 'vitest';

import { ComingSoon } from '@/components/layout/coming-soon';
import { PageHeader } from '@/components/layout/page-header';

test('renders the page title and description under a single level-one heading', () => {
  render(
    <PageHeader title="AI Assistant" description="Ask about the weather." icon={MessagesSquare} />,
  );
  expect(screen.getByRole('heading', { level: 1, name: 'AI Assistant' })).toBeVisible();
  expect(screen.getByText('Ask about the weather.')).toBeVisible();
});

test('renders the upcoming section and its description', () => {
  render(<ComingSoon title="Local weather" description="See your forecast." icon={CloudSun} />);
  expect(screen.getByRole('heading', { level: 2, name: 'Local weather' })).toBeVisible();
  expect(screen.getByText('See your forecast.')).toBeVisible();
  expect(screen.getByText('Coming soon')).toBeVisible();
});
