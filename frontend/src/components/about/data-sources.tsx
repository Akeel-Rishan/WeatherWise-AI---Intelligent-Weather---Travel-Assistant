import { DATA_SOURCES } from '@/content/about';
import { ExternalLink } from './external-link';

export function DataSources() {
  return (
    <>
      <p className="mb-4 text-sm leading-6 text-content-muted">
        Weather data is cached briefly to respect provider limits.
      </p>
      <dl className="divide-y rounded-xl border bg-card px-4 sm:px-5">
        {DATA_SOURCES.map((item) => (
          <div key={item.name} className="min-w-0 py-3.5 text-sm leading-6">
            <dt className="font-semibold">{item.name}</dt>
            <dd className="space-y-1 text-content-muted">
              <p>
                {item.usedFor} {'note' in item && item.note}
              </p>
              <div className="flex min-w-0 flex-wrap gap-x-3 gap-y-1">
                <ExternalLink href={item.url}>{item.attribution}</ExternalLink>
                {'licenseUrl' in item && (
                  <ExternalLink href={item.licenseUrl}>{item.licenseLabel}</ExternalLink>
                )}
              </div>
            </dd>
          </div>
        ))}
      </dl>
    </>
  );
}

export function AboutCredits({ year, name }: { year: number; name?: string }) {
  const [weather, places] = DATA_SOURCES;
  return (
    <footer className="flex flex-wrap gap-x-4 gap-y-1 border-t pt-4 text-xs leading-6 text-content-muted">
      {name && (
        <span>
          © {year} {name}
        </span>
      )}
      <span className="font-medium">Credits</span>
      <ExternalLink href={weather.url}>{weather.attribution}</ExternalLink>
      <ExternalLink href={places.url}>{places.attribution}</ExternalLink>
    </footer>
  );
}
