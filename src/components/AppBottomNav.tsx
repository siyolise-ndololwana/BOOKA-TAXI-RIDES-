import { Link, useRouterState } from "@tanstack/react-router";
import { Bell, CarFront, Home, ShieldAlert, Ticket, Menu } from "lucide-react";

const items = [
  { to: "/", label: "Home", icon: Home },
  { to: "/my-bookings", label: "My rides", icon: Ticket },
  { to: "/driver", label: "Drive", icon: CarFront },
  { to: "/safety", label: "Safety", icon: ShieldAlert },
  { to: "/more", label: "More", icon: Menu },
] as const;

export function AppBottomNav() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  if (pathname.startsWith("/share/")) return null;
  return (
    <nav
      aria-label="Main app navigation"
      className="fixed inset-x-0 bottom-0 z-50 border-t border-[#e5e9e3] bg-white/95 px-2 pb-[max(env(safe-area-inset-bottom),8px)] pt-2 shadow-[0_-8px_28px_rgba(24,37,31,.08)] backdrop-blur"
    >
      <div className="mx-auto grid max-w-xl grid-cols-5 gap-1">
        {items.map(({ to, label, icon: Icon }) => {
          const active = pathname === to || (to !== "/" && pathname.startsWith(to + "/"));
          return (
            <Link
              key={to}
              to={to}
              aria-current={active ? "page" : undefined}
              className={`flex min-h-12 flex-col items-center justify-center gap-1 rounded-xl text-[10px] font-semibold transition-colors ${active ? "bg-[#edf3ed] text-[#284e3d]" : "text-[#7d8980] hover:bg-[#f5f7f4]"}`}
            >
              <Icon size={19} strokeWidth={active ? 2.5 : 1.8} />
              <span>{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
