import Link from 'next/link';
export const PLANNER_TABS = [{ id: 'activities', label: 'Activities', href: '/travel-planner' }];
export function PlannerTabs() {
  if (PLANNER_TABS.length < 2) return null;
  return (
    <nav aria-label="Travel planner sections" className="flex flex-wrap gap-2">
      {PLANNER_TABS.map((tab) => (
        <Link key={tab.id} href={tab.href} className="rounded-lg border px-4 py-2">
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
