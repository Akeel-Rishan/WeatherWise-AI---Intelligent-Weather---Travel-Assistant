import { hasPlaceholders } from '@/content/about';

export function AboutWarning({ content }: { content: unknown }) {
  if (process.env.NODE_ENV !== 'development') return null;
  const fields = hasPlaceholders(content);
  if (!fields.length) return null;
  return (
    <aside
      aria-label="Incomplete About content"
      className="rounded-xl border border-danger-text/25 bg-danger-surface px-4 py-3 text-sm leading-6 text-danger-text"
    >
      <p className="font-semibold">About content needs attention</p>
      <ul className="list-disc pl-5">
        {fields.map((field) => (
          <li key={field}>{field}</li>
        ))}
      </ul>
    </aside>
  );
}
