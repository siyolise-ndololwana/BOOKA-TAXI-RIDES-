CREATE OR REPLACE FUNCTION public.assign_association_reviewer(
  p_association_id uuid,
  p_profile_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  target_auth_user_id uuid;
  actor uuid := (SELECT auth.uid());
BEGIN
  IF actor IS NULL OR NOT private.has_role(actor, 'admin') THEN
    RAISE EXCEPTION 'Administrator access with multi-factor authentication is required';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.associations WHERE id = p_association_id) THEN
    RAISE EXCEPTION 'Association not found';
  END IF;
  SELECT auth_user_id INTO target_auth_user_id
  FROM public.profiles WHERE id = p_profile_id;
  IF target_auth_user_id IS NULL THEN
    RAISE EXCEPTION 'Choose an existing registered BOOKA user';
  END IF;
  INSERT INTO public.user_roles(user_id, role)
  VALUES (target_auth_user_id, 'association_reviewer')
  ON CONFLICT DO NOTHING;
  INSERT INTO public.association_reviewers(association_id, profile_id)
  VALUES (p_association_id, p_profile_id)
  ON CONFLICT DO NOTHING;
  INSERT INTO public.audit_log(actor_profile_id, action, entity_type, entity_id, details)
  VALUES (actor, 'association_reviewer_assigned', 'association', p_association_id,
    jsonb_build_object('reviewer_profile_id', p_profile_id));
END;
$function$;

REVOKE ALL ON FUNCTION public.assign_association_reviewer(uuid,uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.assign_association_reviewer(uuid,uuid) TO authenticated;