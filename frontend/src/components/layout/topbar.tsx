import { Logo } from '@/components/layout/logo';
import { MobileNav } from '@/components/layout/mobile-nav';
import { SettingsMenu } from '@/components/layout/settings-menu';
import { ThemeToggle } from '@/components/layout/theme-toggle';
import { UnitSelector } from '@/components/layout/unit-selector';
import { GeolocateButton } from '@/components/location/geolocate-button';
import { LocationSearch } from '@/components/location/location-search';

export function Topbar() {
  return (
    <header
      data-app-header
      className="sticky top-0 z-20 border-b bg-card/95 pt-[env(safe-area-inset-top)] backdrop-blur-md"
    >
      <div className="mx-auto grid max-w-7xl grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-3 px-4 py-3 sm:min-h-[68px] sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:gap-x-4 md:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,30rem)_minmax(13rem,1fr)] xl:px-8">
        <div className="flex min-w-0 items-center gap-1 sm:gap-2 lg:hidden">
          <MobileNav />
          <Logo compact />
        </div>
        <div className="relative col-span-2 col-start-1 row-start-2 min-w-0 sm:col-span-1 sm:col-start-2 sm:row-start-1">
          <LocationSearch variant="topbar" />
        </div>
        <div className="col-start-2 row-start-1 flex shrink-0 items-center justify-end gap-1 sm:col-start-3">
          <GeolocateButton variant="icon" className="hidden sm:inline-flex" />
          <UnitSelector />
          <div className="hidden sm:block">
            <ThemeToggle />
          </div>
          <SettingsMenu />
        </div>
      </div>
    </header>
  );
}
