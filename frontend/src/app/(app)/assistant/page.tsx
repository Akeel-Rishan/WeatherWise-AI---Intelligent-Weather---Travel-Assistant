import { Sparkles } from 'lucide-react';
import type { Metadata } from 'next';

import { ComingSoon } from '@/components/layout/coming-soon';
import { PageHeader } from '@/components/layout/page-header';

export const metadata: Metadata = { title: 'AI Assistant' };

export default function AssistantPage() {
  return (
    <>
      <PageHeader
        title="AI Assistant"
        description="Ask weather questions in natural language."
        icon={Sparkles}
      />
      <ComingSoon
        title="Weather conversations"
        description="Get answers about conditions, forecasts, and travel plans in a chat."
        icon={Sparkles}
      />
    </>
  );
}
