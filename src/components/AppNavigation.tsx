import { Link, useRouterState } from "@tanstack/react-router";
import { Bell, CarFront, Home, ShieldCheck, Ticket, UserRound } from "lucide-react";
import { NotificationBell } from "@/components/NotificationBell";

const tabs = [
  { to: "/", label: "Book", icon: Home, exact: true },
  { to: "/my-bookings", label: "My Trips", icon: Ticket, exact: false },
  { to: "/safety", label: "Safety", icon: ShieldCheck, exact: false },
  { to: "/driver", label: "Driver", icon: CarFront, exact: false },
] as const;

export function AppNavigation() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const activePath = pathname.replace(/\\/$/, "") || "/";
  return (
    <>
      <header className="booka-app-header">
        <Link to="/" className="booka-app-wordmark" aria-label="BOOKA home">
          BOOKA<span>.</span>
        </Link>
        <div className="booka-app-header-actions">
          <Link to="/safety" className="booka-safety-pill">
            <ShieldCheck size={16} /> Safety
          </Link>
          <NotificationBell />
          <Link to="/my-bookings" className="booka-account-button" aria-label="Account and my trips">
            <UserRound size={18} />
          </Link>
        </div>
      </header>
      <nav className="booka-mobile-nav md:hidden" aria-label="Main navigation">
        {tabs.map(({ to, label, icon: Icon, exact }) => {
          const active = exact ? activePath === to : activePath === to || activePath.startsWith(to + "/");
          return (
            <Link
              key={to}
              to={to}
              aria-current={active ? "page" : undefined}
              className={active ? "booka-mobile-tab is-active" : "booka-mobile-tab"}
            >
              <span className="booka-mobile-tab-icon"><Icon size={19} strokeWidth={active ? 2.5 : 2} /></span>
              <span>{label}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}
