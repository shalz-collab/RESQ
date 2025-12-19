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
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      aid_dispatches: {
        Row: {
          aid_type: string
          delivered_at: string | null
          dispatched_at: string | null
          emergency_id: string
          id: string
          inventory_id: string | null
          ngo_id: string
          notes: string | null
          quantity: number
        }
        Insert: {
          aid_type: string
          delivered_at?: string | null
          dispatched_at?: string | null
          emergency_id: string
          id?: string
          inventory_id?: string | null
          ngo_id: string
          notes?: string | null
          quantity: number
        }
        Update: {
          aid_type?: string
          delivered_at?: string | null
          dispatched_at?: string | null
          emergency_id?: string
          id?: string
          inventory_id?: string | null
          ngo_id?: string
          notes?: string | null
          quantity?: number
        }
        Relationships: [
          {
            foreignKeyName: "aid_dispatches_emergency_id_fkey"
            columns: ["emergency_id"]
            isOneToOne: false
            referencedRelation: "emergencies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aid_dispatches_inventory_id_fkey"
            columns: ["inventory_id"]
            isOneToOne: false
            referencedRelation: "inventory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aid_dispatches_ngo_id_fkey"
            columns: ["ngo_id"]
            isOneToOne: false
            referencedRelation: "verified_users"
            referencedColumns: ["id"]
          },
        ]
      }
      emergencies: {
        Row: {
          assigned_ngo_id: string | null
          assigned_volunteer_id: string | null
          created_at: string | null
          description: string | null
          emergency_type: Database["public"]["Enums"]["emergency_type"]
          ground_urgency: string | null
          id: string
          latitude: number
          location_address: string
          longitude: number
          people_affected: number | null
          reporter_name: string | null
          reporter_phone: string | null
          risk_level: Database["public"]["Enums"]["risk_level"] | null
          status: Database["public"]["Enums"]["emergency_status"] | null
          tracking_id: string
          updated_at: string | null
          verification_notes: string | null
          verified_needs: string | null
          verified_quantity: number | null
        }
        Insert: {
          assigned_ngo_id?: string | null
          assigned_volunteer_id?: string | null
          created_at?: string | null
          description?: string | null
          emergency_type: Database["public"]["Enums"]["emergency_type"]
          ground_urgency?: string | null
          id?: string
          latitude: number
          location_address: string
          longitude: number
          people_affected?: number | null
          reporter_name?: string | null
          reporter_phone?: string | null
          risk_level?: Database["public"]["Enums"]["risk_level"] | null
          status?: Database["public"]["Enums"]["emergency_status"] | null
          tracking_id: string
          updated_at?: string | null
          verification_notes?: string | null
          verified_needs?: string | null
          verified_quantity?: number | null
        }
        Update: {
          assigned_ngo_id?: string | null
          assigned_volunteer_id?: string | null
          created_at?: string | null
          description?: string | null
          emergency_type?: Database["public"]["Enums"]["emergency_type"]
          ground_urgency?: string | null
          id?: string
          latitude?: number
          location_address?: string
          longitude?: number
          people_affected?: number | null
          reporter_name?: string | null
          reporter_phone?: string | null
          risk_level?: Database["public"]["Enums"]["risk_level"] | null
          status?: Database["public"]["Enums"]["emergency_status"] | null
          tracking_id?: string
          updated_at?: string | null
          verification_notes?: string | null
          verified_needs?: string | null
          verified_quantity?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "emergencies_assigned_ngo_id_fkey"
            columns: ["assigned_ngo_id"]
            isOneToOne: false
            referencedRelation: "verified_users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "emergencies_assigned_volunteer_id_fkey"
            columns: ["assigned_volunteer_id"]
            isOneToOne: false
            referencedRelation: "verified_users"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory: {
        Row: {
          category: Database["public"]["Enums"]["emergency_type"]
          created_at: string | null
          id: string
          item_name: string
          latitude: number | null
          location_address: string | null
          longitude: number | null
          ngo_id: string
          quantity: number
          unit: string | null
          updated_at: string | null
        }
        Insert: {
          category: Database["public"]["Enums"]["emergency_type"]
          created_at?: string | null
          id?: string
          item_name: string
          latitude?: number | null
          location_address?: string | null
          longitude?: number | null
          ngo_id: string
          quantity?: number
          unit?: string | null
          updated_at?: string | null
        }
        Update: {
          category?: Database["public"]["Enums"]["emergency_type"]
          created_at?: string | null
          id?: string
          item_name?: string
          latitude?: number | null
          location_address?: string | null
          longitude?: number | null
          ngo_id?: string
          quantity?: number
          unit?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inventory_ngo_id_fkey"
            columns: ["ngo_id"]
            isOneToOne: false
            referencedRelation: "verified_users"
            referencedColumns: ["id"]
          },
        ]
      }
      otp_codes: {
        Row: {
          code: string
          created_at: string | null
          expires_at: string
          id: string
          phone: string
          used: boolean | null
        }
        Insert: {
          code: string
          created_at?: string | null
          expires_at: string
          id?: string
          phone: string
          used?: boolean | null
        }
        Update: {
          code?: string
          created_at?: string | null
          expires_at?: string
          id?: string
          phone?: string
          used?: boolean | null
        }
        Relationships: []
      }
      status_history: {
        Row: {
          created_at: string | null
          emergency_id: string
          id: string
          notes: string | null
          status: Database["public"]["Enums"]["emergency_status"]
        }
        Insert: {
          created_at?: string | null
          emergency_id: string
          id?: string
          notes?: string | null
          status: Database["public"]["Enums"]["emergency_status"]
        }
        Update: {
          created_at?: string | null
          emergency_id?: string
          id?: string
          notes?: string | null
          status?: Database["public"]["Enums"]["emergency_status"]
        }
        Relationships: [
          {
            foreignKeyName: "status_history_emergency_id_fkey"
            columns: ["emergency_id"]
            isOneToOne: false
            referencedRelation: "emergencies"
            referencedColumns: ["id"]
          },
        ]
      }
      verified_users: {
        Row: {
          created_at: string | null
          current_lat: number | null
          current_lng: number | null
          id: string
          is_available: boolean | null
          last_active_at: string | null
          name: string
          organization_name: string | null
          phone: string
          role: Database["public"]["Enums"]["user_role"]
        }
        Insert: {
          created_at?: string | null
          current_lat?: number | null
          current_lng?: number | null
          id?: string
          is_available?: boolean | null
          last_active_at?: string | null
          name: string
          organization_name?: string | null
          phone: string
          role: Database["public"]["Enums"]["user_role"]
        }
        Update: {
          created_at?: string | null
          current_lat?: number | null
          current_lng?: number | null
          id?: string
          is_available?: boolean | null
          last_active_at?: string | null
          name?: string
          organization_name?: string | null
          phone?: string
          role?: Database["public"]["Enums"]["user_role"]
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      emergency_status:
        | "submitted"
        | "volunteer_assigned"
        | "verified"
        | "aid_dispatched"
        | "completed"
      emergency_type:
        | "food"
        | "water"
        | "medical"
        | "shelter"
        | "rescue"
        | "other"
      risk_level: "low" | "medium" | "high" | "critical"
      user_role: "volunteer" | "ngo"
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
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
      emergency_status: [
        "submitted",
        "volunteer_assigned",
        "verified",
        "aid_dispatched",
        "completed",
      ],
      emergency_type: [
        "food",
        "water",
        "medical",
        "shelter",
        "rescue",
        "other",
      ],
      risk_level: ["low", "medium", "high", "critical"],
      user_role: ["volunteer", "ngo"],
    },
  },
} as const
