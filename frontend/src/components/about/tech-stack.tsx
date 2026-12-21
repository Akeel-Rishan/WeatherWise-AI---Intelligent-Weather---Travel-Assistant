import { Card } from '@/components/ui/card';
import { TECH_STACK } from '@/content/about';
import { ExternalLink } from './external-link';

export function TechStack() {
  return (
    <div className="grid min-w-0 gap-3 md:grid-cols-2">
      {TECH_STACK.map(({ id, title, items }) => (
        <Card key={id} className="min-w-0 gap-3 self-start p-4 sm:p-5">
          <h3 className="font-semibold">{title}</h3>
          <dl className="grid gap-2.5 text-sm leading-5">
            {items.map(({ name, purpose, url }) => (
              <div className="min-w-0" key={name}>
                <dt>
                  <ExternalLink href={url}>{name}</ExternalLink>
                </dt>
                <dd className="mt-0.5 text-content-muted">{purpose}</dd>
              </div>
            ))}
          </dl>
        </Card>
      ))}
    </div>
  );
}
