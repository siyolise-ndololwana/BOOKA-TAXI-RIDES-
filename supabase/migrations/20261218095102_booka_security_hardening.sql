REVOKE ALL ON FUNCTION public.handle_new_auth_user() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.expire_pending_bookings() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.expire_pending_bookings() TO service_role;

CREATE INDEX IF NOT EXISTS policy_settings_updated_by_idx ON public.policy_settings(updated_by);
CREATE INDEX IF NOT EXISTS reviews_passenger_profile_idx ON public.reviews(passenger_profile_id);
CREATE INDEX IF NOT EXISTS subscriptions_plan_idx ON public.subscriptions(plan_id);
