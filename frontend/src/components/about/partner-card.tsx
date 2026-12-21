import { Card } from '@/components/ui/card';
import { PM_ACCELERATOR, filledText } from '@/content/about';
import { ExternalLink } from './external-link';

export function PartnerCard({
  partner = PM_ACCELERATOR,
}: {
  partner?: { name: string; description: string; linkedinUrl: string; attributionText: string };
}) {
  const description = filledText(partner.description);
  const linkedIn = filledText(partner.linkedinUrl);
  return (
    <Card className="h-full gap-3 p-4 sm:p-5">
      <h3 className="font-semibold">{partner.name}</h3>
      {description && (
        <div className="space-y-3 text-sm leading-6 wrap-anywhere text-content-muted">
          {description
            .trim()
            .split(/\r?\n[\t ]*\r?\n/)
            .filter(Boolean)
            .map((paragraph, index) => (
              <p className="whitespace-pre-line" key={index}>
                {paragraph}
              </p>
            ))}
        </div>
      )}
      <p className="text-sm leading-6 text-content-muted">
        WeatherWise AI was built as a technical assessment for PM Accelerator.
      </p>
      {linkedIn && (
        <p className="mt-auto border-t pt-3 text-sm">
          <ExternalLink href={linkedIn}>{partner.attributionText}</ExternalLink>
        </p>
      )}
    </Card>
  );
}
