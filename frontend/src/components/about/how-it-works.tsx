import { Check } from 'lucide-react';
import { HOW_IT_WORKS, DESIGN_PRINCIPLES } from '@/content/about';

export function HowItWorks() {
  return (
    <div className="grid min-w-0 gap-5">
      <ol role="list" className="grid min-w-0 gap-3 lg:grid-cols-3">
        {HOW_IT_WORKS.map(({ title, text }, index) => (
          <li key={title} className="flex min-w-0 gap-3 rounded-xl border bg-card p-4">
            <span
              aria-hidden="true"
              className="grid size-7 shrink-0 place-items-center rounded-full bg-accent text-xs font-semibold text-brand-text"
            >
              {index + 1}
            </span>
            <div className="min-w-0">
              <h3 className="text-sm leading-7 font-semibold">{title}</h3>
              <p className="text-sm leading-6 text-content-muted">{text}</p>
            </div>
          </li>
        ))}
      </ol>
      <div className="min-w-0 rounded-xl border-l-2 border-primary bg-accent/55 px-4 py-4 sm:px-5">
        <h3 className="mb-2 text-sm font-semibold">Design principles</h3>
        <ul className="grid gap-2 sm:grid-cols-2">
          {DESIGN_PRINCIPLES.map((item) => (
            <li key={item} className="flex items-start gap-2 text-sm leading-5 text-content-muted">
              <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-brand-text" />
              {item}
            </li>
          ))}
        </ul>
        <p className="mt-4 text-sm leading-6 font-medium">
          The AI explains results; calculations and rankings come from deterministic code.
        </p>
      </div>
    </div>
  );
}
