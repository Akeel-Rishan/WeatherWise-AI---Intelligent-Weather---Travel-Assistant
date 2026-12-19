'use client';

import { Check, Copy } from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';

import { useAnnounce } from './live-region';

export function ErrorReference({ value }: { value: string }) {
  const announce = useAnnounce();
  const [copied, setCopied] = useState<string>();

  async function copyReference() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(value);
      announce('Reference copied.');
    } catch {
      announce('Could not copy the reference.');
    }
  }

  return (
    <div className="mt-1 flex flex-wrap items-center gap-x-1 text-xs text-content-muted">
      <span className="break-all">Reference: {value}</span>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="size-10"
        aria-label="Copy reference"
        onClick={() => void copyReference()}
      >
        {copied === value ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
      </Button>
    </div>
  );
}
