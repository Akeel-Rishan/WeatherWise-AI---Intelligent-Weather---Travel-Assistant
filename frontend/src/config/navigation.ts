import { Compass, History, Info, LayoutDashboard, Map, MessagesSquare } from 'lucide-react';

export const navigation = [
  { href: '/', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/assistant', label: 'AI Assistant', icon: MessagesSquare },
  { href: '/travel-planner', label: 'Travel Planner', icon: Compass },
  { href: '/map', label: 'Weather Map', icon: Map },
  { href: '/history', label: 'Weather History', icon: History },
  { href: '/about', label: 'About', icon: Info },
] as const;

export const ROUTES = [
  ...navigation.map(({ href }) => href),
  '/travel-planner/compare',
  '/travel-planner/trip',
  '/history/saved',
] as const;
