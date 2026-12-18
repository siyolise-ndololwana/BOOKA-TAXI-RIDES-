
CREATE OR REPLACE FUNCTION public.create_driver_application(
  p_association_id uuid,
  p_id_number_masked text,
  p_prdp_number text,
  p_operating_licence_number text,
  p_consent_accepted boolean
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  uid uuid := (SELECT auth.uid());
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'Sign-in required'; END IF;
  IF p_consent_accepted IS DISTINCT FROM true THEN RAISE EXCEPTION 'POPIA consent is required'; END IF;
  IF p_id_number_masked IS NULL OR position('*' IN p_id_number_masked) = 0 THEN
    RAISE EXCEPTION 'Only a masked ID number may be saved';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.associations WHERE id = p_association_id AND is_approved) THEN
    RAISE EXCEPTION 'Choose an approved association';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.drivers
    WHERE profile_id = uid AND verification_status NOT IN ('draft', 'needs_correction')
  ) THEN
    RAISE EXCEPTION 'Your application is already submitted or has been decided. Contact your association if you need assistance.';
  END IF;
  INSERT INTO public.drivers(
    profile_id, association_id, verification_status,
    id_number_masked, prdp_number, operating_licence_number, consent_accepted_at
  )
  VALUES(
    uid, p_association_id, 'submitted', p_id_number_masked,
    nullif(p_prdp_number, ''), nullif(p_operating_licence_number, ''), now()
  )
  ON CONFLICT(profile_id) DO UPDATE
  SET association_id = EXCLUDED.association_id,
      verification_status = 'submitted',
      id_number_masked = EXCLUDED.id_number_masked,
      prdp_number = EXCLUDED.prdp_number,
      operating_licence_number = EXCLUDED.operating_licence_number,
      consent_accepted_at = coalesce(public.drivers.consent_accepted_at, EXCLUDED.consent_accepted_at),
      updated_at = now()
  WHERE public.drivers.verification_status IN ('draft', 'needs_correction');
  IF NOT FOUND THEN RAISE EXCEPTION 'Your application is already submitted or has been decided.'; END IF;
  INSERT INTO public.user_roles(user_id, role) VALUES(uid, 'driver') ON CONFLICT DO NOTHING;
  RETURN uid;
END;
$function$;
REVOKE ALL ON FUNCTION public.create_driver_application(uuid,text,text,text,boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_driver_application(uuid,text,text,text,boolean) TO authenticated;
