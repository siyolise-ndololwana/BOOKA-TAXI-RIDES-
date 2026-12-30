DROP POLICY IF EXISTS associations_read ON public.associations;
CREATE POLICY associations_read ON public.associations
FOR SELECT TO authenticated
USING (
  is_approved
  OR has_role((SELECT auth.uid()), 'admin')
  OR has_association_access(id)
  OR EXISTS (
    SELECT 1 FROM public.drivers d
    WHERE d.profile_id = (SELECT auth.uid())
      AND d.association_id = associations.id
  )
);