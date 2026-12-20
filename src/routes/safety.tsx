import { useCallback, useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { AlertTriangle, ArrowLeft, MapPin, PhoneCall, Share2, ShieldCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { NotificationBell } from "@/components/NotificationBell";

export const Route = createFileRoute("/safety")({
  head: () => ({ meta: [{ title: "BOOKA Safety Centre" }, { name: "description", content: "Emergency assistance and safe-trip guidance for BOOKA passengers and drivers." }] }),
  component: SafetyCentre,
});
type Booking = Tables<"bookings">;
type Listing = Tables<"listings">;
type RouteRow = Tables<"routes">;
type Trip = Booking & { listing: Listing | null; route: RouteRow | null };

export function SafetyCentre() {
  const [trips,setTrips]=useState<Trip[]>([]);
  const [selected,setSelected]=useState("");
  const [loading,setLoading]=useState(true);
  const [message,setMessage]=useState("");
  const [error,setError]=useState("");
  const refresh=useCallback(async()=>{
    setLoading(true);setError("");
    try{
      const {data:auth,error:ae}=await supabase.auth.getUser();if(ae)throw ae;
      if(!auth.user){setTrips([]);return;}
      const {data:bookings,error:be}=await supabase.from("bookings").select("*").eq("passenger_profile_id",auth.user.id).in("status",["requested","accepted"]).order("created_at",{ascending:false});
      if(be)throw be;const rows=bookings??[];const ids=[...new Set(rows.map(x=>x.listing_id))];
      if(!ids.length){setTrips([]);return;}
      const {data:listings,error:le}=await supabase.from("listings").select("*").in("id",ids);if(le)throw le;
      const listingRows=listings??[];const routeIds=[...new Set(listingRows.map(x=>x.route_id))];
      const {data:routes,error:re}=routeIds.length?await supabase.from("routes").select("*").in("id",routeIds):{data:[],error:null};if(re)throw re;
      const lm=new Map(listingRows.map(x=>[x.id,x]));const rm=new Map((routes??[]).map(x=>[x.id,x]));
      const combined=rows.map(x=>{const listing=lm.get(x.listing_id)??null;return {...x,listing,route:listing?rm.get(listing.route_id)??null:null};});
      setTrips(combined);setSelected(current=>combined.some(x=>x.id===current)?current:combined[0]?.id??"");
    }catch(e){setError(e instanceof Error?e.message:"We couldn't load active trips.");}
    finally{setLoading(false);}
  },[]);
  useEffect(()=>{void refresh();},[refresh]);
  const trip=trips.find(x=>x.id===selected);
  async function shareTrip(){
    if(!trip)return;
    const details=["I'm travelling with BOOKA.",`Route: ${trip.route?.pickup??"Pick-up pending"} → ${trip.route?.destination??"Destination pending"}`,`Departure: ${trip.listing?.depart_at?new Date(trip.listing.depart_at).toLocaleString("en-ZA"):"To be confirmed"}`,`Booking reference: ${trip.reference}`,`Status: ${trip.status}`,"If you are concerned about my safety, contact me directly or call emergency services."].join("\n");
    try{if(navigator.share)await navigator.share({title:"My BOOKA trip",text:details});else{await navigator.clipboard.writeText(details);setMessage("Trip details copied. Paste them into a message to someone you trust.");}}
    catch(e){if(e instanceof Error&&e.name!=="AbortError")setError("Trip details could not be shared on this device.");}
  }
  return <main className="min-h-screen bg-[#f8f8f4] pb-24 text-[#17231f]">
    <header className="flex h-16 items-center justify-between border-b border-[#e6eae4] bg-white px-5"><Link to="/" className="flex items-center gap-2 text-sm font-bold"><ArrowLeft size={17}/> BOOKA</Link><span className="text-xs font-extrabold tracking-[.16em] text-[#728078]">SAFETY CENTRE</span><NotificationBell/></header>
    <section className="mx-auto max-w-2xl space-y-5 px-4 py-7">
      <div><span className="text-xs font-extrabold tracking-[.18em] text-[#e15b3f]">YOUR SAFETY MATTERS</span><h1 className="mt-2 text-3xl font-extrabold tracking-tight">Travel with confidence.</h1><p className="mt-2 text-sm leading-6 text-[#68756c]">Quick access to emergency services and tools for keeping someone you trust informed.</p></div>
      <section className="rounded-2xl border border-red-200 bg-red-50 p-5"><div className="flex items-center gap-2 text-red-800"><AlertTriangle size={20}/><h2 className="font-bold">Emergency assistance</h2></div><p className="mt-2 text-sm leading-5 text-red-900">If you are in immediate danger, move to a safe place if possible and contact emergency services. BOOKA is not an emergency dispatch service.</p><div className="mt-4 grid gap-2 sm:grid-cols-3"><a href="tel:112" className="flex min-h-14 items-center justify-center gap-2 rounded-xl bg-red-700 px-3 text-sm font-bold text-white"><PhoneCall size={16}/>112 · Emergency</a><a href="tel:10111" className="flex min-h-14 items-center justify-center gap-2 rounded-xl border border-red-200 bg-white px-3 text-sm font-bold text-red-900"><PhoneCall size={16}/>10111 · Police</a><a href="tel:10177" className="flex min-h-14 items-center justify-center gap-2 rounded-xl border border-red-200 bg-white px-3 text-sm font-bold text-red-900"><PhoneCall size={16}/>10177 · Ambulance</a></div></section>
      <section className="rounded-2xl border border-[#e6eae4] bg-white p-5"><div className="flex items-center gap-2"><Share2 size={19} className="text-[#284e3d]"/><h2 className="font-bold">Share your trip details</h2></div><p className="mt-2 text-sm text-[#68756c]">Send your route, departure, booking reference and status to someone you trust.</p>
        {loading?<p className="mt-4 text-sm text-[#68756c]">Loading active bookings…</p>:!trips.length?<div className="mt-4 rounded-xl bg-[#f6f7f4] p-4 text-sm text-[#68756c]">No active booking to share yet. <Link to="/" className="font-bold text-[#284e3d] underline">Find a ride</Link>.</div>:<><label className="mt-4 block text-xs font-bold text-[#68756c]">ACTIVE BOOKING<select value={selected} onChange={e=>setSelected(e.target.value)} className="mt-2 min-h-12 w-full rounded-xl border border-[#dfe5de] bg-white px-3 text-sm">{trips.map(x=><option key={x.id} value={x.id}>{x.route?.pickup??"Pick-up"} → {x.route?.destination??"Destination"} · {x.reference}</option>)}</select></label>{trip&&<div className="mt-3 rounded-xl bg-[#f6f7f4] p-4"><p className="flex items-center gap-2 text-sm font-semibold"><MapPin size={16}/>{trip.route?.pickup??"Pick-up"} → {trip.route?.destination??"Destination"}</p><p className="mt-2 text-xs text-[#68756c]">Reference {trip.reference} · {trip.status}</p></div>}<button onClick={()=>void shareTrip()} disabled={!trip} className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#284e3d] px-4 text-sm font-bold text-white disabled:opacity-50"><Share2 size={17}/>Share trip details</button></>}
        {message&&<p role="status" className="mt-3 text-sm text-green-700">{message}</p>}{error&&<p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
      </section>
      <section className="rounded-2xl border border-[#e6eae4] bg-white p-5"><div className="flex items-center gap-2"><ShieldCheck size={19} className="text-[#284e3d]"/><h2 className="font-bold">Before and during your trip</h2></div><ul className="mt-3 space-y-3 text-sm leading-5 text-[#59675e]"><li>• Confirm the vehicle registration and driver before boarding.</li><li>• Share your trip details with someone you trust.</li><li>• Keep your phone charged and accessible.</li><li>• Never share your one-time password with anyone.</li><li>• If the vehicle or driver does not match your booking, do not board.</li></ul></section>
      <p className="text-xs leading-5 text-[#879188]">Trip sharing currently sends booking details through your device's share sheet. It does not provide continuous GPS tracking or emergency dispatch.</p>
    </section>
  </main>;
}
