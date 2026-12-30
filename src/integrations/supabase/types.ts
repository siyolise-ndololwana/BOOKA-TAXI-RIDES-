export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.2";
  };
  public: {
    Tables: {
      association_reviewers: {
        Row: {
          association_id: string;
          created_at: string;
          profile_id: string;
        };
        ComputedFields: never;
        Insert: {
          association_id: string;
          created_at?: string;
          profile_id: string;
        };
        Update: {
          association_id?: string;
          created_at?: string;
          profile_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "association_reviewers_association_id_fkey";
            columns: ["association_id"];
            isOneToOne: false;
            referencedRelation: "associations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "association_reviewers_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      associations: {
        Row: {
          created_at: string;
          id: string;
          is_approved: boolean;
          name: string;
          province: string;
          town: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          is_approved?: boolean;
          name: string;
          province?: string;
          town: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          is_approved?: boolean;
          name?: string;
          province?: string;
          town?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      audit_log: {
        Row: {
          action: string;
          actor_profile_id: string | null;
          created_at: string;
          details: NonNullable<Json>;
          entity_id: string | null;
          entity_type: string;
          id: string;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          actor_profile_id?: string | null;
          created_at?: string;
          details?: NonNullable<Json>;
          entity_id?: string | null;
          entity_type: string;
          id?: string;
        };
        Update: {
          action?: string;
          actor_profile_id?: string | null;
          created_at?: string;
          details?: NonNullable<Json>;
          entity_id?: string | null;
          entity_type?: string;
          id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "audit_log_actor_profile_id_fkey";
            columns: ["actor_profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      bookings: {
        Row: {
          cash_paid: boolean;
          created_at: string;
          id: string;
          listing_id: string;
          passenger_profile_id: string;
          payment_method: string;
          reference: string;
          response_deadline: string;
          seats: number;
          status: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          cash_paid?: boolean;
          created_at?: string;
          id?: string;
          listing_id: string;
          passenger_profile_id: string;
          payment_method: string;
          reference: string;
          response_deadline: string;
          seats: number;
          status?: string;
          updated_at?: string;
        };
        Update: {
          cash_paid?: boolean;
          created_at?: string;
          id?: string;
          listing_id?: string;
          passenger_profile_id?: string;
          payment_method?: string;
          reference?: string;
          response_deadline?: string;
          seats?: number;
          status?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "bookings_listing_id_fkey";
            columns: ["listing_id"];
            isOneToOne: false;
            referencedRelation: "listing_availability";
            referencedColumns: ["listing_id"];
          },
          {
            foreignKeyName: "bookings_listing_id_fkey";
            columns: ["listing_id"];
            isOneToOne: false;
            referencedRelation: "listings";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "bookings_passenger_profile_id_fkey";
            columns: ["passenger_profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      driver_documents: {
        Row: {
          created_at: string;
          document_type: string;
          driver_profile_id: string;
          file_size_bytes: number;
          id: string;
          mime_type: string;
          original_filename: string;
          review_notes: string | null;
          reviewed_at: string | null;
          reviewer_profile_id: string | null;
          status: string;
          storage_path: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          document_type: string;
          driver_profile_id: string;
          file_size_bytes: number;
          id?: string;
          mime_type: string;
          original_filename: string;
          review_notes?: string | null;
          reviewed_at?: string | null;
          reviewer_profile_id?: string | null;
          status?: string;
          storage_path: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          document_type?: string;
          driver_profile_id?: string;
          file_size_bytes?: number;
          id?: string;
          mime_type?: string;
          original_filename?: string;
          review_notes?: string | null;
          reviewed_at?: string | null;
          reviewer_profile_id?: string | null;
          status?: string;
          storage_path?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "driver_documents_driver_profile_id_fkey";
            columns: ["driver_profile_id"];
            isOneToOne: false;
            referencedRelation: "drivers";
            referencedColumns: ["profile_id"];
          },
          {
            foreignKeyName: "driver_documents_reviewer_profile_id_fkey";
            columns: ["reviewer_profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      drivers: {
        Row: {
          association_id: string;
          consent_accepted_at: string | null;
          created_at: string;
          id_number_masked: string | null;
          operating_licence_number: string | null;
          prdp_number: string | null;
          profile_id: string;
          updated_at: string;
          verification_status: string;
        };
        ComputedFields: never;
        Insert: {
          association_id: string;
          consent_accepted_at?: string | null;
          created_at?: string;
          id_number_masked?: string | null;
          operating_licence_number?: string | null;
          prdp_number?: string | null;
          profile_id: string;
          updated_at?: string;
          verification_status?: string;
        };
        Update: {
          association_id?: string;
          consent_accepted_at?: string | null;
          created_at?: string;
          id_number_masked?: string | null;
          operating_licence_number?: string | null;
          prdp_number?: string | null;
          profile_id?: string;
          updated_at?: string;
          verification_status?: string;
        };
        Relationships: [
          {
            foreignKeyName: "drivers_association_id_fkey";
            columns: ["association_id"];
            isOneToOne: false;
            referencedRelation: "associations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "drivers_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      listings: {
        Row: {
          created_at: string;
          depart_at: string;
          fare: number;
          id: string;
          route_id: string;
          status: string;
          updated_at: string;
          vehicle_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          depart_at: string;
          fare: number;
          id?: string;
          route_id: string;
          status?: string;
          updated_at?: string;
          vehicle_id: string;
        };
        Update: {
          created_at?: string;
          depart_at?: string;
          fare?: number;
          id?: string;
          route_id?: string;
          status?: string;
          updated_at?: string;
          vehicle_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "listings_route_id_fkey";
            columns: ["route_id"];
            isOneToOne: false;
            referencedRelation: "routes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "listings_vehicle_id_fkey";
            columns: ["vehicle_id"];
            isOneToOne: false;
            referencedRelation: "vehicles";
            referencedColumns: ["id"];
          },
        ];
      };
      notifications: {
        Row: {
          body: string;
          created_at: string;
          entity_id: string | null;
          entity_type: string | null;
          id: string;
          read_at: string | null;
          recipient_profile_id: string;
          title: string;
        };
        ComputedFields: never;
        Insert: {
          body: string;
          created_at?: string;
          entity_id?: string | null;
          entity_type?: string | null;
          id?: string;
          read_at?: string | null;
          recipient_profile_id: string;
          title: string;
        };
        Update: {
          body?: string;
          created_at?: string;
          entity_id?: string | null;
          entity_type?: string | null;
          id?: string;
          read_at?: string | null;
          recipient_profile_id?: string;
          title?: string;
        };
        Relationships: [
          {
            foreignKeyName: "notifications_recipient_profile_id_fkey";
            columns: ["recipient_profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      payments: {
        Row: {
          booking_id: string;
          card_fee: number;
          created_at: string;
          id: string;
          provider: string;
          provider_reference: string | null;
          seat_subtotal: number;
          service_fee: number;
          status: string;
          total_amount: number;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          booking_id: string;
          card_fee: number;
          created_at?: string;
          id?: string;
          provider?: string;
          provider_reference?: string | null;
          seat_subtotal: number;
          service_fee: number;
          status?: string;
          total_amount: number;
          updated_at?: string;
        };
        Update: {
          booking_id?: string;
          card_fee?: number;
          created_at?: string;
          id?: string;
          provider?: string;
          provider_reference?: string | null;
          seat_subtotal?: number;
          service_fee?: number;
          status?: string;
          total_amount?: number;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "payments_booking_id_fkey";
            columns: ["booking_id"];
            isOneToOne: true;
            referencedRelation: "bookings";
            referencedColumns: ["id"];
          },
        ];
      };
      payouts: {
        Row: {
          amount: number;
          created_at: string;
          driver_profile_id: string;
          expected_timing: string;
          id: string;
          listing_id: string;
          provider: string;
          status: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          created_at?: string;
          driver_profile_id: string;
          expected_timing?: string;
          id?: string;
          listing_id: string;
          provider?: string;
          status?: string;
          updated_at?: string;
        };
        Update: {
          amount?: number;
          created_at?: string;
          driver_profile_id?: string;
          expected_timing?: string;
          id?: string;
          listing_id?: string;
          provider?: string;
          status?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "payouts_driver_profile_id_fkey";
            columns: ["driver_profile_id"];
            isOneToOne: false;
            referencedRelation: "drivers";
            referencedColumns: ["profile_id"];
          },
          {
            foreignKeyName: "payouts_listing_id_fkey";
            columns: ["listing_id"];
            isOneToOne: true;
            referencedRelation: "listing_availability";
            referencedColumns: ["listing_id"];
          },
          {
            foreignKeyName: "payouts_listing_id_fkey";
            columns: ["listing_id"];
            isOneToOne: true;
            referencedRelation: "listings";
            referencedColumns: ["id"];
          },
        ];
      };
      plans: {
        Row: {
          active: boolean;
          created_at: string;
          currency: string;
          id: string;
          is_estimate: boolean;
          name: string;
          price: number;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          created_at?: string;
          currency?: string;
          id?: string;
          is_estimate?: boolean;
          name: string;
          price: number;
        };
        Update: {
          active?: boolean;
          created_at?: string;
          currency?: string;
          id?: string;
          is_estimate?: boolean;
          name?: string;
          price?: number;
        };
        Relationships: [];
      };
      policy_settings: {
        Row: {
          description: string;
          key: string;
          updated_at: string;
          updated_by: string | null;
          value: NonNullable<Json>;
        };
        ComputedFields: never;
        Insert: {
          description: string;
          key: string;
          updated_at?: string;
          updated_by?: string | null;
          value: NonNullable<Json>;
        };
        Update: {
          description?: string;
          key?: string;
          updated_at?: string;
          updated_by?: string | null;
          value?: NonNullable<Json>;
        };
        Relationships: [];
      };
      private_profiles: {
        Row: {
          created_at: string;
          phone_number: string | null;
          profile_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          phone_number?: string | null;
          profile_id: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          phone_number?: string | null;
          profile_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "private_profiles_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          auth_user_id: string | null;
          avatar_url: string | null;
          created_at: string;
          display_name: string;
          id: string;
          is_demo: boolean;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          auth_user_id?: string | null;
          avatar_url?: string | null;
          created_at?: string;
          display_name: string;
          id?: string;
          is_demo?: boolean;
          updated_at?: string;
        };
        Update: {
          auth_user_id?: string | null;
          avatar_url?: string | null;
          created_at?: string;
          display_name?: string;
          id?: string;
          is_demo?: boolean;
          updated_at?: string;
        };
        Relationships: [];
      };
      refunds: {
        Row: {
          amount: number;
          created_at: string;
          id: string;
          payment_id: string;
          provider: string;
          provider_reference: string | null;
          status: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          created_at?: string;
          id?: string;
          payment_id: string;
          provider?: string;
          provider_reference?: string | null;
          status?: string;
          updated_at?: string;
        };
        Update: {
          amount?: number;
          created_at?: string;
          id?: string;
          payment_id?: string;
          provider?: string;
          provider_reference?: string | null;
          status?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "refunds_payment_id_fkey";
            columns: ["payment_id"];
            isOneToOne: true;
            referencedRelation: "payments";
            referencedColumns: ["id"];
          },
        ];
      };
      reviews: {
        Row: {
          booking_id: string;
          comment: string | null;
          created_at: string;
          driver_profile_id: string;
          id: string;
          passenger_profile_id: string;
          rating: number;
        };
        ComputedFields: never;
        Insert: {
          booking_id: string;
          comment?: string | null;
          created_at?: string;
          driver_profile_id: string;
          id?: string;
          passenger_profile_id: string;
          rating: number;
        };
        Update: {
          booking_id?: string;
          comment?: string | null;
          created_at?: string;
          driver_profile_id?: string;
          id?: string;
          passenger_profile_id?: string;
          rating?: number;
        };
        Relationships: [
          {
            foreignKeyName: "reviews_booking_id_fkey";
            columns: ["booking_id"];
            isOneToOne: true;
            referencedRelation: "bookings";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "reviews_driver_profile_id_fkey";
            columns: ["driver_profile_id"];
            isOneToOne: false;
            referencedRelation: "drivers";
            referencedColumns: ["profile_id"];
          },
          {
            foreignKeyName: "reviews_passenger_profile_id_fkey";
            columns: ["passenger_profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      routes: {
        Row: {
          approved: boolean;
          association_fare: number;
          association_id: string;
          created_at: string;
          destination: string;
          destination_latitude: number | null;
          destination_longitude: number | null;
          id: string;
          max_fare: number;
          min_fare: number;
          pickup: string;
          pickup_latitude: number | null;
          pickup_longitude: number | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          approved?: boolean;
          association_fare: number;
          association_id: string;
          created_at?: string;
          destination: string;
          destination_latitude?: number | null;
          destination_longitude?: number | null;
          id?: string;
          max_fare: number;
          min_fare: number;
          pickup: string;
          pickup_latitude?: number | null;
          pickup_longitude?: number | null;
          updated_at?: string;
        };
        Update: {
          approved?: boolean;
          association_fare?: number;
          association_id?: string;
          created_at?: string;
          destination?: string;
          destination_latitude?: number | null;
          destination_longitude?: number | null;
          id?: string;
          max_fare?: number;
          min_fare?: number;
          pickup?: string;
          pickup_latitude?: number | null;
          pickup_longitude?: number | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "routes_association_id_fkey";
            columns: ["association_id"];
            isOneToOne: false;
            referencedRelation: "associations";
            referencedColumns: ["id"];
          },
        ];
      };
      saved_pickups: {
        Row: {
          address: string;
          created_at: string;
          id: string;
          label: string;
          latitude: number | null;
          longitude: number | null;
          profile_id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          address: string;
          created_at?: string;
          id?: string;
          label: string;
          latitude?: number | null;
          longitude?: number | null;
          profile_id: string;
          updated_at?: string;
        };
        Update: {
          address?: string;
          created_at?: string;
          id?: string;
          label?: string;
          latitude?: number | null;
          longitude?: number | null;
          profile_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "saved_pickups_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      subscriptions: {
        Row: {
          created_at: string;
          current_period_ends_at: string | null;
          driver_profile_id: string;
          grace_period_ends_at: string | null;
          id: string;
          plan_id: string;
          status: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          current_period_ends_at?: string | null;
          driver_profile_id: string;
          grace_period_ends_at?: string | null;
          id?: string;
          plan_id: string;
          status?: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          current_period_ends_at?: string | null;
          driver_profile_id?: string;
          grace_period_ends_at?: string | null;
          id?: string;
          plan_id?: string;
          status?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "subscriptions_driver_profile_id_fkey";
            columns: ["driver_profile_id"];
            isOneToOne: false;
            referencedRelation: "drivers";
            referencedColumns: ["profile_id"];
          },
          {
            foreignKeyName: "subscriptions_plan_id_fkey";
            columns: ["plan_id"];
            isOneToOne: false;
            referencedRelation: "plans";
            referencedColumns: ["id"];
          },
        ];
      };
      trip_locations: {
        Row: {
          booking_id: string;
          driver_profile_id: string;
          latitude: number;
          longitude: number;
          recorded_at: string;
        };
        ComputedFields: never;
        Insert: {
          booking_id: string;
          driver_profile_id: string;
          latitude: number;
          longitude: number;
          recorded_at?: string;
        };
        Update: {
          booking_id?: string;
          driver_profile_id?: string;
          latitude?: number;
          longitude?: number;
          recorded_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "trip_locations_booking_id_fkey";
            columns: ["booking_id"];
            isOneToOne: true;
            referencedRelation: "bookings";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "trip_locations_driver_profile_id_fkey";
            columns: ["driver_profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      trip_shares: {
        Row: {
          booking_id: string;
          created_at: string;
          expires_at: string;
          id: string;
          passenger_profile_id: string;
          revoked_at: string | null;
          share_token: string;
        };
        ComputedFields: never;
        Insert: {
          booking_id: string;
          created_at?: string;
          expires_at: string;
          id?: string;
          passenger_profile_id: string;
          revoked_at?: string | null;
          share_token?: string;
        };
        Update: {
          booking_id?: string;
          created_at?: string;
          expires_at?: string;
          id?: string;
          passenger_profile_id?: string;
          revoked_at?: string | null;
          share_token?: string;
        };
        Relationships: [
          {
            foreignKeyName: "trip_shares_booking_id_fkey";
            columns: ["booking_id"];
            isOneToOne: false;
            referencedRelation: "bookings";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "trip_shares_passenger_profile_id_fkey";
            columns: ["passenger_profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      user_roles: {
        Row: {
          created_at: string;
          role: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          role: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          role?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      vehicles: {
        Row: {
          active: boolean;
          admin_approved: boolean;
          created_at: string;
          driver_profile_id: string;
          id: string;
          make: string;
          model: string;
          registration: string;
          seat_capacity: number;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          active?: boolean;
          admin_approved?: boolean;
          created_at?: string;
          driver_profile_id: string;
          id?: string;
          make: string;
          model: string;
          registration: string;
          seat_capacity: number;
          updated_at?: string;
        };
        Update: {
          active?: boolean;
          admin_approved?: boolean;
          created_at?: string;
          driver_profile_id?: string;
          id?: string;
          make?: string;
          model?: string;
          registration?: string;
          seat_capacity?: number;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "vehicles_driver_profile_id_fkey";
            columns: ["driver_profile_id"];
            isOneToOne: false;
            referencedRelation: "drivers";
            referencedColumns: ["profile_id"];
          },
        ];
      };
    };
    Views: {
      listing_availability: {
        Row: {
          association_fare: number | null;
          availability_status: string | null;
          available_seats: number | null;
          depart_at: string | null;
          destination: string | null;
          driver_name: string | null;
          fare: number | null;
          listing_id: string | null;
          listing_status: string | null;
          make: string | null;
          model: string | null;
          pickup: string | null;
          seat_capacity: number | null;
        };
        ComputedFields: never;
        Relationships: [];
      };
    };
    Functions: {
      assign_association_reviewer: {
        Args: { p_association_id: string; p_profile_id: string };
        Returns: undefined;
      };
      cancel_booking: { Args: { p_booking_id: string }; Returns: Json };
      cancel_listing_trip: { Args: { p_listing_id: string }; Returns: undefined };
      edit_listing_trip: {
        Args: { p_depart_at: string; p_fare: number; p_listing_id: string; p_route_id: string };
        Returns: undefined;
      };
      get_driver_trip_manifest: {
        Args: { p_listing_id: string };
        Returns: {
          active_share_token: string | null;
          booking_id: string;
          booking_reference: string;
          booking_status: string;
          cash_paid: boolean;
          location_recorded_at: string | null;
          passenger_name: string;
          passenger_phone: string | null;
          payment_status: string | null;
          passenger_profile_id: string;
          payment_method: string;
          seats: number;
          share_expires_at: string | null;
        }[];
      };
      complete_listing_trip: {
        Args: { p_listing_id: string };
        Returns: undefined;
      };
      create_driver_application: {
        Args: {
          p_association_id: string;
          p_consent_accepted: boolean;
          p_id_number_masked: string;
          p_operating_licence_number: string;
          p_prdp_number: string;
        };
        Returns: string;
      };
      create_trip_share: {
        Args: { p_booking_id: string; p_hours?: number };
        Returns: Json;
      };
      expire_pending_bookings: {
        Args: Record<PropertyKey, never>;
        Returns: number;
      };
      get_shared_trip: { Args: { p_token: string }; Returns: Json };
      has_association_access: {
        Args: { _association_id: string };
        Returns: boolean;
      };
      has_role: { Args: { _role: string; _user_id: string }; Returns: boolean };
      mark_cash_payment_received: {
        Args: { p_booking_id: string };
        Returns: Json;
      };
      publish_listing: {
        Args: {
          p_depart_at: string;
          p_fare: number;
          p_route_id: string;
          p_vehicle_id: string;
        };
        Returns: string;
      };
      request_booking: {
        Args: {
          p_listing_id: string;
          p_payment_method: string;
          p_seats: number;
        };
        Returns: Json;
      };
      respond_to_booking: {
        Args: { p_booking_id: string; p_decision: string };
        Returns: string;
      };
      review_driver_application: {
        Args: {
          p_decision: string;
          p_driver_profile_id: string;
          p_notes?: string;
        };
        Returns: undefined;
      };
      review_driver_document: {
        Args: { p_decision: string; p_document_id: string; p_notes?: string };
        Returns: undefined;
      };
      revoke_trip_share: { Args: { p_share_id: string }; Returns: undefined };
      search_booka_rides: {
        Args: {
          p_departure_end?: string;
          p_departure_start?: string;
          p_destination_latitude?: number;
          p_destination_longitude?: number;
          p_destination_text: string;
          p_pickup_latitude?: number;
          p_pickup_longitude?: number;
          p_pickup_text: string;
          p_radius_km?: number;
          p_seats?: number;
        };
        Returns: {
          association_fare: number | null;
          availability_status: string | null;
          available_seats: number | null;
          depart_at: string | null;
          destination: string | null;
          driver_name: string | null;
          fare: number | null;
          listing_id: string | null;
          listing_status: string | null;
          make: string | null;
          model: string | null;
          pickup: string | null;
          seat_capacity: number | null;
        }[];
        SetofOptions: {
          from: "*";
          to: "listing_availability";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      start_listing_trip: { Args: { p_listing_id: string }; Returns: undefined };
      update_trip_location: {
        Args: { p_booking_id: string; p_latitude: number; p_longitude: number };
        Returns: Json;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {},
  },
} as const;
