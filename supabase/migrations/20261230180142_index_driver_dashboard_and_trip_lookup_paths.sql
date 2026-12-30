CREATE INDEX IF NOT EXISTS driver_documents_driver_created_idx ON public.driver_documents (driver_profile_id, created_at DESC);
CREATE INDEX IF NOT EXISTS driver_documents_reviewer_created_idx ON public.driver_documents (reviewer_profile_id, created_at DESC) WHERE reviewer_profile_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS notifications_recipient_created_idx ON public.notifications (recipient_profile_id, created_at DESC);
CREATE INDEX IF NOT EXISTS trip_locations_driver_recorded_idx ON public.trip_locations (driver_profile_id, recorded_at DESC);
CREATE INDEX IF NOT EXISTS trip_shares_passenger_created_idx ON public.trip_shares (passenger_profile_id, created_at DESC);