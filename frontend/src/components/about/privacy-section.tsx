import { ShieldAlert } from 'lucide-react';
import { PRIVACY } from '@/content/about';

export function PrivacySection() {
  const [shared, ...items] = PRIVACY;
  return (
    <div className="grid gap-5">
      <div className="flex items-start gap-3 rounded-xl border border-danger-text/25 bg-danger-surface p-4 text-danger-text sm:p-5">
        <ShieldAlert aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
        <div>
          <h3 className="mb-1 text-sm font-semibold">{shared.title}</h3>
          <p className="text-sm leading-6">{shared.text}</p>
        </div>
      </div>
      <ul className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
        {items.map(({ id, title, text }) => (
          <li key={id}>
            <h3 className="mb-1 text-sm font-semibold">{title}</h3>
            <p className="text-sm leading-6 text-content-muted">{text}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
