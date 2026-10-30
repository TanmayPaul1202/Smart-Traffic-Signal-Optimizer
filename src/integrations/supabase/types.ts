export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      camera_detections: {
        Row: {
          created_at: string
          density: "low" | "moderate" | "high"
          detections: Json
          id: string
          image_path: string
          lane_counts: Json
          lanes: number
          model: string
          source: "image" | "video" | "webcam"
          total: number
          user_id: string
        }
        Insert: {
          created_at?: string
          density?: "low" | "moderate" | "high"
          detections: Json
          id?: string
          image_path: string
          lane_counts: Json
          lanes: number
          model?: string
          source?: "image" | "video" | "webcam"
          total: number
          user_id: string
        }
        Update: {
          created_at?: string
          density?: "low" | "moderate" | "high"
          detections?: Json
          id?: string
          image_path?: string
          lane_counts?: Json
          lanes?: number
          model?: string
          source?: "image" | "video" | "webcam"
          total?: number
          user_id?: string
        }
        Relationships: []
      }
      emergency_requests: {
        Row: {
          completed_at: string | null
          created_at: string
          direction: string
          id: string
          intersection_id: string
          notes: string
          priority: string
          processed_at: string | null
          requested_by: string
          status: string
          vehicle_type: string
        }
        Insert: {
          completed_at?: string | null
          created_at?: string
          direction: string
          id?: string
          intersection_id: string
          notes?: string
          priority?: string
          processed_at?: string | null
          requested_by: string
          status?: string
          vehicle_type: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          direction?: string
          id?: string
          intersection_id?: string
          notes?: string
          priority?: string
          processed_at?: string | null
          requested_by?: string
          status?: string
          vehicle_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "emergency_requests_intersection_id_fkey"
            columns: ["intersection_id"]
            isOneToOne: false
            referencedRelation: "intersections"
            referencedColumns: ["id"]
          },
        ]
      }
      intersections: {
        Row: {
          all_red: number
          amber: number
          code: string
          created_at: string
          fixed_green: number
          id: string
          latitude: number | null
          longitude: number | null
          max_green: number
          min_green: number
          mode: string
          name: string
          ped_crossing: number
          status: string
          updated_at: string
          zone: string
        }
        Insert: {
          all_red?: number
          amber?: number
          code: string
          created_at?: string
          fixed_green?: number
          id?: string
          latitude?: number | null
          longitude?: number | null
          max_green?: number
          min_green?: number
          mode?: string
          name: string
          ped_crossing?: number
          status?: string
          updated_at?: string
          zone: string
        }
        Update: {
          all_red?: number
          amber?: number
          code?: string
          created_at?: string
          fixed_green?: number
          id?: string
          latitude?: number | null
          longitude?: number | null
          max_green?: number
          min_green?: number
          mode?: string
          name?: string
          ped_crossing?: number
          status?: string
          updated_at?: string
          zone?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          full_name: string
          id: string
        }
        Insert: {
          created_at?: string
          full_name?: string
          id: string
        }
        Update: {
          created_at?: string
          full_name?: string
          id?: string
        }
        Relationships: []
      }
      signal_events: {
        Row: {
          created_at: string
          created_by: string | null
          detail: string
          direction: string | null
          event_type: string
          id: string
          intersection_id: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          detail?: string
          direction?: string | null
          event_type: string
          id?: string
          intersection_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          detail?: string
          direction?: string | null
          event_type?: string
          id?: string
          intersection_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "signal_events_intersection_id_fkey"
            columns: ["intersection_id"]
            isOneToOne: false
            referencedRelation: "intersections"
            referencedColumns: ["id"]
          },
        ]
      }
      traffic_snapshots: {
        Row: {
          avg_wait_s: number
          created_by: string | null
          efficiency: number
          est_co2_kg: number
          est_fuel_l: number
          id: string
          intersection_id: string
          mode: string
          queue_east: number
          queue_north: number
          queue_south: number
          queue_west: number
          recorded_at: string
          source: string
          throughput: number
          vehicles_total: number
        }
        Insert: {
          avg_wait_s?: number
          created_by?: string | null
          efficiency?: number
          est_co2_kg?: number
          est_fuel_l?: number
          id?: string
          intersection_id: string
          mode: string
          queue_east?: number
          queue_north?: number
          queue_south?: number
          queue_west?: number
          recorded_at?: string
          source?: string
          throughput?: number
          vehicles_total?: number
        }
        Update: {
          avg_wait_s?: number
          created_by?: string | null
          efficiency?: number
          est_co2_kg?: number
          est_fuel_l?: number
          id?: string
          intersection_id?: string
          mode?: string
          queue_east?: number
          queue_north?: number
          queue_south?: number
          queue_west?: number
          recorded_at?: string
          source?: string
          throughput?: number
          vehicles_total?: number
        }
        Relationships: [
          {
            foreignKeyName: "traffic_snapshots_intersection_id_fkey"
            columns: ["intersection_id"]
            isOneToOne: false
            referencedRelation: "intersections"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "admin" | "traffic_police" | "ambulance" | "engineer" | "viewer"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "traffic_police", "ambulance", "engineer", "viewer"],
    },
  },
} as const
