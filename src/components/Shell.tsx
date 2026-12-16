import { logout } from "@/app/kiru/actions";
import { LogOut } from "lucide-react";
import { Logo } from "./Logo";
import { NavLink, SubNav } from "./NavLink";
import { PageTransition } from "./PageTransition";
import { SoundToggle } from "./Sfx";
import { MusicToggle } from "./Music";
import { ThemeToggle } from "./ThemeToggle";
import { Tour, TourButton, type TourStep } from "./Tour";
import { Shortcuts } from "./Shortcuts";
import { DensityToggle } from "./DensityToggle";

export type NavItem = { href: string; label: string; short?: string; icon: React.ReactNode; exact?: boolean; sub?: { href: string; label: string }[] };

/** Sidebar on desktop; on phones a compact top bar and a bottom tab bar. */
export function Shell({
  nav,
  subtitle,
  aside,
  user,
  tour,
  floating,
  compact,
  children,
}: {
  nav: NavItem[];
  subtitle?: string;
  aside?: React.ReactNode;
  user: { name: string; note: string };
  tour: { key: string; steps: TourStep[] };
  /** Fixed-position extras (the chat). Outside the page wrapper: its entry animation would pin them to the page instead of the screen. */
  floating?: React.ReactNode;
  /** Teacher only: the density switch is shown and the page follows it (undefined: no switch, roomy). */
  compact?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div data-density={compact ? "compact" : undefined} className="mx-auto flex max-w-[1500px] flex-col gap-4 p-3 sm:gap-6 sm:p-6 lg:flex-row">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-2xl focus:bg-gold focus:px-5 focus:py-3 focus:font-bold focus:text-on-gold">
        Негізгі мазмұнға өту
      </a>
      {/* Phone: one compact bar on top, navigation in a thumb-reach bar at the bottom. */}
      <aside className="card flex shrink-0 items-center justify-between gap-3 p-3 lg:sticky lg:top-6 lg:h-[calc(100dvh-3rem)] lg:w-64 lg:flex-col lg:items-stretch lg:justify-start lg:gap-4 lg:p-5">
        {/* The theme switch sits at the very top: next to the logo on a laptop, in the top bar on a phone. */}
        <div className="flex min-w-0 items-center gap-2 px-1 lg:flex-col lg:items-stretch lg:gap-3 lg:pt-1">
          <Logo subtitle={subtitle} />
          <ThemeToggle />
        </div>
        <nav aria-label="Негізгі мәзір" className="hidden flex-col gap-1 lg:flex">
          {nav.map((n) => (
            <div key={n.href} className="contents">
              <NavLink href={n.href} exact={n.exact}>
                <span className="wiggle bounce shrink-0 [&>svg]:size-5" aria-hidden="true">
                  {n.icon}
                </span>
                <span>{n.label}</span>
              </NavLink>
              {n.sub && <SubNav parent={n.href} items={n.sub} />}
            </div>
          ))}
        </nav>
        <div className="flex items-center gap-1 lg:mt-auto lg:flex-col lg:items-stretch lg:gap-3">
          {aside && <div className="hidden lg:block">{aside}</div>}
          {/* Help, sounds and music: one row of icons (names in tooltips) so the sidebar fits a laptop screen. */}
          <div className="flex items-center gap-1 lg:justify-around [&_span]:sr-only">
            <TourButton storageKey={tour.key} />
            <SoundToggle />
            {compact !== undefined && <DensityToggle compact={compact} />}
            <MusicToggle />
          </div>
          <div className="flex items-center gap-3 rounded-2xl lg:bg-soft lg:p-3">
            <span className="hidden size-10 shrink-0 place-items-center rounded-full bg-primary font-bold text-on-color lg:grid" aria-hidden="true">
              {user.name[0]}
            </span>
            <span className="hidden min-w-0 flex-1 lg:block">
              <span className="block font-bold leading-tight">{user.name}</span>
              <span className="block text-xs text-muted">{user.note}</span>
            </span>
            <form action={logout}>
              <button className="grid size-11 place-items-center rounded-full text-muted hover:bg-surface hover:text-ink" aria-label={`Шығу (${user.name})`}>
                <LogOut className="size-5" aria-hidden="true" />
              </button>
            </form>
          </div>
        </div>
      </aside>
      <main id="main" className="min-w-0 flex-1 pb-24 lg:pb-0">
        <PageTransition>{children}</PageTransition>
      </main>
      <div className="print:hidden">{floating}</div>
      <Tour storageKey={tour.key} steps={tour.steps} />
      <Shortcuts nav={nav.map(({ href, label }) => ({ href, label }))} />
      <nav aria-label="Негізгі мәзір" className="fixed inset-x-0 bottom-0 z-40 border-t-2 border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden">
        <div className="mx-auto grid max-w-lg" style={{ gridTemplateColumns: `repeat(${nav.length}, minmax(0, 1fr))` }}>
          {nav.map((n) => (
            <NavLink key={n.href} href={n.href} exact={n.exact} tab>
              <span className="bounce grid h-8 w-14 place-items-center rounded-full transition-colors group-aria-[current=page]:bg-accent-soft [&>svg]:size-6" aria-hidden="true">
                {n.icon}
              </span>
              <span>{n.short ?? n.label}</span>
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
