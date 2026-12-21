'use client';

import { MessageText } from '@/components/assistant/message-text';
import { HeroCard } from '@/components/weather/hero-card';
import { Button } from '@/components/ui/button';
import { popularLocations } from '@/config/popular-locations';
import { colomboWeather } from '@/test/fixtures/weather/fixtures';

const longName = 'Llanfairpwllgwyngyllgogerychwyrndrobwllllantysiliogogogoch';
const place = {
  ...popularLocations[0],
  name: longName,
  displayName: longName + ', Wales',
  admin1: 'Wales',
};
const reading = {
  ...colomboWeather,
  current: { ...colomboWeather.current, temperature: -123.4, feelsLike: -150.1 },
};
const url = 'https://example.com/' + 'weather-and-travel/'.repeat(16);
const notes = 'Check the updates before leaving the accommodation. '.repeat(11).slice(0, 500);

export function ResponsiveStressPlayground() {
  return (
    <details className="min-w-0 rounded-xl border bg-card p-3">
      <summary className="min-h-11 cursor-pointer font-semibold">Responsive stress samples</summary>
      <div className="grid min-w-0 gap-3">
        <HeroCard location={place} weather={reading} onRefresh={() => undefined} />
        <Button
          variant="outline"
          type="button"
          className="h-auto min-h-11 justify-self-start whitespace-normal"
        >
          Standort für die Wettervorhersage auswählen
        </Button>
        <p className="wrap-anywhere">{notes}</p>
        <section
          tabIndex={0}
          aria-label="Scrollable 50-message stress transcript"
          className="max-h-72 overflow-y-auto overscroll-contain rounded-xl border p-3"
        >
          <ol className="min-w-0 space-y-2">
            {Array.from({ length: 50 }, (_, index) => (
              <li key={index}>
                <MessageText text={index + 1 + '. ' + url} />
              </li>
            ))}
          </ol>
        </section>
      </div>
    </details>
  );
}
