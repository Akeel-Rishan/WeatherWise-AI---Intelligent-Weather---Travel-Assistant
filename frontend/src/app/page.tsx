'use client';

import { useQuery } from '@tanstack/react-query';
import { LoaderCircle } from 'lucide-react';
import { z } from 'zod';

import { apiFetch } from '@/lib/api';

const healthSchema = z.object({
  status: z.literal('ok'),
  service: z.literal('weatherwise-api'),
  uptime: z.number().nonnegative(),
  timestamp: z.iso.datetime(),
});

export default function Home() {
  const health = useQuery({
    queryKey: ['backend-health'],
    queryFn: ({ signal }) => apiFetch('/api/health', healthSchema, signal),
    networkMode: 'always',
    retry: false,
    refetchInterval: (query) => (query.state.status === 'success' ? 30_000 : false),
  });

  return (
    <main className="grid min-h-dvh place-items-center bg-slate-100 p-4 text-slate-950 sm:p-8 dark:bg-slate-950 dark:text-slate-50">
      <section
        aria-labelledby="app-name"
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8 dark:border-slate-700 dark:bg-slate-900"
      >
        <h1 id="app-name" className="text-3xl font-semibold tracking-tight">
          WeatherWise AI
        </h1>
        <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">
          Know the Weather. Plan Smarter. Travel Better.
        </p>
        <div className="mt-6 border-t border-slate-200 pt-5 dark:border-slate-700">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <h2 className="text-sm font-semibold">Backend status</h2>
            <div role="status" className="text-sm">
              {health.isPending || (health.isError && health.isFetching) ? (
                <span className="inline-flex items-center gap-2 text-slate-600 dark:text-slate-300">
                  <LoaderCircle aria-hidden="true" className="size-4 motion-safe:animate-spin" />
                  Checking…
                </span>
              ) : health.isError ? (
                <span className="rounded-full bg-red-100 px-3 py-1 font-medium text-red-800 dark:bg-red-950 dark:text-red-200">
                  Disconnected
                </span>
              ) : (
                <span className="inline-flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-emerald-100 px-3 py-1 font-medium text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
                    Connected
                  </span>
                  <span className="text-slate-600 tabular-nums dark:text-slate-300">
                    Uptime {Math.floor(health.data.uptime)}s
                  </span>
                </span>
              )}
            </div>
          </div>
          {health.isError && !health.isFetching && (
            <div className="mt-4">
              <p className="text-sm leading-6 wrap-break-word text-slate-700 dark:text-slate-200">
                {health.error.message}
              </p>
              <button
                type="button"
                onClick={() => void health.refetch()}
                className="mt-3 cursor-pointer rounded-md border border-slate-300 px-4 py-2 text-sm font-medium hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:border-slate-600 dark:hover:bg-slate-800 dark:focus-visible:outline-blue-400"
              >
                Retry
              </button>
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
