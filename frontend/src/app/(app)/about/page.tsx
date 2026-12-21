import type { Metadata } from 'next';
import { AboutHero } from '@/components/about/about-hero';
import { AboutSection } from '@/components/about/about-section';
import { AboutWarning } from '@/components/about/about-warning';
import { CapabilityGrid } from '@/components/about/capability-grid';
import { AboutCredits, DataSources } from '@/components/about/data-sources';
import { DeveloperCard } from '@/components/about/developer-card';
import { HowItWorks } from '@/components/about/how-it-works';
import { LimitationsSection } from '@/components/about/limitations-section';
import { PageToc } from '@/components/about/page-toc';
import { PartnerCard } from '@/components/about/partner-card';
import { PrivacySection } from '@/components/about/privacy-section';
import { AboutSystemStatus } from '@/components/about/system-status';
import { TechStack } from '@/components/about/tech-stack';
import {
  ABOUT_SECTIONS,
  DEVELOPER,
  LINKS,
  PM_ACCELERATOR,
  PRODUCT,
  filledText,
} from '@/content/about';

import './about.css';

const title = 'About · ' + PRODUCT.name;
export const metadata: Metadata = {
  title: { absolute: title },
  description: PRODUCT.summary,
  openGraph: { title, description: PRODUCT.summary, type: 'website' },
};

export default function AboutPage() {
  return (
    <div
      id="about-print-root"
      className="mx-auto grid max-w-6xl min-w-0 gap-6 lg:grid-cols-[minmax(0,1fr)_9.5rem] xl:grid-cols-[minmax(0,1fr)_11rem] xl:gap-8"
    >
      <div className="grid max-w-4xl min-w-0 gap-7 sm:gap-9">
        <AboutHero />
        <AboutWarning content={[DEVELOPER, PM_ACCELERATOR]} />
        <AboutSection id="capabilities">
          <CapabilityGrid />
        </AboutSection>
        <AboutSection id="how-it-works">
          <HowItWorks />
        </AboutSection>
        <div className="grid min-w-0 gap-7 sm:gap-x-4 md:grid-cols-2">
          <AboutSection id="developer">
            <DeveloperCard />
          </AboutSection>
          <AboutSection id="pm-accelerator">
            <PartnerCard />
          </AboutSection>
        </div>
        <AboutSection id="technologies">
          <TechStack />
        </AboutSection>
        <AboutSection id="data-sources">
          <DataSources />
        </AboutSection>
        <AboutSection id="privacy">
          <PrivacySection />
        </AboutSection>
        <AboutSection id="limitations">
          <LimitationsSection />
        </AboutSection>
        <AboutSection id="system-status">
          <AboutSystemStatus
            version={PRODUCT.version}
            apiDocs={LINKS.apiDocs}
            repository={filledText(LINKS.repository)}
          />
        </AboutSection>
        <AboutCredits year={new Date().getFullYear()} name={filledText(DEVELOPER.fullName)} />
      </div>
      <PageToc sections={ABOUT_SECTIONS} />
    </div>
  );
}
