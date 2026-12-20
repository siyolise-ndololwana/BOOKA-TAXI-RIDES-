import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  MapPin,
  ShieldCheck,
  Ticket,
  Wallet,
} from "lucide-react";
import { NotificationBell } from "@/components/NotificationBell";
export const Route = createFileRoute("/how-it-works")({
  head: () => ({
    meta: [
      { title: "How BOOKA works" },
      {
        name: "description",
        content: "Learn how to search, request, pay for and complete a BOOKA taxi ride.",
      },
    ],
  }),
  component: HowItWorks,
});
const steps = [
  {
    number: "01",
    title: "Choose your journey",
    description:
      "Enter a pick-up point and destination. Search by address, town or landmark, or choose a point on the map.",
    icon: MapPin,
  },
  {
    number: "02",
    title: "Choose a departure",
    description:
      "Compare available departures, fare, vehicle and available seats. You can request one seat or the whole taxi.",
    icon: CalendarClock,
  },
  {
    number: "03",
    title: "Send a booking request",
    description:
      "Your request goes to the verified driver. Your seat is not confirmed until the driver accepts it.",
    icon: Ticket,
  },
  {
    number: "04",
    title: "Pay the right way",
    description:
      "Choose cash to the driver or online Paystack checkout after acceptance. Online payments are confirmed by the payment provider's signed notification.",
    icon: Wallet,
  },
  {
    number: "05",
    title: "Travel and finish",
    description:
      "Check the driver and vehicle before boarding. Share your trip with someone you trust, then complete your ride.",
    icon: CheckCircle2,
  },
];
function HowItWorks() {
  return (
    <main className="min-h-screen bg-[#f8f8f4] pb-24 text-[#17231f]">
      <header className="flex h-16 items-center justify-between border-b border-[#e6eae4] bg-white px-5">
        <Link to="/" className="flex items-center gap-2 text-sm font-bold">
          <ArrowLeft size={17} />
          BOOKA
        </Link>
        <span className="text-xs font-extrabold tracking-[.16em] text-[#728078]">HOW IT WORKS</span>
        <NotificationBell />
      </header>
      <section className="mx-auto max-w-2xl px-4 py-7">
        <span className="text-xs font-extrabold tracking-[.18em] text-[#e15b3f]">
          A CLEARER WAY TO RIDE
        </span>
        <h1 className="mt-2 text-3xl font-extrabold">From search to arrival.</h1>
        <p className="mt-2 text-sm leading-6 text-[#68756c]">
          BOOKA connects passengers with available, verified taxi departures on approved association
          routes.
        </p>
        <div className="mt-7 space-y-3">
          {steps.map(({ number, title, description, icon: Icon }) => (
            <article
              key={number}
              className="flex gap-4 rounded-2xl border border-[#e5e9e3] bg-white p-5"
            >
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-[#edf3ed] text-[#284e3d]">
                <Icon size={20} />
              </span>
              <div>
                <p className="text-[10px] font-extrabold tracking-[.16em] text-[#e15b3f]">
                  STEP {number}
                </p>
                <h2 className="mt-1 font-bold">{title}</h2>
                <p className="mt-2 text-sm leading-5 text-[#68756c]">{description}</p>
              </div>
            </article>
          ))}
        </div>
        <div className="mt-6 rounded-2xl border border-[#e5e9e3] bg-white p-5">
          <div className="flex items-center gap-2 font-bold">
            <ShieldCheck size={18} className="text-[#284e3d]" />
            Safety and availability
          </div>
          <p className="mt-2 text-sm leading-6 text-[#68756c]">
            A route search only displays departures that drivers have published and associations
            have approved. BOOKA does not dispatch a taxi on demand where no departure exists.
          </p>
          <Link
            to="/safety"
            className="mt-4 inline-flex rounded-xl bg-[#284e3d] px-4 py-3 text-sm font-bold text-white"
          >
            Open Safety Centre
          </Link>
        </div>
        <Link
          to="/"
          className="mt-6 flex min-h-12 items-center justify-center rounded-xl border border-[#dfe5de] bg-white px-4 text-sm font-bold text-[#284e3d]"
        >
          Find a ride
        </Link>
      </section>
    </main>
  );
}
