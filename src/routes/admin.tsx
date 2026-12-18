import { useCallback, useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, CarFront, Check, LoaderCircle, Plus, ShieldCheck, Users } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { LocationPicker } from "@/components/LocationPicker";
import { NotificationBell } from "@/components/NotificationBell";

export const Route = createFileRoute("/admin")({
  head: () => ({ meta: [{ title: "BOOKA Administration" }, { name: "description", content: "Manage approved taxi associations, routes and association reviewers." }] }),
  component: AdminConsole,
});

type Association = Tables<"associations">;
type RouteRow = Tables<"routes">;
type Vehicle = Tables<"vehicles">;
type Access = "loading" | "signed_out" | "mfa_required" | "forbidden" | "allowed";

export function AdminConsole() {
  const [access, setAccess] = useState<Access>("loading");
  const [associations, setAssociations] = useState<Association[]>([]);
  const [routes, setRoutes] = useState<RouteRow[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [associationForm, setAssociationForm] = useState({ name: "", town: "", province: "Eastern Cape" });
  const [routeForm, setRouteForm] = useState({ associationId: "", pickup: "", destination: "", associationFare: "", minFare: "", maxFare: "" });
  const [pickupCoordinates, setPickupCoordinates] = useState<{ latitude: number; longitude: number } | null>(null);
  const [destinationCoordinates, setDestinationCoordinates] = useState<{ latitude: number; longitude: number } | null>(null);
  const [reviewerForm, setReviewerForm] = useState({ associationId: "", profileId: "" });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [mfaFactorId, setMfaFactorId] = useState("");
  const [mfaChallengeId, setMfaChallengeId] = useState("");
  const [mfaQrCode, setMfaQrCode] = useState("");
  const [mfaSecret, setMfaSecret] = useState("");
  const [mfaCode, setMfaCode] = useState("");
  const [mfaMode, setMfaMode] = useState<"enroll" | "challenge">("enroll");

  const refresh = useCallback(async () => {
    setAccess("loading");
    setError("");
    try {
      const { data: auth, error: authError } = await supabase.auth.getUser();
      if (authError) throw authError;
      if (!auth.user) { setAccess("signed_out"); return; }
      const { data: isAdmin, error: roleError } = await supabase.rpc("has_role", { _user_id: auth.user.id, _role: "admin" });
      if (roleError) throw roleError;
      if (!isAdmin) { setAccess("forbidden"); return; }
      const { data: assurance, error: assuranceError } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (assuranceError) throw assuranceError;
      if (assurance.currentLevel !== "aal2") {
        const { data: factors, error: factorsError } = await supabase.auth.mfa.listFactors();
        if (factorsError) throw factorsError;
        const verifiedFactor = factors.totp.find((factor) => factor.status === "verified");
        if (verifiedFactor) {
          setMfaFactorId(verifiedFactor.id);
          setMfaMode("challenge");
        } else {
          const pendingFactor = factors.totp.find((factor) => (factor.status as string) === "unverified");
          if (pendingFactor) {
            const { error: removeError } = await supabase.auth.mfa.unenroll({ factorId: pendingFactor.id });
            if (removeError) throw removeError;
          }
          setMfaFactorId("");
          setMfaMode("enroll");
        }
        setAccess("mfa_required");
        return;
      }
      const [{ data: associationData, error: associationError }, { data: routeData, error: routeError }, { data: vehicleData, error: vehicleError }] = await Promise.all([
        supabase.from("associations").select("*").order("town"),
        supabase.from("routes").select("*").order("pickup"),
        supabase.from("vehicles").select("*").order("created_at", { ascending: false }),
      ]);
      if (associationError) throw associationError;
      if (routeError) throw routeError;
      if (vehicleError) throw vehicleError;
      setAssociations(associationData ?? []);
      setRoutes(routeData ?? []);
      setVehicles(vehicleData ?? []);
      setAccess("allowed");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load administration.");
      setAccess("forbidden");
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  async function enrollAdminMfa() {
    setSaving(true); setError(""); setMessage("");
    try {
      const { data, error: enrollError } = await supabase.auth.mfa.enroll({
        factorType: "totp", friendlyName: "BOOKA administrator authenticator",
      });
      if (enrollError) throw enrollError;
      setMfaFactorId(data.id);
      setMfaQrCode(data.totp.qr_code);
      setMfaSecret(data.totp.secret);
      setMfaMode("enroll");
      const { data: challenge, error: challengeError } = await supabase.auth.mfa.challenge({ factorId: data.id });
      if (challengeError) throw challengeError;
      setMfaChallengeId(challenge.id);
      setMessage("Scan the QR code with an authenticator app, then enter the six-digit code.");
    } catch (err) { setError(err instanceof Error ? err.message : "Could not start authenticator setup."); }
    finally { setSaving(false); }
  }

  async function startMfaChallenge() {
    if (!mfaFactorId) return;
    setSaving(true); setError(""); setMessage("");
    try {
      const { data, error: challengeError } = await supabase.auth.mfa.challenge({ factorId: mfaFactorId });
      if (challengeError) throw challengeError;
      setMfaChallengeId(data.id);
      setMessage("Enter the current six-digit code from your authenticator app.");
    } catch (err) { setError(err instanceof Error ? err.message : "Could not start authenticator challenge."); }
    finally { setSaving(false); }
  }

  async function verifyAdminMfa(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!mfaFactorId || !mfaCode.trim()) return;
    setSaving(true); setError(""); setMessage("");
    try {
      let challengeId = mfaChallengeId;
      if (!challengeId) {
        const { data, error: challengeError } = await supabase.auth.mfa.challenge({ factorId: mfaFactorId });
        if (challengeError) throw challengeError;
        challengeId = data.id;
        setMfaChallengeId(challengeId);
      }
      const { error: verifyError } = await supabase.auth.mfa.verify({
        factorId: mfaFactorId, challengeId, code: mfaCode.trim(),
      });
      if (verifyError) throw verifyError;
      setMfaCode(""); setMfaQrCode(""); setMfaSecret(""); setMfaChallengeId("");
      setMessage("Authenticator verified. Opening administration…");
      await refresh();
    } catch (err) { setError(err instanceof Error ? err.message : "The authenticator code could not be verified."); }
    finally { setSaving(false); }
  }

  async function createAssociation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError(""); setMessage("");
    try {
      const { error: insertError } = await supabase.from("associations").insert({
        name: associationForm.name.trim(), town: associationForm.town.trim(),
        province: associationForm.province.trim(), is_approved: false,
      });
      if (insertError) throw insertError;
      setAssociationForm({ name: "", town: "", province: "Eastern Cape" });
      setMessage("Association created as pending approval. Approve it only after verifying its authority.");
      await refresh();
    } catch (err) { setError(err instanceof Error ? err.message : "Could not create association."); }
    finally { setSaving(false); }
  }

  async function setAssociationApproval(association: Association) {
    setSaving(true); setError(""); setMessage("");
    try {
      const { error: updateError } = await supabase.from("associations").update({ is_approved: !association.is_approved }).eq("id", association.id);
      if (updateError) throw updateError;
      setMessage(association.is_approved ? "Association approval withdrawn." : "Association approved.");
      await refresh();
    } catch (err) { setError(err instanceof Error ? err.message : "Could not update association."); }
    finally { setSaving(false); }
  }

  async function createRoute(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError(""); setMessage("");
    const associationFare = Number(routeForm.associationFare);
    const minFare = Number(routeForm.minFare);
    const maxFare = Number(routeForm.maxFare);
    if (!routeForm.associationId || !routeForm.pickup.trim() || !routeForm.destination.trim() ||
      ![associationFare, minFare, maxFare].every(Number.isFinite) || minFare < 0 || maxFare < minFare ||
      associationFare < minFare || associationFare > maxFare) {
      setError("Enter a valid route and fares. The association fare must be within the minimum and maximum.");
      setSaving(false); return;
    }
    try {
      const { error: insertError } = await supabase.from("routes").insert({
        association_id: routeForm.associationId, pickup: routeForm.pickup.trim(),
        destination: routeForm.destination.trim(), association_fare: associationFare,
        min_fare: minFare, max_fare: maxFare, approved: false,
        pickup_latitude: pickupCoordinates?.latitude ?? null, pickup_longitude: pickupCoordinates?.longitude ?? null,
        destination_latitude: destinationCoordinates?.latitude ?? null, destination_longitude: destinationCoordinates?.longitude ?? null,
      });
      if (insertError) throw insertError;
      setRouteForm({ associationId: "", pickup: "", destination: "", associationFare: "", minFare: "", maxFare: "" });
      setPickupCoordinates(null); setDestinationCoordinates(null);
      setMessage("Route created as pending approval.");
      await refresh();
    } catch (err) { setError(err instanceof Error ? err.message : "Could not create route."); }
    finally { setSaving(false); }
  }

  async function setRouteApproval(route: RouteRow) {
    setSaving(true); setError(""); setMessage("");
    try {
      const { error: updateError } = await supabase.from("routes").update({ approved: !route.approved }).eq("id", route.id);
      if (updateError) throw updateError;
      setMessage(route.approved ? "Route approval withdrawn." : "Route approved.");
      await refresh();
    } catch (err) { setError(err instanceof Error ? err.message : "Could not update route."); }
    finally { setSaving(false); }
  }

  async function setVehicleApproval(vehicle: Vehicle) {
    setSaving(true); setError(""); setMessage("");
    try {
      const { error: updateError } = await supabase.from("vehicles").update({ admin_approved: !vehicle.admin_approved }).eq("id", vehicle.id);
      if (updateError) throw updateError;
      setMessage(vehicle.admin_approved ? "Vehicle approval withdrawn." : "Vehicle approved. The driver can now activate it.");
      await refresh();
    } catch (err) { setError(err instanceof Error ? err.message : "Could not update vehicle approval."); }
    finally { setSaving(false); }
  }

  async function assignReviewer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError(""); setMessage("");
    try {
      const { error: rpcError } = await supabase.rpc("assign_association_reviewer", {
        p_association_id: reviewerForm.associationId, p_profile_id: reviewerForm.profileId.trim(),
      });
      if (rpcError) throw rpcError;
      setReviewerForm({ associationId: "", profileId: "" });
      setMessage("Association reviewer access assigned.");
    } catch (err) { setError(err instanceof Error ? err.message : "Could not assign reviewer."); }
    finally { setSaving(false); }
  }

  return <main className="driver-shell">
    <header className="driver-header"><Link to="/" className="driver-back"><ArrowLeft size={17}/> BOOKA</Link><span>ADMINISTRATION</span><NotificationBell/></header>
    <section className="driver-hero"><span className="driver-kicker">PLATFORM OPERATIONS</span><h1>BOOKA administration.</h1><p>Manage association approval, route availability and reviewer access. Every change is protected by database permissions and recorded for audit.</p></section>
    {error && <div className="driver-alert driver-error" role="alert">{error}</div>}
    {message && <div className="driver-alert" role="status">{message}</div>}
    {access === "loading" ? <div className="driver-loading"><LoaderCircle className="spin" size={22}/> Checking administrator access…</div>
      : access === "signed_out" ? <section className="driver-panel"><h2>Sign in required</h2><p>Sign in to BOOKA with your administrator account.</p><Link to="/" className="driver-primary">Go to BOOKA</Link></section>
      : access === "mfa_required" ? <section className="driver-panel"><div className="driver-panel-heading"><ShieldCheck/><div><h2>Secure administrator sign-in</h2><p>BOOKA administration requires a time-based authenticator code (AAL2). Use an authenticator app such as Google Authenticator, Microsoft Authenticator or 1Password.</p></div></div>
          {mfaMode === "enroll" ? <>
            {mfaQrCode ? <div className="admin-mfa-setup"><img src={mfaQrCode} alt="Authenticator setup QR code"/><div><strong>Manual setup key</strong><code>{mfaSecret}</code><p>Keep this key private. Do not send it to anyone.</p></div></div> : <button className="driver-primary" disabled={saving} onClick={()=>void enrollAdminMfa()}><ShieldCheck size={16}/> Set up authenticator</button>}
          </> : <p>Your authenticator is already enrolled. Request a fresh challenge when you are ready to verify.</p>}
          {mfaFactorId && <form className="driver-form admin-mfa-form" onSubmit={verifyAdminMfa}>
            {mfaMode === "challenge" && <button type="button" className="driver-secondary" disabled={saving} onClick={()=>void startMfaChallenge()}>Send authenticator challenge</button>}
            <label>Six-digit authenticator code<input required inputMode="numeric" autoComplete="one-time-code" maxLength={6} pattern="[0-9]{6}" value={mfaCode} onChange={e=>setMfaCode(e.target.value.replace(/\D/g,"").slice(0,6))} placeholder="123456"/></label>
            <button className="driver-primary" disabled={saving || mfaCode.length!==6}>{saving?<LoaderCircle className="spin" size={16}/>:<Check size={16}/>} Verify and continue</button>
          </form>}
        </section>
      : access === "forbidden" ? <section className="driver-panel"><h2>Administrator access only</h2><p>This account is not authorised to manage BOOKA platform settings.</p></section>
      : <>
        <section className="driver-panel"><div className="driver-panel-heading"><ShieldCheck/><div><h2>Taxi associations</h2><p>Create associations as unapproved first, then approve only after the organisation is verified.</p></div></div>
          <form className="driver-form driver-form-grid" onSubmit={createAssociation}>
            <label>Association name<input required maxLength={120} value={associationForm.name} onChange={e=>setAssociationForm({...associationForm,name:e.target.value})} placeholder="Association name"/></label>
            <label>Town or city<input required maxLength={80} value={associationForm.town} onChange={e=>setAssociationForm({...associationForm,town:e.target.value})} placeholder="Town or city"/></label>
            <label>Province<input required maxLength={80} value={associationForm.province} onChange={e=>setAssociationForm({...associationForm,province:e.target.value})}/></label>
            <button className="driver-primary" disabled={saving}><Plus size={16}/> Add association</button>
          </form>
          <div className="driver-list">{associations.map(a=><article className="driver-list-item" key={a.id}><div><strong>{a.name}</strong><span>{a.town}, {a.province}</span><small>{a.is_approved ? "Approved" : "Pending approval"}</small></div><button className={a.is_approved ? "driver-secondary danger" : "driver-secondary active"} disabled={saving} onClick={()=>void setAssociationApproval(a)}>{a.is_approved ? "Withdraw approval" : "Approve association"}</button></article>)}{!associations.length&&<p className="driver-empty">No associations have been registered yet.</p>}</div>
        </section>
        <section className="driver-panel"><div className="driver-panel-heading"><Plus/><div><h2>Approved route catalogue</h2><p>Routes start unapproved. Approve them only after confirming association authority and fare ranges.</p></div></div>
          <form className="driver-form driver-form-grid" onSubmit={createRoute}>
            <label>Association<select required value={routeForm.associationId} onChange={e=>setRouteForm({...routeForm,associationId:e.target.value})}><option value="">Choose association</option>{associations.map(a=><option key={a.id} value={a.id}>{a.name} · {a.town}</option>)}</select></label>
            <label>Pick-up location<input required maxLength={160} value={routeForm.pickup} onChange={e=>{setRouteForm({...routeForm,pickup:e.target.value});setPickupCoordinates(null);}} placeholder="Town or pick-up point"/><LocationPicker label="route pick-up" value={routeForm.pickup} onChange={value=>setRouteForm({...routeForm,pickup:value})} coordinates={pickupCoordinates} onCoordinatesChange={setPickupCoordinates} placeholder="Choose on map"/></label>
            <label>Destination<input required maxLength={160} value={routeForm.destination} onChange={e=>{setRouteForm({...routeForm,destination:e.target.value});setDestinationCoordinates(null);}} placeholder="Town or destination"/><LocationPicker label="route destination" value={routeForm.destination} onChange={value=>setRouteForm({...routeForm,destination:value})} coordinates={destinationCoordinates} onCoordinatesChange={setDestinationCoordinates} placeholder="Choose on map"/></label>
            <label>Association fare (R)<input required type="number" min="0" step="0.50" value={routeForm.associationFare} onChange={e=>setRouteForm({...routeForm,associationFare:e.target.value})}/></label>
            <label>Minimum fare (R)<input required type="number" min="0" step="0.50" value={routeForm.minFare} onChange={e=>setRouteForm({...routeForm,minFare:e.target.value})}/></label>
            <label>Maximum fare (R)<input required type="number" min="0" step="0.50" value={routeForm.maxFare} onChange={e=>setRouteForm({...routeForm,maxFare:e.target.value})}/></label>
            <button className="driver-primary" disabled={saving || !associations.length}><Plus size={16}/> Add route</button>
          </form>
          <div className="driver-list">{routes.map(r=><article className="driver-list-item" key={r.id}><div><strong>{r.pickup} → {r.destination}</strong><span>R{r.min_fare.toFixed(2)}–R{r.max_fare.toFixed(2)} · {associations.find(a=>a.id===r.association_id)?.name ?? "Association"}</span><small>{r.approved ? "Approved" : "Pending approval"}</small></div><button className={r.approved ? "driver-secondary danger" : "driver-secondary active"} disabled={saving} onClick={()=>void setRouteApproval(r)}>{r.approved ? "Withdraw approval" : "Approve route"}</button></article>)}{!routes.length&&<p className="driver-empty">No routes have been configured yet.</p>}</div>
        </section>
        <section className="driver-panel"><div className="driver-panel-heading"><CarFront/><div><h2>Vehicle approvals</h2><p>Review vehicle details before allowing drivers to activate them and publish departures.</p></div></div>
          <div className="driver-list">{vehicles.map(v=><article className="driver-list-item" key={v.id}><div><strong>{v.make} {v.model} · {v.registration}</strong><span>{v.seat_capacity} seats · Driver {v.driver_profile_id}</span><small>{v.admin_approved ? "Approved" : "Pending approval"} · {v.active ? "Active" : "Inactive"}</small></div><button className={v.admin_approved ? "driver-secondary danger" : "driver-secondary active"} disabled={saving} onClick={()=>void setVehicleApproval(v)}>{v.admin_approved ? "Withdraw approval" : "Approve vehicle"}</button></article>)}{!vehicles.length&&<p className="driver-empty">No vehicles have been submitted yet.</p>}</div>
        </section>
        <section className="driver-panel"><div className="driver-panel-heading"><Users/><div><h2>Association reviewer access</h2><p>Assign an existing BOOKA profile to review driver applications for one association. Use the profile UUID, not a phone number.</p></div></div>
          <form className="driver-form driver-form-grid" onSubmit={assignReviewer}>
            <label>Association<select required value={reviewerForm.associationId} onChange={e=>setReviewerForm({...reviewerForm,associationId:e.target.value})}><option value="">Choose association</option>{associations.map(a=><option key={a.id} value={a.id}>{a.name} · {a.town}</option>)}</select></label>
            <label>BOOKA profile UUID<input required value={reviewerForm.profileId} onChange={e=>setReviewerForm({...reviewerForm,profileId:e.target.value})} placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"/></label>
            <button className="driver-primary" disabled={saving || !associations.length}><Check size={16}/> Assign reviewer</button>
          </form>
        </section>
      </>}
    <footer className="driver-footer">BOOKA · Secure platform administration</footer>
  </main>;
}
