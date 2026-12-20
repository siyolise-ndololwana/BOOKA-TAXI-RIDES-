import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  Bell,
  BookOpen,
  CreditCard,
  FileCheck2,
  MapPin,
  Settings,
  ShieldCheck,
} from "lucide-react";
import { NotificationBell } from "@/components/NotificationBell";
export const Route = createFileRoute("/more")({
  head: () => ({ meta: [{ title: "More | BOOKA" }] }),
  component: MorePage,
});
const links = [
  {
    to: "/notifications",
    title: "Notifications",
    description: "Booking, driver and document updates.",
    icon: Bell,
  },
  {
    to: "/how-it-works",
    title: "How BOOKA works",
    description: "Learn the passenger booking and driver acceptance journey.",
    icon: BookOpen,
  },
  {
    to: "/payments",
    title: "Payments",
    description: "Payment methods, receipts and refund status.",
    icon: CreditCard,
  },
  {
    to: "/driver-location",
    title: "Driver location sharing",
    description: "Opt in to share your live trip location with a passenger’s trusted contact.",
    icon: MapPin,
  },
  {
    to: "/association-review",
    title: "Association review",
    description: "Review applications and driver evidence.",
    icon: FileCheck2,
  },
  {
    to: "/admin",
    title: "Administration",
    description: "Manage associations, routes and reviewer access.",
    icon: Settings,
  },
] as const;
function MorePage() {
  return (
    <main className="min-h-screen bg-[#f8f8f4] pb-24 text-[#17231f]">
      <header className="flex h-16 items-center justify-between border-b border-[#e6eae4] bg-white px-5">
        <Link to="/" className="flex items-center gap-2 text-sm font-bold">
          <ArrowLeft size={17} />
          BOOKA
        </Link>
        <span className="text-xs font-extrabold tracking-[.16em] text-[#728078]">MORE</span>
        <NotificationBell />
      </header>
      <section className="mx-auto max-w-2xl px-4 py-7">
        <span className="text-xs font-extrabold tracking-[.18em] text-[#e15b3f]">YOUR BOOKA</span>
        <h1 className="mt-2 text-3xl font-extrabold">More tools.</h1>
        <p className="mt-2 text-sm text-[#68756c]">
          Open a dedicated workspace instead of jumping to a section on the home page.
        </p>
        <div className="mt-6 space-y-3">
          {links.map(({ to, title, description, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              className="flex min-h-20 items-center gap-4 rounded-2xl border border-[#e5e9e3] bg-white p-4 transition hover:border-[#284e3d] hover:shadow-sm"
            >
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-[#edf3ed] text-[#284e3d]">
                <Icon size={20} />
              </span>
              <span className="min-w-0 flex-1">
                <strong className="block text-sm">{title}</strong>
                <span className="mt-1 block text-xs text-[#748077]">{description}</span>
              </span>
              <span className="text-lg text-[#a1aaa2]">›</span>
            </Link>
          ))}
        </div>
        <div className="mt-6 rounded-2xl border border-[#e5e9e3] bg-white p-4">
          <div className="flex items-center gap-2 font-bold">
            <ShieldCheck size={18} />
            Protected workspaces
          </div>
          <p className="mt-2 text-xs leading-5 text-[#748077]">
            Administration and association review are restricted by BOOKA's Supabase permissions.
          </p>
        </div>
      </section>
    </main>
  );
}
