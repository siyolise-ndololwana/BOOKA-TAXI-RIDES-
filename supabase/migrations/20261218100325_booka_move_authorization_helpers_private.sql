
CREATE OR REPLACE FUNCTION private.has_role(_user_id uuid, _role text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
  SELECT _user_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.user_roles AS ur
      WHERE ur.user_id = _user_id AND ur.role = _role
        AND (_role <> 'admin' OR coalesce(auth.jwt()->>'aal', '') = 'aal2')
    );
$function$;

CREATE OR REPLACE FUNCTION private.has_association_access(_association_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.association_reviewers AS ar
    JOIN public.profiles AS p ON p.id = ar.profile_id
    JOIN public.user_roles AS ur ON ur.user_id = p.auth_user_id
    WHERE ar.association_id = _association_id
      AND p.auth_user_id = (SELECT auth.uid())
      AND ur.role = 'association_reviewer'
  );
$function$;

REVOKE ALL ON FUNCTION private.has_role(uuid,text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.has_association_access(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.has_role(uuid,text), private.has_association_access(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role text)
RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER
SET search_path = pg_catalog, public
AS $function$ SELECT private.has_role(_user_id, _role); $function$;

CREATE OR REPLACE FUNCTION public.has_association_access(_association_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER
SET search_path = pg_catalog, public
AS $function$ SELECT private.has_association_access(_association_id); $function$;

REVOKE ALL ON FUNCTION public.has_role(uuid,text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.has_association_access(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid,text), public.has_association_access(uuid) TO authenticated, service_role;
