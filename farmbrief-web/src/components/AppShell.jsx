import { NavLink, Outlet } from 'react-router-dom';
import { LayoutDashboard, Settings as SettingsIcon, Droplets } from 'lucide-react';

const NAV_ITEMS = [
  { to: '/', label: 'Today', icon: LayoutDashboard, end: true },
  { to: '/settings', label: 'Settings', icon: SettingsIcon },
];

export default function AppShell() {
  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-[var(--color-wheat)]">
      {/* Desktop sidebar */}
      <aside className="hidden md:flex md:w-60 md:flex-col md:shrink-0 bg-[var(--color-leaf)] text-[var(--color-wheat)] px-5 py-6">
        <div className="flex items-center gap-2 mb-10 px-1">
          <Droplets size={22} className="text-[var(--color-water-light)]" strokeWidth={2.5} />
          <span className="font-display font-extrabold text-lg tracking-tight">FarmBrief</span>
        </div>
        <nav className="flex flex-col gap-1">
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${isActive ? 'bg-[var(--color-leaf-light)] text-white' : 'text-[var(--color-wheat)]/75 hover:bg-[var(--color-leaf-light)]/50 hover:text-white'
                }`
              }
            >
              <Icon size={18} strokeWidth={2} />
              {label}
            </NavLink>
          ))}
        </nav>
        <p className="mt-auto text-[11px] text-[var(--color-wheat)]/50 px-1 leading-relaxed">
          Built on FAO-56 — the UN's own crop-water-need standard.
        </p>
      </aside>

      {/* Mobile top bar */}
      <header className="md:hidden flex items-center gap-2 px-4 py-3 bg-[var(--color-leaf)] text-[var(--color-wheat)] sticky top-0 z-10">
        <Droplets size={20} className="text-[var(--color-water-light)]" strokeWidth={2.5} />
        <span className="font-display font-extrabold tracking-tight">FarmBrief</span>
      </header>

      <main className="flex-1 px-4 py-5 md:px-10 md:py-8 pb-24 md:pb-8 max-w-3xl w-full mx-auto md:mx-0">
        <Outlet />
      </main>

      {/* Mobile bottom tab bar */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 bg-white border-t border-[var(--color-soil-light)]/30 flex justify-around py-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] z-10">
        {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `flex flex-col items-center gap-0.5 px-4 py-1 text-[11px] font-medium rounded-lg ${isActive ? 'text-[var(--color-water)]' : 'text-[var(--color-ink)]/50'
              }`
            }
          >
            <Icon size={20} strokeWidth={2} />
            {label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
