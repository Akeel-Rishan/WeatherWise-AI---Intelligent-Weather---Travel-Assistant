import { LIMITATIONS } from '@/content/about';

export function LimitationsSection() {
  return (
    <dl className="grid gap-3">
      {LIMITATIONS.map(({ id, title, text }) => (
        <div
          key={id}
          className="grid min-w-0 gap-1 text-sm leading-6 sm:grid-cols-[10rem_minmax(0,1fr)] sm:gap-4"
        >
          <dt className="font-medium">{title}</dt>
          <dd className="text-content-muted">{text}</dd>
        </div>
      ))}
    </dl>
  );
}
