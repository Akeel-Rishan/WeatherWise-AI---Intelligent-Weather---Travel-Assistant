import { GraduationCap } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { Card } from '@/components/ui/card';
import { DEVELOPER, filledText } from '@/content/about';
import { ExternalLink } from './external-link';

export function DeveloperCard({
  developer = DEVELOPER,
}: {
  developer?: {
    fullName: string;
    university: string;
    programme?: string;
    github: { handle: string; url: string };
    repo?: string;
    role: string;
  };
}) {
  const name = filledText(developer.fullName) ?? developer.role;
  const initials = name
    .trim()
    .split(/\s+/)
    .map((part) => Array.from(part)[0])
    .join('')
    .toUpperCase();
  const university = filledText(developer.university);
  const programme = filledText(developer.programme);
  const github = filledText(developer.github.url);
  const repo = filledText(developer.repo);
  const linkClass = cn(
    buttonVariants({ variant: 'outline' }),
    'min-h-11 whitespace-normal text-foreground no-underline',
  );
  return (
    <Card className="gap-4 p-4 sm:p-5">
      <div className="flex flex-wrap items-start gap-4">
        <span
          aria-hidden="true"
          className="grid size-12 shrink-0 place-items-center rounded-2xl bg-accent text-sm font-semibold text-brand-text"
        >
          {initials}
        </span>
        <div className="min-w-0 space-y-1">
          <h3 className="wrap-anywhere font-semibold">{name}</h3>
          <p className="text-sm text-content-muted">{developer.role}</p>
          {university && (
            <p className="flex items-start gap-2 text-sm leading-6">
              <GraduationCap aria-hidden="true" className="mt-1 size-4 shrink-0 text-brand-text" />
              {university}
            </p>
          )}
          {programme && <p className="text-sm leading-6 text-content-muted">{programme}</p>}
        </div>
      </div>
      {(github || repo) && (
        <div className="flex flex-wrap gap-x-4 gap-y-2 border-t pt-3 text-sm">
          {github && (
            <ExternalLink href={github} className={linkClass}>
              <span>GitHub profile</span>
              <span className="sr-only"> for {developer.github.handle}</span>
            </ExternalLink>
          )}
          {repo && (
            <ExternalLink href={repo} className={linkClass}>
              Repository<span className="sr-only"> for WeatherWise AI</span>
            </ExternalLink>
          )}
        </div>
      )}
    </Card>
  );
}
