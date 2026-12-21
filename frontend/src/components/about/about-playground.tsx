'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { DEVELOPER, PM_ACCELERATOR, PRODUCT } from '@/content/about';
import { AboutStatusRows } from './system-status';
import { AboutWarning } from './about-warning';
import { PartnerCard } from './partner-card';

const cases = [
  { label: 'Ready', api: 'Connected', ai: 'Available' },
  { label: 'Fallback', api: 'Connected', ai: 'Fallback only' },
  { label: 'API unreachable', api: 'Unreachable', ai: 'Fallback only' },
  { label: 'Offline', api: 'Offline', ai: 'Offline' },
  { label: 'Checking', api: 'Checking', ai: 'Checking' },
] as const;

export function AboutPlayground() {
  const [complete, setComplete] = useState(false);
  const [fixture, setFixture] = useState<(typeof cases)[number]>(cases[0]);
  const partner = complete
    ? {
        ...PM_ACCELERATOR,
        name: 'Partner preview',
        description:
          'Sample description for the states playground.\n\nThis fixture shows how a second paragraph is displayed.',
        attributionText: 'Partner profile',
      }
    : PM_ACCELERATOR;
  return (
    <section aria-labelledby="about-playground" className="grid gap-3">
      <h2 id="about-playground" className="text-lg font-semibold">
        About page states
      </h2>
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          aria-pressed={complete}
          onClick={() => setComplete(!complete)}
        >
          Complete content fixture
        </Button>
        {cases.map((item) => (
          <Button
            key={item.label}
            type="button"
            variant={item === fixture ? 'default' : 'outline'}
            aria-pressed={item === fixture}
            onClick={() => setFixture(item)}
          >
            {item.label}
          </Button>
        ))}
      </div>
      <AboutWarning content={[DEVELOPER, partner]} />
      <PartnerCard partner={partner} />
      <AboutStatusRows
        version={PRODUCT.version}
        apiState={fixture.api}
        aiState={fixture.ai}
        loading={fixture.label === 'Checking'}
      />
    </section>
  );
}
