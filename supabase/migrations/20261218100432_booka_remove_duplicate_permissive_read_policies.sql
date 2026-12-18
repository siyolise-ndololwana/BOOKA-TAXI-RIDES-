
DROP POLICY IF EXISTS association_reviewers_admin_manage ON public.association_reviewers;
DROP POLICY IF EXISTS associations_admin_manage ON public.associations;
DROP POLICY IF EXISTS plans_admin_manage ON public.plans;
DROP POLICY IF EXISTS routes_admin_manage ON public.routes;
DROP POLICY IF EXISTS audit_log_admin_read ON public.audit_log;
DROP POLICY IF EXISTS audit_log_reviewer_read ON public.audit_log;
CREATE POLICY audit_log_admin_or_reviewer_read
ON public.audit_log
FOR SELECT TO authenticated
USING (
  public.has_role((SELECT auth.uid()), 'admin')
  OR (
    entity_type = 'driver'
    AND EXISTS (
      SELECT 1 FROM public.drivers AS d
      WHERE d.profile_id = audit_log.entity_id
        AND public.has_association_access(d.association_id)
    )
  )
);
