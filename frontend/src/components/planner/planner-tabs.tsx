'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
export const PLANNER_TABS = [
  { id: 'activities', label: 'Activities', href: '/travel-planner' },
  { id: 'compare', label: 'Compare', href: '/travel-planner/compare' },
  { id: 'trip', label: 'Trip plan', href: '/travel-planner/trip' },
];
export function PlannerTabs() {
  const pathname = usePathname();
  if (PLANNER_TABS.length < 2) return null;
  return (
    <nav aria-label="Travel planner sections" className="flex flex-wrap gap-2">
      {PLANNER_TABS.map((tab) => (
        <Link
          key={tab.id}
          href={tab.href}
          aria-current={pathname === tab.href ? 'page' : undefined}
          className="inline-flex min-h-11 items-center rounded-lg border px-4 py-2 aria-[current=page]:border-primary aria-[current=page]:bg-accent"
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
