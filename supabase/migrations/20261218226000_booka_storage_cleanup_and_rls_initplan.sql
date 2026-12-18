DROP POLICY IF EXISTS driver_documents_read ON public.driver_documents;
CREATE POLICY driver_documents_read ON public.driver_documents FOR SELECT TO authenticated USING (
 driver_profile_id=(SELECT auth.uid())
 OR EXISTS(SELECT 1 FROM public.drivers d JOIN public.association_reviewers ar ON ar.association_id=d.association_id WHERE d.profile_id=driver_documents.driver_profile_id AND ar.profile_id=(SELECT auth.uid()))
 OR (EXISTS(SELECT 1 FROM public.user_roles ur WHERE ur.user_id=(SELECT auth.uid()) AND ur.role='admin') AND (SELECT auth.jwt()->>'aal')='aal2')
);
DROP POLICY IF EXISTS vehicles_owner_or_admin_update ON public.vehicles;
CREATE POLICY vehicles_owner_or_admin_update ON public.vehicles FOR UPDATE TO authenticated USING (
 driver_profile_id=(SELECT auth.uid()) OR (EXISTS(SELECT 1 FROM public.user_roles ur WHERE ur.user_id=(SELECT auth.uid()) AND ur.role='admin') AND (SELECT auth.jwt()->>'aal')='aal2')
) WITH CHECK (
 driver_profile_id=(SELECT auth.uid()) OR (EXISTS(SELECT 1 FROM public.user_roles ur WHERE ur.user_id=(SELECT auth.uid()) AND ur.role='admin') AND (SELECT auth.jwt()->>'aal')='aal2')
);
CREATE POLICY booka_driver_documents_owner_delete ON storage.objects FOR DELETE TO authenticated USING (
 bucket_id='driver-verification' AND (storage.foldername(name))[1]=(SELECT auth.uid())::text
);