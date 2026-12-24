import { StarterCards } from './starter-cards';

export function EmptyState({
  location,
  online,
  onSend,
}: {
  location?: string;
  online: boolean;
  onSend: (value: string) => void;
}) {
  return (
    <section className="w-full py-4 sm:py-8">
      <h2 className="max-w-xl text-2xl leading-tight font-semibold tracking-tight text-balance sm:text-3xl">
        Ask about the weather, your plans, or your trip
      </h2>
      <p className="mt-2 mb-5 max-w-prose text-sm leading-relaxed text-pretty text-content-muted sm:mb-6">
        {location
          ? `Questions without a place use ${location}.`
          : 'Include a place in your question to get local weather.'}
      </p>
      <StarterCards hasLocation={Boolean(location)} disabled={!online} onSend={onSend} />
    </section>
  );
}
