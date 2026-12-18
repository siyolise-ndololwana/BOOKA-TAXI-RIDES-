
-- Break the listings <-> bookings RLS policy recursion.
CREATE OR REPLACE FUNCTION private.is_passenger_for_listing(p_listing_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.bookings AS b
    WHERE b.listing_id = p_listing_id
      AND b.passenger_profile_id = (SELECT auth.uid())
  );
$function$;
REVOKE ALL ON FUNCTION private.is_passenger_for_listing(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.is_passenger_for_listing(uuid) TO authenticated;

DROP POLICY IF EXISTS listings_read ON public.listings;
CREATE POLICY listings_read ON public.listings
FOR SELECT TO authenticated
USING (
  (
    status = 'scheduled'
    AND depart_at > now()
    AND EXISTS (
      SELECT 1
      FROM public.routes AS r
      JOIN public.vehicles AS v ON v.id = listings.vehicle_id
      JOIN public.drivers AS d ON d.profile_id = v.driver_profile_id
      JOIN public.associations AS a ON a.id = d.association_id
      WHERE r.id = listings.route_id
        AND r.approved
        AND a.is_approved
        AND d.verification_status = 'verified'
        AND r.association_id = a.id
    )
  )
  OR EXISTS (
    SELECT 1 FROM public.vehicles AS v
    WHERE v.id = listings.vehicle_id
      AND v.driver_profile_id = (SELECT auth.uid())
  )
  OR public.has_role((SELECT auth.uid()), 'admin')
  OR EXISTS (
    SELECT 1
    FROM public.vehicles AS v
    JOIN public.drivers AS d ON d.profile_id = v.driver_profile_id
    WHERE v.id = listings.vehicle_id
      AND public.has_association_access(d.association_id)
  )
  OR private.is_passenger_for_listing(listings.id)
);
