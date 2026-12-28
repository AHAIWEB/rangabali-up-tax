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
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      audit_log: {
        Row: {
          action: string
          actor_id: string | null
          changed_at: string
          id: number
          record: Json | null
          record_id: string
          table_name: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          changed_at?: string
          id?: never
          record?: Json | null
          record_id: string
          table_name: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          changed_at?: string
          id?: never
          record?: Json | null
          record_id?: string
          table_name?: string
        }
        Relationships: []
      }
      holdings: {
        Row: {
          created_at: string
          created_by: string | null
          current_address: string | null
          guardian_name: string
          holding_no: string
          house_type: string
          id: string
          identity_no: string | null
          mobile: string | null
          mother_name: string | null
          occupation: string | null
          road_area: string | null
          taxpayer_name: string
          updated_at: string
          usage_type: string
          version: number
          village: string | null
          voter_id: string | null
          ward: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          current_address?: string | null
          guardian_name: string
          holding_no: string
          house_type: string
          id?: string
          identity_no?: string | null
          mobile?: string | null
          mother_name?: string | null
          occupation?: string | null
          road_area?: string | null
          taxpayer_name: string
          updated_at?: string
          usage_type: string
          version?: number
          village?: string | null
          voter_id?: string | null
          ward: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          current_address?: string | null
          guardian_name?: string
          holding_no?: string
          house_type?: string
          id?: string
          identity_no?: string | null
          mobile?: string | null
          mother_name?: string | null
          occupation?: string | null
          road_area?: string | null
          taxpayer_name?: string
          updated_at?: string
          usage_type?: string
          version?: number
          village?: string | null
          voter_id?: string | null
          ward?: number
        }
        Relationships: [
          {
            foreignKeyName: "holdings_voter_id_fkey"
            columns: ["voter_id"]
            isOneToOne: false
            referencedRelation: "voters"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          approval_status: Database["public"]["Enums"]["account_approval_status"]
          created_at: string
          email: string | null
          full_name: string | null
          id: string
          phone: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          approval_status?: Database["public"]["Enums"]["account_approval_status"]
          created_at?: string
          email?: string | null
          full_name?: string | null
          id: string
          phone?: string | null
          updated_at?: string
        }
        Update: {
          approval_status?: Database["public"]["Enums"]["account_approval_status"]
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
          phone?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      tax_assessments: {
        Row: {
          assessed_tax: number
          created_at: string
          created_by: string | null
          discount: number
          fiscal_year: string
          holding_id: string
          id: string
          previous_due: number
          updated_at: string
          ward: number
        }
        ComputedFields: never
        Insert: {
          assessed_tax: number
          created_at?: string
          created_by?: string | null
          discount?: number
          fiscal_year: string
          holding_id: string
          id?: string
          previous_due?: number
          updated_at?: string
          ward: number
        }
        Update: {
          assessed_tax?: number
          created_at?: string
          created_by?: string | null
          discount?: number
          fiscal_year?: string
          holding_id?: string
          id?: string
          previous_due?: number
          updated_at?: string
          ward?: number
        }
        Relationships: [
          {
            foreignKeyName: "tax_assessments_holding_id_fkey"
            columns: ["holding_id"]
            isOneToOne: false
            referencedRelation: "holdings"
            referencedColumns: ["id"]
          },
        ]
      }
      tax_payments: {
        Row: {
          amount: number
          assessment_id: string
          collected_by: string | null
          created_at: string
          id: string
          method: string
          paid_on: string
          receipt_no: string
          ward: number
        }
        ComputedFields: never
        Insert: {
          amount: number
          assessment_id: string
          collected_by?: string | null
          created_at?: string
          id?: string
          method?: string
          paid_on?: string
          receipt_no: string
          ward: number
        }
        Update: {
          amount?: number
          assessment_id?: string
          collected_by?: string | null
          created_at?: string
          id?: string
          method?: string
          paid_on?: string
          receipt_no?: string
          ward?: number
        }
        Relationships: [
          {
            foreignKeyName: "tax_payments_assessment_id_fkey"
            columns: ["assessment_id"]
            isOneToOne: false
            referencedRelation: "tax_assessment_balances"
            referencedColumns: ["assessment_id"]
          },
          {
            foreignKeyName: "tax_payments_assessment_id_fkey"
            columns: ["assessment_id"]
            isOneToOne: false
            referencedRelation: "tax_assessments"
            referencedColumns: ["id"]
          },
        ]
      }
      user_area_assignments: {
        Row: {
          created_at: string
          district: string
          id: string
          union_name: string
          upazila: string
          user_id: string
          ward: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          district?: string
          id?: string
          union_name?: string
          upazila?: string
          user_id: string
          ward?: number | null
        }
        Update: {
          created_at?: string
          district?: string
          id?: string
          union_name?: string
          upazila?: string
          user_id?: string
          ward?: number | null
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      voters: {
        Row: {
          address: string | null
          area_code: string
          birth_date: string | null
          created_at: string
          district: string
          father_name: string | null
          gender: string | null
          id: string
          mother_name: string | null
          name: string
          post_office: string | null
          postcode: string | null
          serial_no: number | null
          union_name: string
          upazila: string
          updated_at: string
          village: string | null
          voter_no: string
          ward: number
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          area_code: string
          birth_date?: string | null
          created_at?: string
          district?: string
          father_name?: string | null
          gender?: string | null
          id?: string
          mother_name?: string | null
          name: string
          post_office?: string | null
          postcode?: string | null
          serial_no?: number | null
          union_name?: string
          upazila?: string
          updated_at?: string
          village?: string | null
          voter_no: string
          ward: number
        }
        Update: {
          address?: string | null
          area_code?: string
          birth_date?: string | null
          created_at?: string
          district?: string
          father_name?: string | null
          gender?: string | null
          id?: string
          mother_name?: string | null
          name?: string
          post_office?: string | null
          postcode?: string | null
          serial_no?: number | null
          union_name?: string
          upazila?: string
          updated_at?: string
          village?: string | null
          voter_no?: string
          ward?: number
        }
        Relationships: []
      }
    }
    Views: {
      tax_assessment_balances: {
        Row: {
          assessed_tax: number | null
          assessment_id: string | null
          created_at: string | null
          discount: number | null
          due: number | null
          fiscal_year: string | null
          holding_id: string | null
          paid: number | null
          payable: number | null
          previous_due: number | null
          ward: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "tax_assessments_holding_id_fkey"
            columns: ["holding_id"]
            isOneToOne: false
            referencedRelation: "holdings"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      search_holdings: {
        Args: { _limit: number; _offset: number; _q: string; _ward: number }
        Returns: {
          guardian_name: string
          holding_no: string
          id: string
          mobile: string
          taxpayer_name: string
          total_due: number
          village: string
          ward: number
        }[]
      }
      search_voters: {
        Args: { _limit: number; _offset: number; _q: string; _ward: number }
        Returns: {
          area_code: string
          birth_date: string
          father_name: string
          gender: string
          holding_id: string
          holding_no: string
          id: string
          mother_name: string
          name: string
          serial_no: number
          village: string
          voter_no: string
          ward: number
        }[]
      }
      tax_dashboard_summary: {
        Args: Record<PropertyKey, never>
        Returns: {
          collected_today: number
          collected_total: number
          holding_count: number
          total_due: number
          voter_count: number
        }[]
      }
    }
    Enums: {
      account_approval_status:
        | "pending"
        | "approved"
        | "rejected"
        | "deactivated"
      app_role:
        | "super_admin"
        | "admin"
        | "data_entry_operator"
        | "accountant"
        | "viewer_inspector"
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
      account_approval_status: [
        "pending",
        "approved",
        "rejected",
        "deactivated",
      ],
      app_role: [
        "super_admin",
        "admin",
        "data_entry_operator",
        "accountant",
        "viewer_inspector",
      ],
    },
  },
} as const
