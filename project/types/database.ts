export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string
          username: string | null
          name: string | null
          age: number | null
          bio: string | null
          location_name: string
          latitude: number | null
          longitude: number | null
          occupation: string
          verified: boolean
          interests: string[]
          instagram_handle: string | null
          relationship_status: string | null
          gender: string | null
          pronouns: string | null
          height_cm: number | null
          body_type: string | null
          has_kids: string | null
          smoking: string | null
          drinking: string | null
          religion: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id: string
          username?: string | null
          name?: string | null
          age?: number | null
          bio?: string | null
          location_name?: string
          latitude?: number | null
          longitude?: number | null
          occupation?: string
          verified?: boolean
          interests?: string[]
          instagram_handle?: string | null
          relationship_status?: string | null
          gender?: string | null
          pronouns?: string | null
          height_cm?: number | null
          body_type?: string | null
          has_kids?: string | null
          smoking?: string | null
          drinking?: string | null
          religion?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          username?: string | null
          name?: string | null
          age?: number | null
          bio?: string | null
          location_name?: string
          latitude?: number | null
          longitude?: number | null
          occupation?: string
          verified?: boolean
          interests?: string[]
          instagram_handle?: string | null
          relationship_status?: string | null
          gender?: string | null
          pronouns?: string | null
          height_cm?: number | null
          body_type?: string | null
          has_kids?: string | null
          smoking?: string | null
          drinking?: string | null
          religion?: string | null
          created_at?: string
          updated_at?: string
        }
      }
      dating_preferences: {
        Row: {
          id: string
          profile_id: string
          looking_for_gender: string[]
          age_min: number
          age_max: number
          max_distance_km: number
          relationship_status_pref: string[]
          height_min_cm: number | null
          height_max_cm: number | null
          body_type_pref: string[]
          has_kids_pref: string[]
          smoking_pref: string[]
          drinking_pref: string[]
          religion_pref: string[]
          dealbreakers: string[]
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          profile_id: string
          looking_for_gender?: string[]
          age_min?: number
          age_max?: number
          max_distance_km?: number
          relationship_status_pref?: string[]
          height_min_cm?: number | null
          height_max_cm?: number | null
          body_type_pref?: string[]
          has_kids_pref?: string[]
          smoking_pref?: string[]
          drinking_pref?: string[]
          religion_pref?: string[]
          dealbreakers?: string[]
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          profile_id?: string
          looking_for_gender?: string[]
          age_min?: number
          age_max?: number
          max_distance_km?: number
          relationship_status_pref?: string[]
          height_min_cm?: number | null
          height_max_cm?: number | null
          body_type_pref?: string[]
          has_kids_pref?: string[]
          smoking_pref?: string[]
          drinking_pref?: string[]
          religion_pref?: string[]
          dealbreakers?: string[]
          created_at?: string
          updated_at?: string
        }
      }
      profile_photos: {
        Row: {
          id: number
          profile_id: string
          file_path: string
          photo_url: string
          photo_order: number
          is_primary: boolean
          created_at: string
        }
        Insert: {
          id?: number
          profile_id: string
          file_path?: string
          photo_url: string
          photo_order?: number
          is_primary?: boolean
          created_at?: string
        }
        Update: {
          id?: number
          profile_id?: string
          file_path?: string
          photo_url?: string
          photo_order?: number
          is_primary?: boolean
          created_at?: string
        }
      }
      privacy_settings: {
        Row: {
          id: number
          profile_id: string
          show_online: boolean | null
          show_distance: boolean | null
          share_profile: boolean | null
          created_at: string
        }
        Insert: {
          id?: number
          profile_id: string
          show_online?: boolean | null
          show_distance?: boolean | null
          share_profile?: boolean | null
          created_at?: string
        }
        Update: {
          id?: number
          profile_id?: string
          show_online?: boolean | null
          show_distance?: boolean | null
          share_profile?: boolean | null
          created_at?: string
        }
      }
      private_zones: {
        Row: {
          id: number
          profile_id: string
          title: string | null
          latitude: number | null
          longitude: number | null
          radius_m: number | null
          created_at: string
        }
        Insert: {
          id?: number
          profile_id: string
          title?: string | null
          latitude?: number | null
          longitude?: number | null
          radius_m?: number | null
          created_at?: string
        }
        Update: {
          id?: number
          profile_id?: string
          title?: string | null
          latitude?: number | null
          longitude?: number | null
          radius_m?: number | null
          created_at?: string
        }
      }
      user_interactions: {
        Row: {
          id: string
          from_profile_id: string
          to_profile_id: string
          interaction_type: string
          created_at: string
        }
        Insert: {
          id?: string
          from_profile_id: string
          to_profile_id: string
          interaction_type: string
          created_at?: string
        }
        Update: {
          id?: string
          from_profile_id?: string
          to_profile_id?: string
          interaction_type?: string
          created_at?: string
        }
      }
      matches: {
        Row: {
          id: string
          profile1_id: string
          profile2_id: string
          matched_at: string
          is_active: boolean
        }
        Insert: {
          id?: string
          profile1_id: string
          profile2_id: string
          matched_at?: string
          is_active?: boolean
        }
        Update: {
          id?: string
          profile1_id?: string
          profile2_id?: string
          matched_at?: string
          is_active?: boolean
        }
      }
      conversations: {
        Row: {
          id: string
          match_id: string
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          match_id: string
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          match_id?: string
          created_at?: string
          updated_at?: string
        }
      }
      messages: {
        Row: {
          id: string
          conversation_id: string
          sender_id: string
          content: string
          message_type: string
          read_at: string | null
          created_at: string
        }
        Insert: {
          id?: string
          conversation_id: string
          sender_id: string
          content: string
          message_type?: string
          read_at?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          conversation_id?: string
          sender_id?: string
          content?: string
          message_type?: string
          read_at?: string | null
          created_at?: string
        }
      }
      notification_settings: {
        Row: {
          id: string
          profile_id: string
          new_matches: boolean
          new_messages: boolean
          proximity_alerts: boolean
          push_enabled: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          profile_id: string
          new_matches?: boolean
          new_messages?: boolean
          proximity_alerts?: boolean
          push_enabled?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          profile_id?: string
          new_matches?: boolean
          new_messages?: boolean
          proximity_alerts?: boolean
          push_enabled?: boolean
          created_at?: string
          updated_at?: string
        }
      }
      proximity_encounters: {
        Row: {
          id: string
          profile1_id: string
          profile2_id: string
          latitude: number
          longitude: number
          distance: number
          duration: number
          venue_name: string | null
          venue_category: string | null
          encounter_method: string | null
          signal_strength: number | null
          created_at: string
        }
        Insert: {
          id?: string
          profile1_id: string
          profile2_id: string
          latitude: number
          longitude: number
          distance: number
          duration?: number
          venue_name?: string | null
          venue_category?: string | null
          encounter_method?: string | null
          signal_strength?: number | null
          created_at?: string
        }
        Update: {
          id?: string
          profile1_id?: string
          profile2_id?: string
          latitude?: number
          longitude?: number
          distance?: number
          duration?: number
          venue_name?: string | null
          venue_category?: string | null
          encounter_method?: string | null
          signal_strength?: number | null
          created_at?: string
        }
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      reorder_profile_photos: {
        Args: {
          p_profile_id: string
          p_photo_ids: number[]
        }
        Returns: undefined
      }
      delete_profile_photo: {
        Args: {
          p_photo_id: number
        }
        Returns: undefined
      }
      calculate_proximity_score: {
        Args: {
          target_profile_id: string
          other_profile_id?: string
        }
        Returns: {
          other_profile_id: string
          total_encounters: number
          total_duration: number
          average_distance: number
          last_encounter: string
          frequency_score: number
          proximity_score: number
          recency_score: number
          overall_score: number
        }[]
      }
      calculate_enhanced_proximity_score: {
        Args: {
          p_target_profile_id: string
          p_other_profile_id?: string
        }
        Returns: {
          other_profile_id: string
          total_encounters: number
          total_duration: number
          average_distance: number
          last_encounter: string
          frequency_score: number
          proximity_score: number
          recency_score: number
          preference_score: number
          interest_score: number
          overall_score: number
          is_compatible: boolean
        }[]
      }
      check_dating_compatibility: {
        Args: {
          user1_id: string
          user2_id: string
        }
        Returns: boolean
      }
      is_username_available: {
        Args: {
          p_username: string
        }
        Returns: boolean
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}
