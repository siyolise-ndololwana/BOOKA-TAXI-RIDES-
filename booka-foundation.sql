-- lovable-cron-fallback-reviewed: Refunds must begin promptly after the ten-minute request deadline even if nobody opens the app; a database trigger cannot detect elapsed time.
CREATE TABLE public.profiles(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),auth_user_id uuid UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,display_name text NOT NULL,avatar_url text,is_demo boolean NOT NULL DEFAULT false,created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.private_profiles(profile_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,phone_number text,created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.user_roles(user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,role text NOT NULL CHECK(role IN('passenger','driver','association_reviewer','admin')),created_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(user_id,role));
CREATE TABLE public.associations(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),name text NOT NULL,town text NOT NULL,province text NOT NULL DEFAULT 'Eastern Cape',is_approved boolean NOT NULL DEFAULT false,created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.association_reviewers(association_id uuid NOT NULL REFERENCES public.associations(id) ON DELETE CASCADE,profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,created_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(association_id,profile_id));
CREATE INDEX association_reviewers_profile_idx ON public.association_reviewers(profile_id,association_id);
CREATE TABLE public.drivers(profile_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,association_id uuid NOT NULL REFERENCES public.associations(id),verification_status text NOT NULL DEFAULT 'draft' CHECK(verification_status IN('draft','submitted','pending','needs_correction','verified','rejected')),id_number_masked text,prdp_number text,operating_licence_number text,consent_accepted_at timestamptz,created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX drivers_association_status_idx ON public.drivers(association_id,verification_status);
CREATE TABLE public.vehicles(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),driver_profile_id uuid NOT NULL REFERENCES public.drivers(profile_id) ON DELETE CASCADE,registration text NOT NULL,make text NOT NULL,model text NOT NULL,seat_capacity integer NOT NULL CHECK(seat_capacity BETWEEN 1 AND 32),active boolean NOT NULL DEFAULT false,created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX vehicles_driver_idx ON public.vehicles(driver_profile_id);
CREATE TABLE public.routes(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),association_id uuid NOT NULL REFERENCES public.associations(id),pickup text NOT NULL,destination text NOT NULL,association_fare numeric(10,2) NOT NULL CHECK(association_fare>=0),min_fare numeric(10,2) NOT NULL CHECK(min_fare>=0),max_fare numeric(10,2) NOT NULL CHECK(max_fare>=min_fare),approved boolean NOT NULL DEFAULT false,created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX routes_association_approved_idx ON public.routes(association_id,approved);
CREATE TABLE public.listings(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),vehicle_id uuid NOT NULL REFERENCES public.vehicles(id),route_id uuid NOT NULL REFERENCES public.routes(id),depart_at timestamptz NOT NULL,fare numeric(10,2) NOT NULL CHECK(fare>=0),status text NOT NULL DEFAULT 'scheduled' CHECK(status IN('scheduled','cancelled','completed')),created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX listings_vehicle_depart_idx ON public.listings(vehicle_id,depart_at DESC);
CREATE INDEX listings_route_depart_idx ON public.listings(route_id,depart_at);
CREATE INDEX listings_status_depart_idx ON public.listings(status,depart_at);
CREATE TABLE public.bookings(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),reference text NOT NULL UNIQUE,listing_id uuid NOT NULL REFERENCES public.listings(id),passenger_profile_id uuid NOT NULL REFERENCES public.profiles(id),seats integer NOT NULL CHECK(seats>0),payment_method text NOT NULL CHECK(payment_method IN('online','cash')),status text NOT NULL DEFAULT 'requested' CHECK(status IN('requested','accepted','rejected','expired','cancelled','completed')),response_deadline timestamptz NOT NULL,cash_paid boolean NOT NULL DEFAULT false,created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX bookings_listing_status_deadline_idx ON public.bookings(listing_id,status,response_deadline);
CREATE INDEX bookings_passenger_created_idx ON public.bookings(passenger_profile_id,created_at DESC);
CREATE TABLE public.payments(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),booking_id uuid NOT NULL UNIQUE REFERENCES public.bookings(id) ON DELETE CASCADE,provider text NOT NULL DEFAULT 'mock' CHECK(provider='mock'),seat_subtotal numeric(10,2) NOT NULL CHECK(seat_subtotal>=0),service_fee numeric(10,2) NOT NULL CHECK(service_fee>=0),card_fee numeric(10,2) NOT NULL CHECK(card_fee>=0),total_amount numeric(10,2) NOT NULL CHECK(total_amount>=0),status text NOT NULL DEFAULT 'pending' CHECK(status IN('pending','confirmed','refund_pending','refunded','failed')),provider_reference text,created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX payments_status_idx ON public.payments(status);
CREATE TABLE public.refunds(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),payment_id uuid NOT NULL UNIQUE REFERENCES public.payments(id) ON DELETE CASCADE,amount numeric(10,2) NOT NULL CHECK(amount>=0),provider text NOT NULL DEFAULT 'mock' CHECK(provider='mock'),status text NOT NULL DEFAULT 'pending' CHECK(status IN('pending','completed','failed')),created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.payouts(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),driver_profile_id uuid NOT NULL REFERENCES public.drivers(profile_id),listing_id uuid NOT NULL UNIQUE REFERENCES public.listings(id),amount numeric(10,2) NOT NULL CHECK(amount>=0),provider text NOT NULL DEFAULT 'mock' CHECK(provider='mock'),status text NOT NULL DEFAULT 'queued' CHECK(status IN('queued','processing','paid','failed')),expected_timing text NOT NULL DEFAULT '1-2 business days*',created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX payouts_driver_created_idx ON public.payouts(driver_profile_id,created_at DESC);
CREATE TABLE public.plans(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),name text NOT NULL UNIQUE,price numeric(10,2) NOT NULL CHECK(price>=0),currency text NOT NULL DEFAULT 'ZAR' CHECK(currency='ZAR'),is_estimate boolean NOT NULL DEFAULT true,active boolean NOT NULL DEFAULT true,created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.subscriptions(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),driver_profile_id uuid NOT NULL REFERENCES public.drivers(profile_id),plan_id uuid NOT NULL REFERENCES public.plans(id),status text NOT NULL DEFAULT 'active' CHECK(status IN('active','overdue','paused')),current_period_ends_at timestamptz,grace_period_ends_at timestamptz,created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now(),UNIQUE(driver_profile_id,plan_id));
CREATE INDEX subscriptions_driver_status_idx ON public.subscriptions(driver_profile_id,status);
CREATE TABLE public.reviews(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),booking_id uuid NOT NULL UNIQUE REFERENCES public.bookings(id),passenger_profile_id uuid NOT NULL REFERENCES public.profiles(id),driver_profile_id uuid NOT NULL REFERENCES public.drivers(profile_id),rating integer NOT NULL CHECK(rating BETWEEN 1 AND 5),comment text,created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX reviews_driver_created_idx ON public.reviews(driver_profile_id,created_at DESC);
CREATE TABLE public.saved_pickups(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,label text NOT NULL,address text NOT NULL,latitude numeric(9,6),longitude numeric(9,6),created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX saved_pickups_profile_created_idx ON public.saved_pickups(profile_id,created_at DESC);
CREATE TABLE public.policy_settings(key text PRIMARY KEY,value jsonb NOT NULL,description text NOT NULL,updated_by uuid REFERENCES auth.users(id),updated_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.audit_log(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),actor_profile_id uuid REFERENCES public.profiles(id),action text NOT NULL,entity_type text NOT NULL,entity_id uuid,details jsonb NOT NULL DEFAULT '{}'::jsonb,created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX audit_log_entity_created_idx ON public.audit_log(entity_type,entity_id,created_at DESC);
CREATE INDEX audit_log_actor_created_idx ON public.audit_log(actor_profile_id,created_at DESC);
CREATE SEQUENCE public.booking_reference_seq START WITH 25;

CREATE FUNCTION public.set_updated_at() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN NEW.updated_at:=now(); RETURN NEW; END $$;
CREATE FUNCTION public.has_role(_user_id uuid,_role text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT _user_id=(SELECT auth.uid()) AND EXISTS(SELECT 1 FROM public.user_roles ur WHERE ur.user_id=_user_id AND ur.role=_role AND (_role<>'admin' OR coalesce(auth.jwt()->>'aal','')='aal2')) $$;
CREATE FUNCTION public.has_association_access(_association_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT EXISTS(SELECT 1 FROM public.association_reviewers ar JOIN public.profiles p ON p.id=ar.profile_id JOIN public.user_roles ur ON ur.user_id=p.auth_user_id WHERE ar.association_id=_association_id AND p.auth_user_id=(SELECT auth.uid()) AND ur.role='association_reviewer') $$;
REVOKE ALL ON FUNCTION public.set_updated_at() FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.has_role(uuid,text) FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.has_role(uuid,text) TO authenticated,service_role;
REVOKE ALL ON FUNCTION public.has_association_access(uuid) FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.has_association_access(uuid) TO authenticated,service_role;
CREATE FUNCTION public.handle_new_auth_user() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE n text; BEGIN n:=coalesce(nullif(btrim(NEW.raw_user_meta_data->>'display_name'),''),'New passenger'); INSERT INTO public.profiles(id,auth_user_id,display_name) VALUES(NEW.id,NEW.id,n) ON CONFLICT(auth_user_id) DO UPDATE SET display_name=CASE WHEN public.profiles.display_name='New passenger' THEN EXCLUDED.display_name ELSE public.profiles.display_name END,updated_at=now(); INSERT INTO public.private_profiles(profile_id,phone_number) VALUES(NEW.id,NEW.phone) ON CONFLICT(profile_id) DO UPDATE SET phone_number=coalesce(EXCLUDED.phone_number,public.private_profiles.phone_number),updated_at=now(); INSERT INTO public.user_roles(user_id,role) VALUES(NEW.id,'passenger') ON CONFLICT DO NOTHING; RETURN NEW; END $$;
CREATE TRIGGER on_auth_user_created_booka AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();
CREATE FUNCTION public.create_driver_application(p_association_id uuid,p_id_number_masked text,p_prdp_number text,p_operating_licence_number text,p_consent_accepted boolean) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE uid uuid:=(SELECT auth.uid()); BEGIN IF uid IS NULL THEN RAISE EXCEPTION 'Sign-in required'; END IF; IF p_consent_accepted IS DISTINCT FROM true THEN RAISE EXCEPTION 'POPIA consent is required'; END IF; IF p_id_number_masked IS NULL OR position('*' in p_id_number_masked)=0 THEN RAISE EXCEPTION 'Only a masked ID number may be saved'; END IF; IF NOT EXISTS(SELECT 1 FROM public.associations WHERE id=p_association_id AND is_approved) THEN RAISE EXCEPTION 'Choose an approved association'; END IF; INSERT INTO public.drivers(profile_id,association_id,verification_status,id_number_masked,prdp_number,operating_licence_number,consent_accepted_at) VALUES(uid,p_association_id,'submitted',p_id_number_masked,nullif(p_prdp_number,''),nullif(p_operating_licence_number,''),now()) ON CONFLICT(profile_id) DO UPDATE SET association_id=EXCLUDED.association_id,verification_status=CASE WHEN public.drivers.verification_status IN('draft','needs_correction') THEN 'submitted' ELSE public.drivers.verification_status END,id_number_masked=EXCLUDED.id_number_masked,prdp_number=EXCLUDED.prdp_number,operating_licence_number=EXCLUDED.operating_licence_number,consent_accepted_at=coalesce(public.drivers.consent_accepted_at,EXCLUDED.consent_accepted_at),updated_at=now(); INSERT INTO public.user_roles(user_id,role) VALUES(uid,'driver') ON CONFLICT DO NOTHING; RETURN uid; END $$;
REVOKE ALL ON FUNCTION public.create_driver_application(uuid,text,text,text,boolean) FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.create_driver_application(uuid,text,text,text,boolean) TO authenticated;
CREATE FUNCTION public.review_driver_application(p_driver_profile_id uuid,p_decision text,p_notes text DEFAULT NULL) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE aid uuid; prev text; actor uuid:=(SELECT auth.uid()); BEGIN IF p_decision NOT IN('verified','needs_correction','rejected') THEN RAISE EXCEPTION 'Unsupported verification decision'; END IF; SELECT association_id,verification_status INTO aid,prev FROM public.drivers WHERE profile_id=p_driver_profile_id FOR UPDATE; IF NOT FOUND THEN RAISE EXCEPTION 'Driver application not found'; END IF; IF NOT(public.has_role(actor,'admin') OR public.has_association_access(aid)) THEN RAISE EXCEPTION 'You cannot review applications for this association'; END IF; IF prev NOT IN('submitted','pending','needs_correction') THEN RAISE EXCEPTION 'This application is not awaiting a review'; END IF; IF p_decision='verified' AND NOT EXISTS(SELECT 1 FROM public.associations WHERE id=aid AND is_approved) THEN RAISE EXCEPTION 'The association must be approved before this driver can be verified'; END IF; UPDATE public.drivers SET verification_status=p_decision,updated_at=now() WHERE profile_id=p_driver_profile_id; INSERT INTO public.audit_log(actor_profile_id,action,entity_type,entity_id,details) VALUES(actor,'driver_verification_'||p_decision,'driver',p_driver_profile_id,jsonb_build_object('previous_status',prev,'decision',p_decision,'notes',p_notes)); END $$;
REVOKE ALL ON FUNCTION public.review_driver_application(uuid,text,text) FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.review_driver_application(uuid,text,text) TO authenticated;
CREATE FUNCTION public.expire_pending_bookings() RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE n integer; BEGIN WITH expired AS(UPDATE public.bookings b SET status='expired',updated_at=now() WHERE b.status='requested' AND b.response_deadline<=now() RETURNING b.id), candidates AS(SELECT p.id,p.total_amount FROM expired e JOIN public.payments p ON p.booking_id=e.id WHERE p.status IN('pending','confirmed')), ins AS(INSERT INTO public.refunds(payment_id,amount,status) SELECT id,total_amount,'pending' FROM candidates ON CONFLICT(payment_id) DO NOTHING RETURNING payment_id), upd AS(UPDATE public.payments p SET status='refund_pending',updated_at=now() WHERE p.id IN(SELECT id FROM candidates) RETURNING p.id) SELECT count(*)::integer INTO n FROM expired; RETURN coalesce(n,0); END $$;
REVOKE ALL ON FUNCTION public.expire_pending_bookings() FROM PUBLIC; GRANT EXECUTE ON FUNCTION public.expire_pending_bookings() TO anon,authenticated,service_role;
CREATE FUNCTION public.request_booking(p_listing_id uuid,p_seats integer,p_payment_method text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE l public.listings%ROWTYPE; v public.vehicles%ROWTYPE; uid uuid:=(SELECT auth.uid()); used integer; ref text; b public.bookings%ROWTYPE; seconds integer; sub numeric(10,2); sf numeric(10,2); cf numeric(10,2); total numeric(10,2); pid uuid; BEGIN IF uid IS NULL OR NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=uid) THEN RAISE EXCEPTION 'A passenger account is required'; END IF; IF p_seats IS NULL OR p_seats<1 THEN RAISE EXCEPTION 'Select at least one seat'; END IF; IF p_payment_method NOT IN('online','cash') THEN RAISE EXCEPTION 'Choose online or cash payment'; END IF; PERFORM public.expire_pending_bookings(); SELECT * INTO l FROM public.listings WHERE id=p_listing_id FOR UPDATE; IF NOT FOUND OR l.status<>'scheduled' OR l.depart_at<=now() THEN RAISE EXCEPTION 'This trip is no longer available'; END IF; SELECT * INTO v FROM public.vehicles WHERE id=l.vehicle_id; IF NOT FOUND OR NOT v.active THEN RAISE EXCEPTION 'This vehicle is not available'; END IF; IF NOT EXISTS(SELECT 1 FROM public.drivers d JOIN public.associations a ON a.id=d.association_id WHERE d.profile_id=v.driver_profile_id AND d.verification_status='verified' AND a.is_approved) THEN RAISE EXCEPTION 'This driver is not currently verified'; END IF; SELECT coalesce(sum(seats),0)::integer INTO used FROM public.bookings WHERE listing_id=p_listing_id AND(status='accepted' OR(status='requested' AND response_deadline>now())); IF used+p_seats>v.seat_capacity THEN RAISE EXCEPTION 'Only % seats are available',greatest(v.seat_capacity-used,0); END IF; SELECT (value->>'value')::integer INTO seconds FROM public.policy_settings WHERE key='response_window_seconds'; seconds:=coalesce(seconds,600); ref:='BK-'||lpad(nextval('public.booking_reference_seq')::text,4,'0'); INSERT INTO public.bookings(reference,listing_id,passenger_profile_id,seats,payment_method,status,response_deadline) VALUES(ref,p_listing_id,uid,p_seats,p_payment_method,'requested',now()+make_interval(secs=>seconds)) RETURNING * INTO b; IF p_payment_method='online' THEN sub:=round(l.fare*p_seats,2); SELECT round(sub*coalesce((value->>'value')::numeric,0.10),2) INTO sf FROM public.policy_settings WHERE key='service_fee_rate'; SELECT round((sub+coalesce(sf,round(sub*0.10,2)))*coalesce((value->>'value')::numeric,0.03),2) INTO cf FROM public.policy_settings WHERE key='card_fee_rate'; sf:=coalesce(sf,round(sub*0.10,2)); cf:=coalesce(cf,round((sub+sf)*0.03,2)); total:=sub+sf+cf; INSERT INTO public.payments(booking_id,seat_subtotal,service_fee,card_fee,total_amount,status) VALUES(b.id,sub,sf,cf,total,'pending') RETURNING id INTO pid; END IF; RETURN jsonb_build_object('booking_id',b.id,'reference',b.reference,'response_deadline',b.response_deadline,'payment_id',pid,'seats',p_seats,'status',b.status); END $$;
REVOKE ALL ON FUNCTION public.request_booking(uuid,integer,text) FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.request_booking(uuid,integer,text) TO authenticated;
CREATE FUNCTION public.respond_to_booking(p_booking_id uuid,p_decision text) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE b public.bookings%ROWTYPE; lid uuid; did uuid; BEGIN IF p_decision NOT IN('accepted','rejected') THEN RAISE EXCEPTION 'Choose accept or reject'; END IF; SELECT listing_id INTO lid FROM public.bookings WHERE id=p_booking_id; IF NOT FOUND THEN RAISE EXCEPTION 'Booking not found'; END IF; SELECT v.driver_profile_id INTO did FROM public.listings l JOIN public.vehicles v ON v.id=l.vehicle_id WHERE l.id=lid FOR UPDATE OF l; IF did IS DISTINCT FROM(SELECT auth.uid()) THEN RAISE EXCEPTION 'Only the trip driver can respond'; END IF; PERFORM public.expire_pending_bookings(); SELECT * INTO b FROM public.bookings WHERE id=p_booking_id FOR UPDATE; IF b.status<>'requested' OR b.response_deadline<=now() THEN RETURN 'expired'; END IF; IF p_decision='accepted' THEN UPDATE public.bookings SET status='accepted',updated_at=now() WHERE id=p_booking_id; RETURN 'accepted'; END IF; UPDATE public.bookings SET status='rejected',updated_at=now() WHERE id=p_booking_id; WITH c AS(SELECT id,total_amount FROM public.payments WHERE booking_id=p_booking_id AND status IN('pending','confirmed')),i AS(INSERT INTO public.refunds(payment_id,amount,status) SELECT id,total_amount,'pending' FROM c ON CONFLICT(payment_id) DO NOTHING RETURNING payment_id) UPDATE public.payments SET status='refund_pending',updated_at=now() WHERE id IN(SELECT id FROM c); RETURN 'rejected'; END $$;
REVOKE ALL ON FUNCTION public.respond_to_booking(uuid,text) FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.respond_to_booking(uuid,text) TO authenticated;
CREATE FUNCTION public.publish_listing(p_vehicle_id uuid,p_route_id uuid,p_depart_at timestamptz,p_fare numeric) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE id_value uuid; aid uuid; BEGIN SELECT d.association_id INTO aid FROM public.vehicles v JOIN public.drivers d ON d.profile_id=v.driver_profile_id WHERE v.id=p_vehicle_id AND v.driver_profile_id=(SELECT auth.uid()) AND v.active AND d.verification_status='verified'; IF aid IS NULL THEN RAISE EXCEPTION 'An active vehicle and verified driver profile are required'; END IF; IF NOT EXISTS(SELECT 1 FROM public.routes r JOIN public.associations a ON a.id=r.association_id WHERE r.id=p_route_id AND r.association_id=aid AND r.approved AND a.is_approved AND p_fare BETWEEN r.min_fare AND r.max_fare) THEN RAISE EXCEPTION 'The route is not approved or the fare is outside its allowed range'; END IF; IF p_depart_at<=now() THEN RAISE EXCEPTION 'Departure time must be in the future'; END IF; INSERT INTO public.listings(vehicle_id,route_id,depart_at,fare) VALUES(p_vehicle_id,p_route_id,p_depart_at,p_fare) RETURNING public.listings.id INTO id_value; RETURN id_value; END $$;
REVOKE ALL ON FUNCTION public.publish_listing(uuid,uuid,timestamptz,numeric) FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.publish_listing(uuid,uuid,timestamptz,numeric) TO authenticated;
CREATE FUNCTION public.complete_listing_trip(p_listing_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE did uuid; fare_value numeric(10,2); amount numeric(10,2); timing text; BEGIN SELECT v.driver_profile_id,l.fare INTO did,fare_value FROM public.listings l JOIN public.vehicles v ON v.id=l.vehicle_id WHERE l.id=p_listing_id FOR UPDATE OF l; IF NOT FOUND OR did IS DISTINCT FROM(SELECT auth.uid()) THEN RAISE EXCEPTION 'Only this trip driver can complete it'; END IF; UPDATE public.listings SET status='completed',updated_at=now() WHERE id=p_listing_id AND status='scheduled'; UPDATE public.bookings SET status='completed',updated_at=now() WHERE listing_id=p_listing_id AND status='accepted'; SELECT coalesce(sum(b.seats*fare_value),0) INTO amount FROM public.bookings b JOIN public.payments p ON p.booking_id=b.id WHERE b.listing_id=p_listing_id AND b.status='completed' AND b.payment_method='online' AND p.status='confirmed'; SELECT coalesce(value->>'value','1-2 business days*') INTO timing FROM public.policy_settings WHERE key='payout_timing'; IF amount>0 THEN INSERT INTO public.payouts(driver_profile_id,listing_id,amount,expected_timing) VALUES(did,p_listing_id,amount,coalesce(timing,'1-2 business days*')) ON CONFLICT(listing_id) DO NOTHING; END IF; END $$;
REVOKE ALL ON FUNCTION public.complete_listing_trip(uuid) FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.complete_listing_trip(uuid) TO authenticated;

INSERT INTO public.policy_settings(key,value,description) VALUES('response_window_seconds','{"value":600}'::jsonb,'10-minute response window; default, not final'),('service_fee_rate','{"value":0.10}'::jsonb,'10% Booka service fee; default, not final'),('card_fee_rate','{"value":0.03}'::jsonb,'3% card fee; default, not final'),('payout_timing','{"value":"1-2 business days*"}'::jsonb,'Payout timing; default, not final'),('cancellation_policy','{"value":"Cancellation terms to be confirmed"}'::jsonb,'Cancellation policy; default, not final'),('subscription_grace_period_days','{"value":7}'::jsonb,'Grace period; default, not final'),('fare_disclaimer','{"value":"Estimate, to be confirmed"}'::jsonb,'Fare estimates; default, not final');
INSERT INTO public.plans(name,price,is_estimate) VALUES('Starter',149,true),('Growth',499,true),('Pro',1199,true);
UPDATE public.listings SET vehicle_id='c0000000-0000-4000-8000-000000000002' WHERE id='e0000000-0000-4000-8000-000000000002';
UPDATE public.listings SET vehicle_id='c0000000-0000-4000-8000-000000000003' WHERE id='e0000000-0000-4000-8000-000000000003';
CREATE VIEW public.listing_availability WITH(security_barrier=true) AS SELECT l.id AS listing_id,l.depart_at,l.fare,l.status AS listing_status,r.pickup,r.destination,r.association_fare,v.make,v.model,v.seat_capacity,p.display_name AS driver_name,greatest(v.seat_capacity-coalesce(sum(b.seats) FILTER(WHERE b.status='accepted' OR(b.status='requested' AND b.response_deadline>now())),0)::integer,0) AS available_seats,CASE WHEN greatest(v.seat_capacity-coalesce(sum(b.seats) FILTER(WHERE b.status='accepted' OR(b.status='requested' AND b.response_deadline>now())),0)::integer,0)=0 THEN 'full' ELSE 'scheduled' END AS availability_status FROM public.listings l JOIN public.vehicles v ON v.id=l.vehicle_id AND v.active JOIN public.drivers d ON d.profile_id=v.driver_profile_id AND d.verification_status='verified' JOIN public.profiles p ON p.id=d.profile_id JOIN public.routes r ON r.id=l.route_id AND r.approved JOIN public.associations a ON a.id=r.association_id AND a.is_approved AND a.id=d.association_id LEFT JOIN public.bookings b ON b.listing_id=l.id WHERE l.status='scheduled' AND l.depart_at>now() GROUP BY l.id,r.id,v.id,p.id;

GRANT SELECT,UPDATE(display_name,avatar_url) ON public.profiles TO authenticated;
GRANT SELECT,UPDATE(phone_number) ON public.private_profiles TO authenticated;
GRANT SELECT ON public.user_roles TO authenticated;
GRANT SELECT ON public.associations TO anon,authenticated; GRANT INSERT,UPDATE,DELETE ON public.associations TO authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.association_reviewers TO authenticated;
REVOKE ALL ON public.drivers FROM anon; GRANT SELECT(profile_id,association_id,verification_status) ON public.drivers TO anon; GRANT SELECT ON public.drivers TO authenticated;
GRANT SELECT(id,driver_profile_id,make,model,seat_capacity,active) ON public.vehicles TO anon; GRANT SELECT ON public.vehicles TO authenticated; GRANT INSERT,UPDATE ON public.vehicles TO authenticated;
GRANT SELECT ON public.routes TO anon,authenticated; GRANT INSERT,UPDATE,DELETE ON public.routes TO authenticated;
GRANT SELECT ON public.listings TO anon,authenticated; GRANT UPDATE(depart_at,fare,status) ON public.listings TO authenticated;
GRANT SELECT ON public.bookings TO authenticated; GRANT SELECT ON public.payments,public.refunds,public.payouts TO authenticated;
GRANT SELECT ON public.plans TO anon,authenticated; GRANT INSERT,UPDATE,DELETE ON public.plans TO authenticated; GRANT SELECT ON public.subscriptions TO authenticated;
GRANT SELECT ON public.reviews TO anon,authenticated; GRANT INSERT ON public.reviews TO authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.saved_pickups TO authenticated;
GRANT SELECT ON public.policy_settings TO anon,authenticated; GRANT UPDATE(value,description) ON public.policy_settings TO authenticated; GRANT SELECT ON public.audit_log TO authenticated;
GRANT ALL ON public.profiles,public.private_profiles,public.user_roles,public.associations,public.association_reviewers,public.drivers,public.vehicles,public.routes,public.listings,public.bookings,public.payments,public.refunds,public.payouts,public.plans,public.subscriptions,public.reviews,public.saved_pickups,public.policy_settings,public.audit_log TO service_role;
GRANT SELECT ON public.listing_availability TO anon,authenticated,service_role; GRANT USAGE,SELECT ON SEQUENCE public.booking_reference_seq TO service_role;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY; ALTER TABLE public.private_profiles ENABLE ROW LEVEL SECURITY; ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY; ALTER TABLE public.associations ENABLE ROW LEVEL SECURITY; ALTER TABLE public.association_reviewers ENABLE ROW LEVEL SECURITY; ALTER TABLE public.drivers ENABLE ROW LEVEL SECURITY; ALTER TABLE public.vehicles ENABLE ROW LEVEL SECURITY; ALTER TABLE public.routes ENABLE ROW LEVEL SECURITY; ALTER TABLE public.listings ENABLE ROW LEVEL SECURITY; ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY; ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY; ALTER TABLE public.refunds ENABLE ROW LEVEL SECURITY; ALTER TABLE public.payouts ENABLE ROW LEVEL SECURITY; ALTER TABLE public.plans ENABLE ROW LEVEL SECURITY; ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY; ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY; ALTER TABLE public.saved_pickups ENABLE ROW LEVEL SECURITY; ALTER TABLE public.policy_settings ENABLE ROW LEVEL SECURITY; ALTER TABLE public.audit_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY profiles_read ON public.profiles FOR SELECT TO authenticated USING(auth_user_id=(SELECT auth.uid()) OR public.has_role((SELECT auth.uid()),'admin') OR EXISTS(SELECT 1 FROM public.drivers d WHERE d.profile_id=profiles.id AND public.has_association_access(d.association_id)) OR EXISTS(SELECT 1 FROM public.drivers d JOIN public.associations a ON a.id=d.association_id WHERE d.profile_id=profiles.id AND d.verification_status='verified' AND a.is_approved));
CREATE POLICY profiles_public_verified_driver ON public.profiles FOR SELECT TO anon USING(EXISTS(SELECT 1 FROM public.drivers d JOIN public.associations a ON a.id=d.association_id WHERE d.profile_id=profiles.id AND d.verification_status='verified' AND a.is_approved));
CREATE POLICY profiles_update_self ON public.profiles FOR UPDATE TO authenticated USING(auth_user_id=(SELECT auth.uid())) WITH CHECK(auth_user_id=(SELECT auth.uid()));
CREATE POLICY private_profiles_owner_read ON public.private_profiles FOR SELECT TO authenticated USING(profile_id=(SELECT auth.uid()) OR public.has_role((SELECT auth.uid()),'admin'));
CREATE POLICY private_profiles_owner_update ON public.private_profiles FOR UPDATE TO authenticated USING(profile_id=(SELECT auth.uid())) WITH CHECK(profile_id=(SELECT auth.uid()));
CREATE POLICY user_roles_read_own_or_admin ON public.user_roles FOR SELECT TO authenticated USING(user_id=(SELECT auth.uid()) OR public.has_role((SELECT auth.uid()),'admin'));
CREATE POLICY associations_public_read ON public.associations FOR SELECT TO anon USING(is_approved);
CREATE POLICY associations_read ON public.associations FOR SELECT TO authenticated USING(is_approved OR public.has_role((SELECT auth.uid()),'admin') OR public.has_association_access(id));
CREATE POLICY associations_admin_manage ON public.associations FOR ALL TO authenticated USING(public.has_role((SELECT auth.uid()),'admin')) WITH CHECK(public.has_role((SELECT auth.uid()),'admin'));
CREATE POLICY association_reviewers_read ON public.association_reviewers FOR SELECT TO authenticated USING(profile_id=(SELECT auth.uid()) OR public.has_role((SELECT auth.uid()),'admin'));
CREATE POLICY association_reviewers_admin_manage ON public.association_reviewers FOR ALL TO authenticated USING(public.has_role((SELECT auth.uid()),'admin')) WITH CHECK(public.has_role((SELECT auth.uid()),'admin'));
CREATE POLICY drivers_public_verified_read ON public.drivers FOR SELECT TO anon USING(verification_status='verified' AND EXISTS(SELECT 1 FROM public.associations a WHERE a.id=drivers.association_id AND a.is_approved));
CREATE POLICY drivers_read_owner_reviewer_admin ON public.drivers FOR SELECT TO authenticated USING(profile_id=(SELECT auth.uid()) OR public.has_role((SELECT auth.uid()),'admin') OR public.has_association_access(association_id));
CREATE POLICY vehicles_public_active_verified_read ON public.vehicles FOR SELECT TO anon USING(active AND EXISTS(SELECT 1 FROM public.drivers d JOIN public.associations a ON a.id=d.association_id WHERE d.profile_id=vehicles.driver_profile_id AND d.verification_status='verified' AND a.is_approved));
CREATE POLICY vehicles_read_owner_reviewer_admin ON public.vehicles FOR SELECT TO authenticated USING(driver_profile_id=(SELECT auth.uid()) OR public.has_role((SELECT auth.uid()),'admin') OR EXISTS(SELECT 1 FROM public.drivers d WHERE d.profile_id=vehicles.driver_profile_id AND public.has_association_access(d.association_id)) OR(active AND EXISTS(SELECT 1 FROM public.drivers d JOIN public.associations a ON a.id=d.association_id WHERE d.profile_id=vehicles.driver_profile_id AND d.verification_status='verified' AND a.is_approved)));
CREATE POLICY vehicles_owner_insert ON public.vehicles FOR INSERT TO authenticated WITH CHECK(driver_profile_id=(SELECT auth.uid()));
CREATE POLICY vehicles_owner_update ON public.vehicles FOR UPDATE TO authenticated USING(driver_profile_id=(SELECT auth.uid())) WITH CHECK(driver_profile_id=(SELECT auth.uid()));
CREATE POLICY routes_public_approved_read ON public.routes FOR SELECT TO anon USING(approved AND EXISTS(SELECT 1 FROM public.associations a WHERE a.id=routes.association_id AND a.is_approved));
CREATE POLICY routes_read ON public.routes FOR SELECT TO authenticated USING(approved OR public.has_role((SELECT auth.uid()),'admin') OR public.has_association_access(association_id));
CREATE POLICY routes_admin_manage ON public.routes FOR ALL TO authenticated USING(public.has_role((SELECT auth.uid()),'admin')) WITH CHECK(public.has_role((SELECT auth.uid()),'admin'));
CREATE POLICY listings_public_scheduled_read ON public.listings FOR SELECT TO anon USING(status='scheduled' AND depart_at>now() AND EXISTS(SELECT 1 FROM public.routes r JOIN public.vehicles v ON v.id=listings.vehicle_id JOIN public.drivers d ON d.profile_id=v.driver_profile_id JOIN public.associations a ON a.id=d.association_id WHERE r.id=listings.route_id AND r.approved AND a.is_approved AND d.verification_status='verified' AND r.association_id=a.id));
CREATE POLICY listings_read ON public.listings FOR SELECT TO authenticated USING((status='scheduled' AND depart_at>now() AND EXISTS(SELECT 1 FROM public.routes r JOIN public.vehicles v ON v.id=listings.vehicle_id JOIN public.drivers d ON d.profile_id=v.driver_profile_id JOIN public.associations a ON a.id=d.association_id WHERE r.id=listings.route_id AND r.approved AND a.is_approved AND d.verification_status='verified' AND r.association_id=a.id)) OR EXISTS(SELECT 1 FROM public.vehicles v WHERE v.id=listings.vehicle_id AND v.driver_profile_id=(SELECT auth.uid())) OR public.has_role((SELECT auth.uid()),'admin') OR EXISTS(SELECT 1 FROM public.vehicles v JOIN public.drivers d ON d.profile_id=v.driver_profile_id WHERE v.id=listings.vehicle_id AND public.has_association_access(d.association_id)) OR EXISTS(SELECT 1 FROM public.bookings b WHERE b.listing_id=listings.id AND b.passenger_profile_id=(SELECT auth.uid())));
CREATE POLICY listings_driver_update ON public.listings FOR UPDATE TO authenticated USING(EXISTS(SELECT 1 FROM public.vehicles v JOIN public.drivers d ON d.profile_id=v.driver_profile_id WHERE v.id=listings.vehicle_id AND v.driver_profile_id=(SELECT auth.uid()) AND d.verification_status='verified')) WITH CHECK(fare BETWEEN(SELECT r.min_fare FROM public.routes r WHERE r.id=listings.route_id) AND(SELECT r.max_fare FROM public.routes r WHERE r.id=listings.route_id));
CREATE POLICY bookings_read_participants_reviewers_admin ON public.bookings FOR SELECT TO authenticated USING(passenger_profile_id=(SELECT auth.uid()) OR public.has_role((SELECT auth.uid()),'admin') OR EXISTS(SELECT 1 FROM public.listings l JOIN public.vehicles v ON v.id=l.vehicle_id WHERE l.id=bookings.listing_id AND v.driver_profile_id=(SELECT auth.uid())) OR EXISTS(SELECT 1 FROM public.listings l JOIN public.vehicles v ON v.id=l.vehicle_id JOIN public.drivers d ON d.profile_id=v.driver_profile_id WHERE l.id=bookings.listing_id AND public.has_association_access(d.association_id)));
CREATE POLICY payments_read_participants_admin ON public.payments FOR SELECT TO authenticated USING(public.has_role((SELECT auth.uid()),'admin') OR EXISTS(SELECT 1 FROM public.bookings b WHERE b.id=payments.booking_id AND b.passenger_profile_id=(SELECT auth.uid())) OR EXISTS(SELECT 1 FROM public.bookings b JOIN public.listings l ON l.id=b.listing_id JOIN public.vehicles v ON v.id=l.vehicle_id WHERE b.id=payments.booking_id AND v.driver_profile_id=(SELECT auth.uid())));
CREATE POLICY refunds_read_participants_admin ON public.refunds FOR SELECT TO authenticated USING(public.has_role((SELECT auth.uid()),'admin') OR EXISTS(SELECT 1 FROM public.payments p JOIN public.bookings b ON b.id=p.booking_id WHERE p.id=refunds.payment_id AND b.passenger_profile_id=(SELECT auth.uid())) OR EXISTS(SELECT 1 FROM public.payments p JOIN public.bookings b ON b.id=p.booking_id JOIN public.listings l ON l.id=b.listing_id JOIN public.vehicles v ON v.id=l.vehicle_id WHERE p.id=refunds.payment_id AND v.driver_profile_id=(SELECT auth.uid())));
CREATE POLICY payouts_read_owner_admin ON public.payouts FOR SELECT TO authenticated USING(driver_profile_id=(SELECT auth.uid()) OR public.has_role((SELECT auth.uid()),'admin'));
CREATE POLICY plans_public_read ON public.plans FOR SELECT TO anon USING(active);
CREATE POLICY plans_read ON public.plans FOR SELECT TO authenticated USING(active OR public.has_role((SELECT auth.uid()),'admin'));
CREATE POLICY plans_admin_manage ON public.plans FOR ALL TO authenticated USING(public.has_role((SELECT auth.uid()),'admin')) WITH CHECK(public.has_role((SELECT auth.uid()),'admin'));
CREATE POLICY subscriptions_read_owner_admin ON public.subscriptions FOR SELECT TO authenticated USING(driver_profile_id=(SELECT auth.uid()) OR public.has_role((SELECT auth.uid()),'admin'));
CREATE POLICY reviews_public_read ON public.reviews FOR SELECT TO anon USING(true); CREATE POLICY reviews_read ON public.reviews FOR SELECT TO authenticated USING(true);
CREATE POLICY reviews_passenger_create_completed_booking ON public.reviews FOR INSERT TO authenticated WITH CHECK(passenger_profile_id=(SELECT auth.uid()) AND EXISTS(SELECT 1 FROM public.bookings b JOIN public.listings l ON l.id=b.listing_id WHERE b.id=reviews.booking_id AND b.passenger_profile_id=(SELECT auth.uid()) AND b.status='completed' AND l.status='completed'));
CREATE POLICY saved_pickups_owner_read ON public.saved_pickups FOR SELECT TO authenticated USING(profile_id=(SELECT auth.uid())); CREATE POLICY saved_pickups_owner_insert ON public.saved_pickups FOR INSERT TO authenticated WITH CHECK(profile_id=(SELECT auth.uid())); CREATE POLICY saved_pickups_owner_update ON public.saved_pickups FOR UPDATE TO authenticated USING(profile_id=(SELECT auth.uid())) WITH CHECK(profile_id=(SELECT auth.uid())); CREATE POLICY saved_pickups_owner_delete ON public.saved_pickups FOR DELETE TO authenticated USING(profile_id=(SELECT auth.uid()));
CREATE POLICY policy_settings_public_read ON public.policy_settings FOR SELECT TO anon USING(true); CREATE POLICY policy_settings_read ON public.policy_settings FOR SELECT TO authenticated USING(true); CREATE POLICY policy_settings_admin_update ON public.policy_settings FOR UPDATE TO authenticated USING(public.has_role((SELECT auth.uid()),'admin')) WITH CHECK(public.has_role((SELECT auth.uid()),'admin'));
CREATE POLICY audit_log_admin_read ON public.audit_log FOR SELECT TO authenticated USING(public.has_role((SELECT auth.uid()),'admin')); CREATE POLICY audit_log_reviewer_read ON public.audit_log FOR SELECT TO authenticated USING(entity_type='driver' AND EXISTS(SELECT 1 FROM public.drivers d WHERE d.profile_id=audit_log.entity_id AND public.has_association_access(d.association_id)));
DO $$ DECLARE t text; BEGIN FOREACH t IN ARRAY ARRAY['profiles','private_profiles','associations','drivers','vehicles','routes','listings','bookings','payments','refunds','payouts','subscriptions','saved_pickups','policy_settings'] LOOP EXECUTE format('CREATE TRIGGER %I BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at()',t||'_updated_at',t); END LOOP; END $$;


-- Security hardening applied after the foundation migration.
REVOKE ALL ON FUNCTION public.handle_new_auth_user() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.expire_pending_bookings() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.expire_pending_bookings() TO service_role;

CREATE INDEX IF NOT EXISTS policy_settings_updated_by_idx ON public.policy_settings(updated_by);
CREATE INDEX IF NOT EXISTS reviews_passenger_profile_idx ON public.reviews(passenger_profile_id);
CREATE INDEX IF NOT EXISTS subscriptions_plan_idx ON public.subscriptions(plan_id);


-- Follow-up migration: 20261218100026_booka_rls_least_privilege_and_invoker_view.sql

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


-- Follow-up migration: 20261218100140_booka_break_booking_listing_rls_recursion.sql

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


-- Follow-up migration: 20261218100232_booka_lock_submitted_driver_applications.sql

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


-- Follow-up migration: 20261218100325_booka_move_authorization_helpers_private.sql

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


-- Follow-up migration: 20261218100432_booka_remove_duplicate_permissive_read_policies.sql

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
