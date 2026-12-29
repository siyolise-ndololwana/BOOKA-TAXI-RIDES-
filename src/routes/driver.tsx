import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  CarFront,
  CheckCircle2,
  Clock3,
  LoaderCircle,
  MapPin,
  Plus,
  ShieldCheck,
  Truck,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import {
  isValidVehicleCapacity,
  validateDriverApplication,
  validateTripInput,
} from "@/lib/booka-validation";
import { NotificationBell } from "@/components/NotificationBell";

export const Route = createFileRoute("/driver")({
  head: () => ({
    meta: [
      { title: "BOOKA Driver Portal" },
      {
        name: "description",
        content: "Apply, manage vehicles and trips, and respond to BOOKA passenger requests.",
      },
    ],
  }),
  component: DriverPortal,
});

type Driver = Tables<"drivers">;
type Association = Tables<"associations">;
type Vehicle = Tables<"vehicles">;
type RouteRow = Tables<"routes">;
type Listing = Tables<"listings">;
type Booking = Tables<"bookings">;
type DriverDocument = Tables<"driver_documents">;

export function DriverPortal() {
  const [userId, setUserId] = useState("");
  const [driver, setDriver] = useState<Driver | null>(null);
  const [associations, setAssociations] = useState<Association[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [routes, setRoutes] = useState<RouteRow[]>([]);
  const [listings, setListings] = useState<Listing[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [documents, setDocuments] = useState<DriverDocument[]>([]);
  const [documentType, setDocumentType] = useState("prdp");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [application, setApplication] = useState({
    associationId: "",
    maskedId: "",
    prdp: "",
    licence: "",
    consent: false,
  });
  const [vehicleForm, setVehicleForm] = useState({
    registration: "",
    make: "",
    model: "",
    capacity: "15",
  });
  const [tripForm, setTripForm] = useState({ vehicleId: "", routeId: "", departure: "", fare: "" });

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const { data: authData, error: authError } = await supabase.auth.getSession();
      if (authError) throw authError;
      const currentUser = authData.session?.user;
      setUserId(currentUser?.id ?? "");
      if (!currentUser) {
        setDriver(null);
        setVehicles([]);
        setRoutes([]);
        setListings([]);
        setBookings([]);
        setDocuments([]);
        const { data, error: associationError } = await supabase
          .from("associations")
          .select("*")
          .eq("is_approved", true)
          .order("town");
        if (associationError) throw associationError;
        setAssociations(data ?? []);
        return;
      }

      const { data: driverData, error: driverError } = await supabase
        .from("drivers")
        .select("*")
        .eq("profile_id", currentUser.id)
        .maybeSingle();
      if (driverError) throw driverError;
      setDriver(driverData);
      const { data: associationData, error: associationError } = await supabase
        .from("associations")
        .select("*")
        .eq("is_approved", true)
        .order("town");
      if (associationError) throw associationError;
      setAssociations(associationData ?? []);

      if (!driverData) {
        setVehicles([]);
        setRoutes([]);
        setListings([]);
        setBookings([]);
        setDocuments([]);
        return;
      }
      const { data: documentData, error: documentError } = await supabase
        .from("driver_documents")
        .select("*")
        .eq("driver_profile_id", currentUser.id)
        .order("created_at", { ascending: false });
      if (documentError) throw documentError;
      setDocuments(documentData ?? []);
      const [{ data: vehicleData, error: vehicleError }, { data: routeData, error: routeError }] =
        await Promise.all([
          supabase
            .from("vehicles")
            .select("*")
            .eq("driver_profile_id", currentUser.id)
            .order("created_at", { ascending: false }),
          supabase
            .from("routes")
            .select("*")
            .eq("association_id", driverData.association_id)
            .eq("approved", true)
            .order("pickup"),
        ]);
      if (vehicleError) throw vehicleError;
      if (routeError) throw routeError;
      setVehicles(vehicleData ?? []);
      setRoutes(routeData ?? []);

      const vehicleIds = (vehicleData ?? []).map((vehicle) => vehicle.id);
      if (!vehicleIds.length) {
        setListings([]);
        setBookings([]);
        return;
      }
      const { data: listingData, error: listingError } = await supabase
        .from("listings")
        .select("*")
        .in("vehicle_id", vehicleIds)
        .order("depart_at", { ascending: false })
        .limit(30);
      if (listingError) throw listingError;
      setListings(listingData ?? []);
      const listingIds = (listingData ?? []).map((listing) => listing.id);
      if (!listingIds.length) {
        setBookings([]);
        return;
      }
      const { data: bookingData, error: bookingError } = await supabase
        .from("bookings")
        .select("*")
        .in("listing_id", listingIds)
        .in("status", ["requested", "accepted"])
        .order("created_at", { ascending: true });
      if (bookingError) throw bookingError;
      setBookings(
        (bookingData ?? []).filter(
          (booking) =>
            booking.status === "requested" ||
            (booking.status === "accepted" &&
              booking.payment_method === "cash" &&
              !booking.cash_paid),
        ),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "We couldn't load the driver portal.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const routeById = useMemo(() => new Map(routes.map((route) => [route.id, route])), [routes]);
  const vehicleById = useMemo(
    () => new Map(vehicles.map((vehicle) => [vehicle.id, vehicle])),
    [vehicles],
  );

  async function submitApplication(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    const validationError = validateDriverApplication(application);
    if (validationError) {
      setError(validationError);
      return;
    }
    setSaving(true);
    try {
      const { error: rpcError } = await supabase.rpc("create_driver_application", {
        p_association_id: application.associationId,
        p_id_number_masked: application.maskedId.trim(),
        p_prdp_number: application.prdp.trim(),
        p_operating_licence_number: application.licence.trim(),
        p_consent_accepted: application.consent,
      });
      if (rpcError) throw rpcError;
      setMessage("Your driver application has been submitted for association review.");
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "We couldn't submit your application.");
    } finally {
      setSaving(false);
    }
  }

  async function uploadDocument(file: File | null) {
    if (!file || !userId) return;
    setError("");
    setMessage("");
    const allowed = ["application/pdf", "image/jpeg", "image/png"];
    if (!allowed.includes(file.type)) {
      setError("Upload a PDF, JPG or PNG document.");
      return;
    }
    if (file.size <= 0 || file.size > 10 * 1024 * 1024) {
      setError("Each document must be smaller than 10 MB.");
      return;
    }
    setSaving(true);
    const extension =
      file.type === "application/pdf" ? "pdf" : file.type === "image/png" ? "png" : "jpg";
    const uniqueId =
      typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : Date.now().toString(36) + "-" + Math.random().toString(36).slice(2);
    const storagePath = userId + "/" + uniqueId + "." + extension;
    try {
      const { error: uploadError } = await supabase.storage
        .from("driver-verification")
        .upload(storagePath, file, { upsert: false, contentType: file.type });
      if (uploadError) throw uploadError;
      const { error: insertError } = await supabase.from("driver_documents").insert({
        driver_profile_id: userId,
        document_type: documentType,
        storage_path: storagePath,
        original_filename: file.name.slice(0, 255),
        mime_type: file.type,
        file_size_bytes: file.size,
        status: "submitted",
      });
      if (insertError) {
        await supabase.storage.from("driver-verification").remove([storagePath]);
        throw insertError;
      }
      setMessage("Document uploaded securely and sent to your association for review.");
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "We couldn't upload this document.");
    } finally {
      setSaving(false);
    }
  }

  async function addVehicle(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!userId) return;
    setError("");
    setMessage("");
    if (
      !vehicleForm.registration.trim() ||
      !vehicleForm.make.trim() ||
      !vehicleForm.model.trim() ||
      !isValidVehicleCapacity(vehicleForm.capacity)
    ) {
      setError(
        "Enter the registration, make, model and a whole-number seat capacity from 1 to 32.",
      );
      return;
    }
    setSaving(true);
    try {
      const { error: insertError } = await supabase.from("vehicles").insert({
        driver_profile_id: userId,
        registration: vehicleForm.registration.trim().toUpperCase(),
        make: vehicleForm.make.trim(),
        model: vehicleForm.model.trim(),
        seat_capacity: Number(vehicleForm.capacity),
        active: false,
      });
      if (insertError) throw insertError;
      setVehicleForm({ registration: "", make: "", model: "", capacity: "15" });
      setMessage(
        "Vehicle saved. It remains inactive until you activate it after your details are checked.",
      );
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "We couldn't save this vehicle.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleVehicle(vehicle: Vehicle) {
    if (!vehicle.admin_approved) {
      setError(
        "Your association or BOOKA administrator must approve this vehicle before activation.",
      );
      return;
    }
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const { error: updateError } = await supabase
        .from("vehicles")
        .update({ active: !vehicle.active })
        .eq("id", vehicle.id);
      if (updateError) throw updateError;
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "We couldn't update this vehicle.");
    } finally {
      setSaving(false);
    }
  }

  async function publishTrip(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    const validationError = validateTripInput(tripForm);
    if (validationError) {
      setError(validationError);
      return;
    }
    setSaving(true);
    try {
      const { error: rpcError } = await supabase.rpc("publish_listing", {
        p_vehicle_id: tripForm.vehicleId,
        p_route_id: tripForm.routeId,
        p_depart_at: new Date(tripForm.departure).toISOString(),
        p_fare: Number(tripForm.fare),
      });
      if (rpcError) throw rpcError;
      setTripForm({ vehicleId: "", routeId: "", departure: "", fare: "" });
      setMessage("Your trip has been published.");
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "We couldn't publish this trip.");
    } finally {
      setSaving(false);
    }
  }

  async function respond(bookingId: string, decision: "accepted" | "rejected") {
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const { data, error: rpcError } = await supabase.rpc("respond_to_booking", {
        p_booking_id: bookingId,
        p_decision: decision,
      });
      if (rpcError) throw rpcError;
      setMessage(
        data === "expired"
          ? "That request expired before you could respond."
          : decision === "accepted"
            ? "Booking accepted."
            : "Booking declined.",
      );
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "We couldn't update this booking.");
    } finally {
      setSaving(false);
    }
  }

  async function markCashReceived(bookingId: string) {
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const { data, error: rpcError } = await supabase.rpc("mark_cash_payment_received", {
        p_booking_id: bookingId,
      });
      if (rpcError) throw rpcError;
      const result = data as { amount?: number };
      setMessage(
        "Cash payment of R" + Number(result.amount ?? 0).toFixed(2) + " recorded successfully.",
      );
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "We couldn't record the cash payment.");
    } finally {
      setSaving(false);
    }
  }

  async function completeTrip(listingId: string) {
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const { error: rpcError } = await supabase.rpc("complete_listing_trip", {
        p_listing_id: listingId,
      });
      if (rpcError) throw rpcError;
      setMessage("Trip marked as completed.");
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "We couldn't complete this trip.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="driver-shell">
      <header className="driver-header">
        <Link to="/" className="driver-back">
          <ArrowLeft size={17} /> BOOKA
        </Link>
        <span>DRIVER PORTAL</span>
        <Link to="/driver-location" className="driver-back">
          <MapPin size={15} /> Share location
        </Link>
        <NotificationBell />
      </header>
      <section className="driver-hero">
        <span className="driver-kicker">YOUR WORKSPACE</span>
        <h1>Drive with BOOKA.</h1>
        <p>Manage your verification, vehicles, departures and passenger requests in one place.</p>
      </section>
      {error && (
        <div className="driver-alert driver-error" role="alert">
          {error}
        </div>
      )}
      {message && (
        <div className="driver-alert" role="status">
          {message}
        </div>
      )}
      {loading ? (
        <div className="driver-loading">
          <LoaderCircle className="spin" size={22} /> Loading your driver workspace…
        </div>
      ) : !userId ? (
        <section className="driver-panel">
          <h2>Sign in to continue</h2>
          <p>
            Use your BOOKA passenger phone account first, then return here to apply as a driver.
          </p>
          <Link to="/" className="driver-primary">
            Go to passenger sign in
          </Link>
        </section>
      ) : !driver ? (
        <section className="driver-panel">
          <div className="driver-panel-heading">
            <ShieldCheck />
            <div>
              <h2>Apply to become a BOOKA driver</h2>
              <p>
                Applications are reviewed by your approved taxi association. Only masked ID details
                should be entered here.
              </p>
            </div>
          </div>
          <form className="driver-form" onSubmit={submitApplication}>
            <label>
              Taxi association
              <select
                required
                value={application.associationId}
                onChange={(e) => setApplication({ ...application, associationId: e.target.value })}
              >
                <option value="">Choose an approved association</option>
                {associations.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} · {a.town}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Masked ID number
              <input
                required
                value={application.maskedId}
                onChange={(e) => setApplication({ ...application, maskedId: e.target.value })}
                placeholder="********1234"
                maxLength={13}
              />
              <small>Never enter your full South African ID number in this field.</small>
            </label>
            <label>
              PrDP number
              <input
                value={application.prdp}
                onChange={(e) => setApplication({ ...application, prdp: e.target.value })}
                placeholder="Your PrDP reference"
              />
            </label>
            <label>
              Operating licence number
              <input
                value={application.licence}
                onChange={(e) => setApplication({ ...application, licence: e.target.value })}
                placeholder="Your operating licence reference"
              />
            </label>
            <label className="driver-consent">
              <input
                type="checkbox"
                checked={application.consent}
                onChange={(e) => setApplication({ ...application, consent: e.target.checked })}
              />{" "}
              I consent to BOOKA processing these application details for driver verification.
            </label>
            <button className="driver-primary" disabled={saving || !associations.length} aria-busy={saving}>
              {saving ? "Submitting…" : "Submit driver application"}
            </button>
            {!associations.length && (
              <p>
                No approved associations are currently available in BOOKA. Contact the pilot
                administrator.
              </p>
            )}
          </form>
        </section>
      ) : (
        <>
          <section className="driver-status">
            <div>
              <span className="driver-kicker">APPLICATION STATUS</span>
              <h2>{driver.verification_status.replaceAll("_", " ")}</h2>
              <p>
                {driver.verification_status === "verified"
                  ? "Your driver profile is verified. You can manage vehicles and publish trips."
                  : "Your profile is not yet verified. Vehicle and trip publishing stay locked until the association approves your application."}
              </p>
            </div>
            <span
              className={
                driver.verification_status === "verified"
                  ? "driver-status-icon verified"
                  : "driver-status-icon"
              }
            >
              {driver.verification_status === "verified" ? <CheckCircle2 /> : <Clock3 />}
            </span>
          </section>
          <section className="driver-panel">
            <div className="driver-panel-heading">
              <ShieldCheck />
              <div>
                <h2>Verification documents</h2>
                <p>
                  Upload clear copies of your driver and vehicle documents. Files are private and
                  visible only to you and authorised reviewers.
                </p>
              </div>
            </div>
            <form
              className="driver-form driver-form-grid"
              onSubmit={(e) => {
                e.preventDefault();
              }}
            >
              <label>
                Document type
                <select value={documentType} onChange={(e) => setDocumentType(e.target.value)}>
                  <option value="prdp">Professional driving permit (PrDP)</option>
                  <option value="operating_licence">Operating licence</option>
                  <option value="vehicle_registration">Vehicle registration</option>
                  <option value="vehicle_insurance">Vehicle insurance</option>
                  <option value="identity_document">Identity document</option>
                </select>
              </label>
              <label>
                Choose document
                <input
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                  disabled={saving}
                  onChange={(e) => {
                    const file = e.target.files?.[0] ?? null;
                    e.target.value = "";
                    void uploadDocument(file);
                  }}
                />
                <small>PDF, JPG or PNG · Maximum 10 MB per file.</small>
              </label>
            </form>
            <div className="driver-list">
              {documents.map((doc) => (
                <article className="driver-list-item" key={doc.id}>
                  <div>
                    <strong>{doc.document_type.replaceAll("_", " ")}</strong>
                    <span>
                      {doc.original_filename} · {(doc.file_size_bytes / 1024 / 1024).toFixed(2)} MB
                    </span>
                    <small>{doc.status.replaceAll("_", " ")}</small>
                    {doc.review_notes && <small>Reviewer note: {doc.review_notes}</small>}
                  </div>
                </article>
              ))}
              {!documents.length && (
                <p className="driver-empty">No verification documents uploaded yet.</p>
              )}
            </div>
          </section>
          {driver.verification_status === "needs_correction" && (
            <section className="driver-panel">
              <div className="driver-panel-heading">
                <ShieldCheck />
                <div>
                  <h2>Update your application</h2>
                  <p>
                    Your association requested corrections. Update these details and resubmit for
                    review.
                  </p>
                </div>
              </div>
              <form className="driver-form driver-form-grid" onSubmit={submitApplication}>
                <label>
                  Taxi association
                  <select
                    required
                    value={application.associationId || driver.association_id}
                    onChange={(e) =>
                      setApplication({ ...application, associationId: e.target.value })
                    }
                  >
                    {associations.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} · {a.town}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Masked ID number
                  <input
                    required
                    value={application.maskedId || driver.id_number_masked || ""}
                    onChange={(e) => setApplication({ ...application, maskedId: e.target.value })}
                    placeholder="********1234"
                    maxLength={13}
                  />
                </label>
                <label>
                  PrDP number
                  <input
                    value={application.prdp || driver.prdp_number || ""}
                    onChange={(e) => setApplication({ ...application, prdp: e.target.value })}
                  />
                </label>
                <label>
                  Operating licence number
                  <input
                    value={application.licence || driver.operating_licence_number || ""}
                    onChange={(e) => setApplication({ ...application, licence: e.target.value })}
                  />
                </label>
                <label className="driver-consent">
                  <input
                    type="checkbox"
                    checked={application.consent}
                    onChange={(e) => setApplication({ ...application, consent: e.target.checked })}
                  />{" "}
                  I consent to BOOKA processing these application details for driver verification.
                </label>
                <button className="driver-primary" disabled={saving}>
                  {saving ? "Submitting…" : "Resubmit application"}
                </button>
              </form>
            </section>
          )}
          {driver.verification_status === "verified" && (
            <>
              <section className="driver-panel">
                <div className="driver-panel-heading">
                  <CarFront />
                  <div>
                    <h2>Your vehicles</h2>
                    <p>Add your taxi details. New vehicles are inactive until you activate them.</p>
                  </div>
                </div>
                <form className="driver-form driver-form-grid" onSubmit={addVehicle}>
                  <label>
                    Registration
                    <input
                      required
                      value={vehicleForm.registration}
                      onChange={(e) =>
                        setVehicleForm({ ...vehicleForm, registration: e.target.value })
                      }
                      placeholder="e.g. ABC 123 EC"
                    />
                  </label>
                  <label>
                    Make
                    <input
                      required
                      value={vehicleForm.make}
                      onChange={(e) => setVehicleForm({ ...vehicleForm, make: e.target.value })}
                      placeholder="Toyota"
                    />
                  </label>
                  <label>
                    Model
                    <input
                      required
                      value={vehicleForm.model}
                      onChange={(e) => setVehicleForm({ ...vehicleForm, model: e.target.value })}
                      placeholder="Quantum"
                    />
                  </label>
                  <label>
                    Seat capacity
                    <input
                      required
                      type="number"
                      min="1"
                      max="32"
                      value={vehicleForm.capacity}
                      onChange={(e) => setVehicleForm({ ...vehicleForm, capacity: e.target.value })}
                    />
                  </label>
                  <button className="driver-primary" disabled={saving}>
                    <Plus size={16} /> Add vehicle
                  </button>
                </form>
                <div className="driver-list">
                  {vehicles.map((vehicle) => (
                    <article className="driver-list-item" key={vehicle.id}>
                      <div>
                        <strong>
                          {vehicle.make} {vehicle.model}
                        </strong>
                        <span>
                          {vehicle.registration} · {vehicle.seat_capacity} seats
                        </span>
                        <small>
                          {vehicle.admin_approved
                            ? "Approved for use"
                            : "Awaiting vehicle approval"}
                        </small>
                      </div>
                      <button
                        className={vehicle.active ? "driver-secondary active" : "driver-secondary"}
                        onClick={() => toggleVehicle(vehicle)}
                        disabled={saving || !vehicle.admin_approved}
                      >
                        {vehicle.active
                          ? "Deactivate"
                          : vehicle.admin_approved
                            ? "Activate"
                            : "Pending approval"}
                      </button>
                    </article>
                  ))}
                  {!vehicles.length && <p className="driver-empty">No vehicles added yet.</p>}
                </div>
              </section>
              <section className="driver-panel">
                <div className="driver-panel-heading">
                  <Truck />
                  <div>
                    <h2>Publish a departure</h2>
                    <p>
                      Only approved association routes and fares inside the approved range can be
                      published.
                    </p>
                  </div>
                </div>
                <form className="driver-form driver-form-grid" onSubmit={publishTrip}>
                  <label>
                    Vehicle
                    <select
                      required
                      value={tripForm.vehicleId}
                      onChange={(e) => setTripForm({ ...tripForm, vehicleId: e.target.value })}
                    >
                      <option value="">Choose active vehicle</option>
                      {vehicles
                        .filter((v) => v.active && v.admin_approved)
                        .map((v) => (
                          <option key={v.id} value={v.id}>
                            {v.make} {v.model} · {v.registration}
                          </option>
                        ))}
                    </select>
                  </label>
                  <label>
                    Approved route
                    <select
                      required
                      value={tripForm.routeId}
                      onChange={(e) => setTripForm({ ...tripForm, routeId: e.target.value })}
                    >
                      <option value="">Choose route</option>
                      {routes.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.pickup} → {r.destination} · R{r.min_fare}–R{r.max_fare}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Departure date and time
                    <input
                      required
                      type="datetime-local"
                      min={new Date(Date.now() + 60000).toISOString().slice(0, 16)}
                      value={tripForm.departure}
                      onChange={(e) => setTripForm({ ...tripForm, departure: e.target.value })}
                    />
                  </label>
                  <label>
                    Fare per seat (R)
                    <input
                      required
                      type="number"
                      min="0"
                      step="0.50"
                      value={tripForm.fare}
                      onChange={(e) => setTripForm({ ...tripForm, fare: e.target.value })}
                      placeholder="e.g. 80.00"
                    />
                  </label>
                  <button
                    className="driver-primary"
                    aria-busy={saving}
                    disabled={
                      saving ||
                      !vehicles.some((v) => v.active && v.admin_approved) ||
                      !routes.length
                    }
                  >
                    <Plus size={16} /> Publish trip
                  </button>
                </form>
                {!vehicles.some((v) => v.active && v.admin_approved) && (
                  <p className="driver-empty">
                    An approved vehicle must be activated before publishing a departure.
                  </p>
                )}
              </section>
              <section className="driver-panel">
                <div className="driver-panel-heading">
                  <Clock3 />
                  <div>
                    <h2>Passenger requests & cash collection</h2>
                    <p>
                      Respond to new requests, then record cash only after you have actually
                      received the fare.
                    </p>
                  </div>
                </div>
                <div className="driver-list">
                  {bookings.map((booking) => (
                    <article className="driver-list-item booking-item" key={booking.id}>
                      <div>
                        <strong>
                          {booking.reference} · {booking.seats} seat(s)
                        </strong>
                        <span>
                          {booking.status} · Respond by{" "}
                          {new Date(booking.response_deadline).toLocaleString("en-ZA")}
                        </span>
                      </div>
                      {booking.status === "requested" ? (
                        <div className="driver-actions">
                          <button
                            className="driver-secondary active"
                            onClick={() => respond(booking.id, "accepted")}
                            disabled={saving}
                          >
                            Accept
                          </button>
                          <button
                            className="driver-secondary danger"
                            onClick={() => respond(booking.id, "rejected")}
                            disabled={saving}
                          >
                            Decline
                          </button>
                        </div>
                      ) : (
                        <button
                          className="driver-secondary active"
                          onClick={() => void markCashReceived(booking.id)}
                          disabled={saving}
                        >
                          Mark cash received
                        </button>
                      )}
                    </article>
                  ))}
                  {!bookings.length && (
                    <p className="driver-empty">No pending passenger requests.</p>
                  )}
                </div>
              </section>
              <section className="driver-panel">
                <div className="driver-panel-heading">
                  <Truck />
                  <div>
                    <h2>Your departures</h2>
                    <p>Review published trips and mark completed journeys.</p>
                  </div>
                </div>
                <div className="driver-list">
                  {listings.map((listing) => {
                    const route = routeById.get(listing.route_id);
                    const vehicle = vehicleById.get(listing.vehicle_id);
                    return (
                      <article className="driver-list-item" key={listing.id}>
                        <div>
                          <strong>
                            {route ? `${route.pickup} → ${route.destination}` : "BOOKA route"}
                          </strong>
                          <span>
                            {vehicle ? `${vehicle.make} ${vehicle.model}` : "Vehicle"} ·{" "}
                            {new Date(listing.depart_at).toLocaleString("en-ZA")} · R
                            {listing.fare.toFixed(2)}
                          </span>
                          <small>{listing.status}</small>
                        </div>
                        {listing.status === "scheduled" && (
                          <button
                            className="driver-secondary"
                            onClick={() => completeTrip(listing.id)}
                            disabled={saving}
                          >
                            Complete trip
                          </button>
                        )}
                      </article>
                    );
                  })}
                  {!listings.length && (
                    <p className="driver-empty">You have not published any trips yet.</p>
                  )}
                </div>
              </section>
            </>
          )}
        </>
      )}
      <footer className="driver-footer">BOOKA · Driver operations · Fort Beaufort pilot</footer>
    </main>
  );
}
