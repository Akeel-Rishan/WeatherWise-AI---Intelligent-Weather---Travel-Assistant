import type { ReactNode } from 'react';
import { ABOUT_SECTIONS } from '@/content/about';

export function AboutSection({
  id,
  children,
}: {
  id: (typeof ABOUT_SECTIONS)[number]['id'];
  children: ReactNode;
}) {
  const section = ABOUT_SECTIONS.find((section) => section.id === id);
  return (
    <section
      id={id}
      aria-labelledby={id + '-heading'}
      className="min-w-0 scroll-mt-32 border-t pt-7 sm:scroll-mt-24 sm:pt-9"
    >
      <h2
        id={id + '-heading'}
        className="mb-4 text-xl leading-tight font-semibold tracking-tight sm:mb-5 sm:text-2xl"
      >
        {section?.title}
      </h2>
      {children}
    </section>
  );
}
