'use client';

import { Component, type ErrorInfo, type ReactNode } from 'react';

import { errorView } from '@/lib/errors';

import { ErrorState } from './error-state';

export class SectionErrorBoundary extends Component<
  {
    children: ReactNode;
    label: string;
    resetKey?: string;
    onReset?: () => void;
    retryLabel?: string;
  },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    if (process.env.NODE_ENV === 'development') console.error(error, info.componentStack);
  }

  componentDidUpdate(previous: Readonly<typeof this.props>) {
    if (this.state.failed && this.props.resetKey !== previous.resetKey)
      this.setState({ failed: false });
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <ErrorState
        variant="compact"
        titleLevel="h3"
        error={errorView('unknown', {
          title: `Couldn't display ${this.props.label}`,
          message: 'Reload this section to try again.',
        })}
        retryLabel={this.props.retryLabel ?? 'Reload this section'}
        onRetry={() => {
          this.setState({ failed: false });
          this.props.onReset?.();
        }}
      />
    );
  }
}
