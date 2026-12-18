
-- Least-privilege access and RLS-invoker public availability view.
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC, anon, authenticated;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM PUBLIC, anon, authenticated;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM PUBLIC, anon, authenticated;

ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC, anon, authenticated;

GRANT SELECT (id, display_name, avatar_url, is_demo, created_at, updated_at) ON public.profiles TO anon, authenticated;
GRANT UPDATE (display_name, avatar_url) ON public.profiles TO authenticated;
GRANT SELECT (profile_id, phone_number) ON public.private_profiles TO authenticated;
GRANT UPDATE (phone_number) ON public.private_profiles TO authenticated;
GRANT SELECT ON public.user_roles TO authenticated;
GRANT SELECT ON public.associations TO anon, authenticated;
GRANT SELECT ON public.association_reviewers TO authenticated;
GRANT SELECT (profile_id, association_id, verification_status) ON public.drivers TO anon;
GRANT SELECT ON public.drivers TO authenticated;
GRANT SELECT (id, driver_profile_id, make, model, seat_capacity, active) ON public.vehicles TO anon;
GRANT SELECT, INSERT, UPDATE ON public.vehicles TO authenticated;
GRANT SELECT ON public.routes, public.listings TO anon, authenticated;
GRANT UPDATE (depart_at, fare, status) ON public.listings TO authenticated;
GRANT SELECT ON public.bookings, public.payments, public.refunds, public.payouts TO authenticated;
GRANT SELECT ON public.plans TO anon, authenticated;
GRANT SELECT ON public.subscriptions TO authenticated;
GRANT SELECT ON public.reviews TO anon, authenticated;
GRANT INSERT ON public.reviews TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.saved_pickups TO authenticated;
GRANT SELECT ON public.policy_settings TO anon, authenticated;
GRANT UPDATE (value, description) ON public.policy_settings TO authenticated;
GRANT SELECT ON public.audit_log TO authenticated;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;

GRANT EXECUTE ON FUNCTION public.has_role(uuid,text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.has_association_access(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.create_driver_application(uuid,text,text,text,boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.review_driver_application(uuid,text,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.request_booking(uuid,integer,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.respond_to_booking(uuid,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.publish_listing(uuid,uuid,timestamptz,numeric) TO authenticated;
GRANT EXECUTE ON FUNCTION public.complete_listing_trip(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.expire_pending_bookings() TO service_role;

CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA private TO anon, authenticated;
CREATE OR REPLACE FUNCTION private.booked_seat_count(p_listing_id uuid)
RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
  SELECT COALESCE(SUM(b.seats), 0)::integer
  FROM public.bookings AS b
  WHERE b.listing_id = p_listing_id
    AND (b.status = 'accepted' OR (b.status = 'requested' AND b.response_deadline > now()));
$function$;
REVOKE ALL ON FUNCTION private.booked_seat_count(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.booked_seat_count(uuid) TO anon, authenticated;

CREATE OR REPLACE VIEW public.listing_availability
WITH (security_invoker = true, security_barrier = true)
AS
SELECT
  l.id AS listing_id, l.depart_at, l.fare, l.status AS listing_status,
  r.pickup, r.destination, r.association_fare,
  v.make, v.model, v.seat_capacity, p.display_name AS driver_name,
  GREATEST(v.seat_capacity - private.booked_seat_count(l.id), 0) AS available_seats,
  CASE WHEN GREATEST(v.seat_capacity - private.booked_seat_count(l.id), 0) = 0 THEN 'full' ELSE 'scheduled' END AS availability_status
FROM public.listings AS l
JOIN public.vehicles AS v ON v.id = l.vehicle_id AND v.active
JOIN public.drivers AS d ON d.profile_id = v.driver_profile_id AND d.verification_status = 'verified'
JOIN public.profiles AS p ON p.id = d.profile_id
JOIN public.routes AS r ON r.id = l.route_id AND r.approved
JOIN public.associations AS a ON a.id = r.association_id AND a.is_approved AND a.id = d.association_id
WHERE l.status = 'scheduled' AND l.depart_at > now();
GRANT SELECT ON public.listing_availability TO anon, authenticated, service_role;
