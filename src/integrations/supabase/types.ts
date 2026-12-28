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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      asset_photos: {
        Row: {
          building_id: string | null
          created_at: string
          created_by: string
          file_path: string
          file_size: number
          id: string
          machine_id: string | null
          mime_type: string
          note: string
        }
        ComputedFields: never
        Insert: {
          building_id?: string | null
          created_at?: string
          created_by?: string
          file_path: string
          file_size: number
          id?: string
          machine_id?: string | null
          mime_type: string
          note?: string
        }
        Update: {
          building_id?: string | null
          created_at?: string
          created_by?: string
          file_path?: string
          file_size?: number
          id?: string
          machine_id?: string | null
          mime_type?: string
          note?: string
        }
        Relationships: [
          {
            foreignKeyName: "asset_photos_building_id_fkey"
            columns: ["building_id"]
            isOneToOne: false
            referencedRelation: "buildings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "asset_photos_machine_id_fkey"
            columns: ["machine_id"]
            isOneToOne: false
            referencedRelation: "machines"
            referencedColumns: ["id"]
          },
        ]
      }
      bank_rules: {
        Row: {
          category: string
          created_at: string
          id: string
          kind: string
          pattern: string
          subcategory_id: string | null
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at?: string
          id?: string
          kind: string
          pattern: string
          subcategory_id?: string | null
        }
        Update: {
          category?: string
          created_at?: string
          id?: string
          kind?: string
          pattern?: string
          subcategory_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "bank_rules_subcategory_id_fkey"
            columns: ["subcategory_id"]
            isOneToOne: false
            referencedRelation: "finance_subcategories"
            referencedColumns: ["id"]
          },
        ]
      }
      bank_transactions: {
        Row: {
          amount: number
          balance: number | null
          booked_date: string
          category: string | null
          created_at: string
          dedupe_key: string
          id: string
          kind: string | null
          statement_import_id: string | null
          statement_imported_at: string | null
          statement_order: number | null
          subcategory_id: string | null
          text: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          balance?: number | null
          booked_date: string
          category?: string | null
          created_at?: string
          dedupe_key: string
          id?: string
          kind?: string | null
          statement_import_id?: string | null
          statement_imported_at?: string | null
          statement_order?: number | null
          subcategory_id?: string | null
          text: string
        }
        Update: {
          amount?: number
          balance?: number | null
          booked_date?: string
          category?: string | null
          created_at?: string
          dedupe_key?: string
          id?: string
          kind?: string | null
          statement_import_id?: string | null
          statement_imported_at?: string | null
          statement_order?: number | null
          subcategory_id?: string | null
          text?: string
        }
        Relationships: [
          {
            foreignKeyName: "bank_transactions_subcategory_id_fkey"
            columns: ["subcategory_id"]
            isOneToOne: false
            referencedRelation: "finance_subcategories"
            referencedColumns: ["id"]
          },
        ]
      }
      budget_lines: {
        Row: {
          annual_amount: number
          category: string
          created_at: string
          id: string
          kind: string
          label: string
          monthly_override: Json | null
          scenario_id: string
          sort_order: number
          source_note: string | null
          subcategory_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          annual_amount?: number
          category: string
          created_at?: string
          id?: string
          kind: string
          label: string
          monthly_override?: Json | null
          scenario_id: string
          sort_order?: number
          source_note?: string | null
          subcategory_id?: string | null
          updated_at?: string
        }
        Update: {
          annual_amount?: number
          category?: string
          created_at?: string
          id?: string
          kind?: string
          label?: string
          monthly_override?: Json | null
          scenario_id?: string
          sort_order?: number
          source_note?: string | null
          subcategory_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "budget_lines_scenario_id_fkey"
            columns: ["scenario_id"]
            isOneToOne: false
            referencedRelation: "budget_scenarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "budget_lines_subcategory_id_fkey"
            columns: ["subcategory_id"]
            isOneToOne: false
            referencedRelation: "finance_subcategories"
            referencedColumns: ["id"]
          },
        ]
      }
      budget_loans: {
        Row: {
          created_at: string
          id: string
          interest_rate: number
          loan_type: string
          monthly_payment: number | null
          name: string
          notes: string | null
          payment_frequency: string
          principal: number
          scenario_id: string
          sort_order: number
          start_date: string | null
          subcategory_id: string | null
          term_months: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          interest_rate?: number
          loan_type?: string
          monthly_payment?: number | null
          name: string
          notes?: string | null
          payment_frequency?: string
          principal?: number
          scenario_id: string
          sort_order?: number
          start_date?: string | null
          subcategory_id?: string | null
          term_months?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          interest_rate?: number
          loan_type?: string
          monthly_payment?: number | null
          name?: string
          notes?: string | null
          payment_frequency?: string
          principal?: number
          scenario_id?: string
          sort_order?: number
          start_date?: string | null
          subcategory_id?: string | null
          term_months?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "budget_loans_scenario_id_fkey"
            columns: ["scenario_id"]
            isOneToOne: false
            referencedRelation: "budget_scenarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "budget_loans_subcategory_id_fkey"
            columns: ["subcategory_id"]
            isOneToOne: false
            referencedRelation: "finance_subcategories"
            referencedColumns: ["id"]
          },
        ]
      }
      budget_scenarios: {
        Row: {
          created_at: string
          id: string
          is_primary: boolean
          name: string
          notes: string | null
          updated_at: string
          year: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_primary?: boolean
          name: string
          notes?: string | null
          updated_at?: string
          year: number
        }
        Update: {
          created_at?: string
          id?: string
          is_primary?: boolean
          name?: string
          notes?: string | null
          updated_at?: string
          year?: number
        }
        Relationships: []
      }
      budgets: {
        Row: {
          budgeted_amount: number
          category: string
          created_at: string
          id: string
          notes: string | null
          year: number
        }
        ComputedFields: never
        Insert: {
          budgeted_amount?: number
          category: string
          created_at?: string
          id?: string
          notes?: string | null
          year: number
        }
        Update: {
          budgeted_amount?: number
          category?: string
          created_at?: string
          id?: string
          notes?: string | null
          year?: number
        }
        Relationships: []
      }
      building_leases: {
        Row: {
          building_id: string | null
          contract_end: string | null
          contract_start: string | null
          created_at: string
          created_by: string | null
          deposit: number | null
          id: string
          monthly_rent: number
          notes: string | null
          status: string | null
          tenant_id: string | null
          unit_id: string | null
        }
        ComputedFields: never
        Insert: {
          building_id?: string | null
          contract_end?: string | null
          contract_start?: string | null
          created_at?: string
          created_by?: string | null
          deposit?: number | null
          id?: string
          monthly_rent?: number
          notes?: string | null
          status?: string | null
          tenant_id?: string | null
          unit_id?: string | null
        }
        Update: {
          building_id?: string | null
          contract_end?: string | null
          contract_start?: string | null
          created_at?: string
          created_by?: string | null
          deposit?: number | null
          id?: string
          monthly_rent?: number
          notes?: string | null
          status?: string | null
          tenant_id?: string | null
          unit_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "building_leases_building_id_fkey"
            columns: ["building_id"]
            isOneToOne: false
            referencedRelation: "buildings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "building_leases_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "building_leases_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "building_units"
            referencedColumns: ["id"]
          },
        ]
      }
      building_units: {
        Row: {
          area_m2: number | null
          building_id: string | null
          created_at: string
          description: string | null
          estimated_monthly_rent: number | null
          has_electricity: boolean | null
          has_heating: boolean | null
          has_internet: boolean | null
          has_sewage: boolean | null
          has_water: boolean | null
          heating_type: string | null
          id: string
          lease_status: string | null
          lease_status_note: string | null
          map_color: string | null
          map_geometry: Json | null
          map_kind: string | null
          name: string
          notes: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          area_m2?: number | null
          building_id?: string | null
          created_at?: string
          description?: string | null
          estimated_monthly_rent?: number | null
          has_electricity?: boolean | null
          has_heating?: boolean | null
          has_internet?: boolean | null
          has_sewage?: boolean | null
          has_water?: boolean | null
          heating_type?: string | null
          id?: string
          lease_status?: string | null
          lease_status_note?: string | null
          map_color?: string | null
          map_geometry?: Json | null
          map_kind?: string | null
          name: string
          notes?: string | null
          updated_at?: string
        }
        Update: {
          area_m2?: number | null
          building_id?: string | null
          created_at?: string
          description?: string | null
          estimated_monthly_rent?: number | null
          has_electricity?: boolean | null
          has_heating?: boolean | null
          has_internet?: boolean | null
          has_sewage?: boolean | null
          has_water?: boolean | null
          heating_type?: string | null
          id?: string
          lease_status?: string | null
          lease_status_note?: string | null
          map_color?: string | null
          map_geometry?: Json | null
          map_kind?: string | null
          name?: string
          notes?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "building_units_building_id_fkey"
            columns: ["building_id"]
            isOneToOne: false
            referencedRelation: "buildings"
            referencedColumns: ["id"]
          },
        ]
      }
      buildings: {
        Row: {
          area_m2_gross: number | null
          area_m2_net: number | null
          bbr_number: string | null
          bbr_usage: string | null
          build_year: number | null
          building_nr: string | null
          condition: string | null
          created_at: string
          description: string | null
          estimated_monthly_rent: number | null
          floors: number | null
          has_electricity: boolean | null
          has_heating: boolean | null
          has_internet: boolean | null
          has_sewage: boolean | null
          has_water: boolean | null
          heating_type: string | null
          height_m: number | null
          id: string
          internal_notes: string | null
          last_inspection: string | null
          lease_status: string | null
          lease_status_note: string | null
          map_angle: number | null
          map_color: string | null
          map_h: number | null
          map_section: string | null
          map_shape: string | null
          map_w: number | null
          map_x: number | null
          map_y: number | null
          name: string
          parcel_id: string | null
          preferred_supplier_id: string | null
          rebuild_year: number | null
          roof_color: string | null
          roof_material: string | null
          roof_type: string | null
          type: string
          wall_color: string | null
          wall_material: string | null
        }
        ComputedFields: never
        Insert: {
          area_m2_gross?: number | null
          area_m2_net?: number | null
          bbr_number?: string | null
          bbr_usage?: string | null
          build_year?: number | null
          building_nr?: string | null
          condition?: string | null
          created_at?: string
          description?: string | null
          estimated_monthly_rent?: number | null
          floors?: number | null
          has_electricity?: boolean | null
          has_heating?: boolean | null
          has_internet?: boolean | null
          has_sewage?: boolean | null
          has_water?: boolean | null
          heating_type?: string | null
          height_m?: number | null
          id?: string
          internal_notes?: string | null
          last_inspection?: string | null
          lease_status?: string | null
          lease_status_note?: string | null
          map_angle?: number | null
          map_color?: string | null
          map_h?: number | null
          map_section?: string | null
          map_shape?: string | null
          map_w?: number | null
          map_x?: number | null
          map_y?: number | null
          name: string
          parcel_id?: string | null
          preferred_supplier_id?: string | null
          rebuild_year?: number | null
          roof_color?: string | null
          roof_material?: string | null
          roof_type?: string | null
          type: string
          wall_color?: string | null
          wall_material?: string | null
        }
        Update: {
          area_m2_gross?: number | null
          area_m2_net?: number | null
          bbr_number?: string | null
          bbr_usage?: string | null
          build_year?: number | null
          building_nr?: string | null
          condition?: string | null
          created_at?: string
          description?: string | null
          estimated_monthly_rent?: number | null
          floors?: number | null
          has_electricity?: boolean | null
          has_heating?: boolean | null
          has_internet?: boolean | null
          has_sewage?: boolean | null
          has_water?: boolean | null
          heating_type?: string | null
          height_m?: number | null
          id?: string
          internal_notes?: string | null
          last_inspection?: string | null
          lease_status?: string | null
          lease_status_note?: string | null
          map_angle?: number | null
          map_color?: string | null
          map_h?: number | null
          map_section?: string | null
          map_shape?: string | null
          map_w?: number | null
          map_x?: number | null
          map_y?: number | null
          name?: string
          parcel_id?: string | null
          preferred_supplier_id?: string | null
          rebuild_year?: number | null
          roof_color?: string | null
          roof_material?: string | null
          roof_type?: string | null
          type?: string
          wall_color?: string | null
          wall_material?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "buildings_preferred_supplier_id_fkey"
            columns: ["preferred_supplier_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["id"]
          },
        ]
      }
      contacts: {
        Row: {
          address: string | null
          created_at: string
          cvr: string | null
          email: string | null
          id: string
          name: string
          notes: string | null
          phone: string | null
          type: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          created_at?: string
          cvr?: string | null
          email?: string | null
          id?: string
          name: string
          notes?: string | null
          phone?: string | null
          type: string
        }
        Update: {
          address?: string | null
          created_at?: string
          cvr?: string | null
          email?: string | null
          id?: string
          name?: string
          notes?: string | null
          phone?: string | null
          type?: string
        }
        Relationships: []
      }
      contracts: {
        Row: {
          annual_amount: number
          area_ha: number | null
          billing_form: string
          building_id: string | null
          building_ids: string[]
          contact_id: string | null
          contract_end: string | null
          contract_start: string | null
          created_at: string
          created_by: string | null
          deposit: number
          document_id: string | null
          id: string
          kind: string
          name: string
          next_invoice_date: string | null
          notes: string | null
          notice_months: number | null
          parcel_id: string | null
          payment_frequency: string
          price_per_ha: number | null
          status: string
          unit_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          annual_amount?: number
          area_ha?: number | null
          billing_form?: string
          building_id?: string | null
          building_ids?: string[]
          contact_id?: string | null
          contract_end?: string | null
          contract_start?: string | null
          created_at?: string
          created_by?: string | null
          deposit?: number
          document_id?: string | null
          id?: string
          kind?: string
          name: string
          next_invoice_date?: string | null
          notes?: string | null
          notice_months?: number | null
          parcel_id?: string | null
          payment_frequency?: string
          price_per_ha?: number | null
          status?: string
          unit_id?: string | null
          updated_at?: string
        }
        Update: {
          annual_amount?: number
          area_ha?: number | null
          billing_form?: string
          building_id?: string | null
          building_ids?: string[]
          contact_id?: string | null
          contract_end?: string | null
          contract_start?: string | null
          created_at?: string
          created_by?: string | null
          deposit?: number
          document_id?: string | null
          id?: string
          kind?: string
          name?: string
          next_invoice_date?: string | null
          notes?: string | null
          notice_months?: number | null
          parcel_id?: string | null
          payment_frequency?: string
          price_per_ha?: number | null
          status?: string
          unit_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "contracts_building_id_fkey"
            columns: ["building_id"]
            isOneToOne: false
            referencedRelation: "buildings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contracts_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contracts_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contracts_parcel_id_fkey"
            columns: ["parcel_id"]
            isOneToOne: false
            referencedRelation: "parcels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contracts_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "building_units"
            referencedColumns: ["id"]
          },
        ]
      }
      document_links: {
        Row: {
          created_at: string
          document_id: string
          entity_id: string
          entity_type: string
          id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          document_id: string
          entity_id: string
          entity_type: string
          id?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          document_id?: string
          entity_id?: string
          entity_type?: string
          id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "document_links_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
        ]
      }
      documents: {
        Row: {
          category: string | null
          created_at: string
          file_url: string | null
          id: string
          name: string
          notes: string | null
          related_contact_id: string | null
          updated_at: string
          upload_date: string | null
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          created_at?: string
          file_url?: string | null
          id?: string
          name: string
          notes?: string | null
          related_contact_id?: string | null
          updated_at?: string
          upload_date?: string | null
        }
        Update: {
          category?: string | null
          created_at?: string
          file_url?: string | null
          id?: string
          name?: string
          notes?: string | null
          related_contact_id?: string | null
          updated_at?: string
          upload_date?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "documents_related_contact_id_fkey"
            columns: ["related_contact_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["id"]
          },
        ]
      }
      expenses: {
        Row: {
          amount: number
          attachment_url: string | null
          category: string | null
          created_at: string
          description: string | null
          dinero_voucher_id: string | null
          expense_date: string | null
          id: string
          supplier_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount?: number
          attachment_url?: string | null
          category?: string | null
          created_at?: string
          description?: string | null
          dinero_voucher_id?: string | null
          expense_date?: string | null
          id?: string
          supplier_id?: string | null
        }
        Update: {
          amount?: number
          attachment_url?: string | null
          category?: string | null
          created_at?: string
          description?: string | null
          dinero_voucher_id?: string | null
          expense_date?: string | null
          id?: string
          supplier_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "expenses_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["id"]
          },
        ]
      }
      farm_guides: {
        Row: {
          building_id: string | null
          category: string
          created_at: string
          created_by: string
          file_path: string | null
          file_size: number | null
          id: string
          machine_id: string | null
          media_type: string | null
          mime_type: string | null
          notes: string
          tags: string[]
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          building_id?: string | null
          category?: string
          created_at?: string
          created_by?: string
          file_path?: string | null
          file_size?: number | null
          id?: string
          machine_id?: string | null
          media_type?: string | null
          mime_type?: string | null
          notes?: string
          tags?: string[]
          title: string
          updated_at?: string
        }
        Update: {
          building_id?: string | null
          category?: string
          created_at?: string
          created_by?: string
          file_path?: string | null
          file_size?: number | null
          id?: string
          machine_id?: string | null
          media_type?: string | null
          mime_type?: string | null
          notes?: string
          tags?: string[]
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "farm_guides_building_id_fkey"
            columns: ["building_id"]
            isOneToOne: false
            referencedRelation: "buildings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "farm_guides_machine_id_fkey"
            columns: ["machine_id"]
            isOneToOne: false
            referencedRelation: "machines"
            referencedColumns: ["id"]
          },
        ]
      }
      field_parcels: {
        Row: {
          created_at: string
          field_id: string
          parcel_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          field_id: string
          parcel_id: string
        }
        Update: {
          created_at?: string
          field_id?: string
          parcel_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "field_parcels_field_id_fkey"
            columns: ["field_id"]
            isOneToOne: false
            referencedRelation: "fields"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "field_parcels_parcel_id_fkey"
            columns: ["parcel_id"]
            isOneToOne: false
            referencedRelation: "parcels"
            referencedColumns: ["id"]
          },
        ]
      }
      fields: {
        Row: {
          created_at: string
          eligible_area_ha: number | null
          geometry: Json | null
          has_irrigation: boolean
          id: string
          is_drained: boolean
          lease_area_ha: number | null
          lease_price_per_ha: number | null
          name: string
          non_eligible_area_ha: number | null
          notes: string | null
          soil_type: string | null
          updated_at: string
          use_type: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          eligible_area_ha?: number | null
          geometry?: Json | null
          has_irrigation?: boolean
          id?: string
          is_drained?: boolean
          lease_area_ha?: number | null
          lease_price_per_ha?: number | null
          name: string
          non_eligible_area_ha?: number | null
          notes?: string | null
          soil_type?: string | null
          updated_at?: string
          use_type?: string | null
        }
        Update: {
          created_at?: string
          eligible_area_ha?: number | null
          geometry?: Json | null
          has_irrigation?: boolean
          id?: string
          is_drained?: boolean
          lease_area_ha?: number | null
          lease_price_per_ha?: number | null
          name?: string
          non_eligible_area_ha?: number | null
          notes?: string | null
          soil_type?: string | null
          updated_at?: string
          use_type?: string | null
        }
        Relationships: []
      }
      finance_subcategories: {
        Row: {
          archived: boolean
          category_key: string
          created_at: string
          id: string
          name: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          archived?: boolean
          category_key: string
          created_at?: string
          id?: string
          name: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          archived?: boolean
          category_key?: string
          created_at?: string
          id?: string
          name?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      firewood_stacks: {
        Row: {
          building_id: string | null
          created_at: string
          created_by: string
          file_path: string | null
          file_size: number | null
          id: string
          location_note: string
          mime_type: string | null
          name: string
          note: string
          split_year: number | null
          status: string
          updated_at: string
          volume_rm: number | null
          wood_type: string
        }
        ComputedFields: never
        Insert: {
          building_id?: string | null
          created_at?: string
          created_by: string
          file_path?: string | null
          file_size?: number | null
          id?: string
          location_note?: string
          mime_type?: string | null
          name?: string
          note?: string
          split_year?: number | null
          status?: string
          updated_at?: string
          volume_rm?: number | null
          wood_type?: string
        }
        Update: {
          building_id?: string | null
          created_at?: string
          created_by?: string
          file_path?: string | null
          file_size?: number | null
          id?: string
          location_note?: string
          mime_type?: string | null
          name?: string
          note?: string
          split_year?: number | null
          status?: string
          updated_at?: string
          volume_rm?: number | null
          wood_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "firewood_stacks_building_id_fkey"
            columns: ["building_id"]
            isOneToOne: false
            referencedRelation: "buildings"
            referencedColumns: ["id"]
          },
        ]
      }
      forest_activities: {
        Row: {
          activity_date: string | null
          activity_type: string
          contractor_id: string | null
          cost: number | null
          created_at: string
          id: string
          notes: string | null
          parcel_id: string | null
          quantity_units: number | null
          revenue: number | null
          volume_m3: number | null
        }
        ComputedFields: never
        Insert: {
          activity_date?: string | null
          activity_type: string
          contractor_id?: string | null
          cost?: number | null
          created_at?: string
          id?: string
          notes?: string | null
          parcel_id?: string | null
          quantity_units?: number | null
          revenue?: number | null
          volume_m3?: number | null
        }
        Update: {
          activity_date?: string | null
          activity_type?: string
          contractor_id?: string | null
          cost?: number | null
          created_at?: string
          id?: string
          notes?: string | null
          parcel_id?: string | null
          quantity_units?: number | null
          revenue?: number | null
          volume_m3?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "forest_activities_contractor_id_fkey"
            columns: ["contractor_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "forest_activities_parcel_id_fkey"
            columns: ["parcel_id"]
            isOneToOne: false
            referencedRelation: "forest_parcels"
            referencedColumns: ["id"]
          },
        ]
      }
      forest_parcels: {
        Row: {
          area_ha: number | null
          average_age_years: number | null
          created_at: string
          estimated_harvest_year_from: number | null
          estimated_harvest_year_to: number | null
          field_id: string | null
          geometry: Json | null
          id: string
          name: string
          notes: string | null
          planting_year: number | null
          status: string | null
          tree_species: string | null
        }
        ComputedFields: never
        Insert: {
          area_ha?: number | null
          average_age_years?: number | null
          created_at?: string
          estimated_harvest_year_from?: number | null
          estimated_harvest_year_to?: number | null
          field_id?: string | null
          geometry?: Json | null
          id?: string
          name: string
          notes?: string | null
          planting_year?: number | null
          status?: string | null
          tree_species?: string | null
        }
        Update: {
          area_ha?: number | null
          average_age_years?: number | null
          created_at?: string
          estimated_harvest_year_from?: number | null
          estimated_harvest_year_to?: number | null
          field_id?: string | null
          geometry?: Json | null
          id?: string
          name?: string
          notes?: string | null
          planting_year?: number | null
          status?: string | null
          tree_species?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "forest_parcels_field_id_fkey"
            columns: ["field_id"]
            isOneToOne: false
            referencedRelation: "fields"
            referencedColumns: ["id"]
          },
        ]
      }
      hunting_leases: {
        Row: {
          annual_fee: number | null
          area_ha: number | null
          contract_end: string | null
          contract_start: string | null
          created_at: string
          created_by: string | null
          id: string
          name: string
          notes: string | null
          tenant_id: string | null
        }
        ComputedFields: never
        Insert: {
          annual_fee?: number | null
          area_ha?: number | null
          contract_end?: string | null
          contract_start?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
          notes?: string | null
          tenant_id?: string | null
        }
        Update: {
          annual_fee?: number | null
          area_ha?: number | null
          contract_end?: string | null
          contract_start?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
          notes?: string | null
          tenant_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "hunting_leases_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["id"]
          },
        ]
      }
      hunting_records: {
        Row: {
          contract_id: string | null
          created_at: string
          harvested: number | null
          id: string
          lease_id: string | null
          notes: string | null
          quota: number | null
          season: string | null
          species: string | null
        }
        ComputedFields: never
        Insert: {
          contract_id?: string | null
          created_at?: string
          harvested?: number | null
          id?: string
          lease_id?: string | null
          notes?: string | null
          quota?: number | null
          season?: string | null
          species?: string | null
        }
        Update: {
          contract_id?: string | null
          created_at?: string
          harvested?: number | null
          id?: string
          lease_id?: string | null
          notes?: string | null
          quota?: number | null
          season?: string | null
          species?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "hunting_records_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contracts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hunting_records_lease_id_fkey"
            columns: ["lease_id"]
            isOneToOne: false
            referencedRelation: "hunting_leases"
            referencedColumns: ["id"]
          },
        ]
      }
      invoices: {
        Row: {
          amount_excl_vat: number
          category: string | null
          contact_id: string | null
          created_at: string
          description: string | null
          dinero_invoice_id: string | null
          due_date: string | null
          id: string
          invoice_date: string | null
          invoice_number: string | null
          notes: string | null
          status: string | null
          total_amount: number | null
          vat_amount: number
        }
        ComputedFields: never
        Insert: {
          amount_excl_vat?: number
          category?: string | null
          contact_id?: string | null
          created_at?: string
          description?: string | null
          dinero_invoice_id?: string | null
          due_date?: string | null
          id?: string
          invoice_date?: string | null
          invoice_number?: string | null
          notes?: string | null
          status?: string | null
          total_amount?: never
          vat_amount?: number
        }
        Update: {
          amount_excl_vat?: number
          category?: string | null
          contact_id?: string | null
          created_at?: string
          description?: string | null
          dinero_invoice_id?: string | null
          due_date?: string | null
          id?: string
          invoice_date?: string | null
          invoice_number?: string | null
          notes?: string | null
          status?: string | null
          total_amount?: never
          vat_amount?: number
        }
        Relationships: [
          {
            foreignKeyName: "invoices_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["id"]
          },
        ]
      }
      land_leases: {
        Row: {
          annual_fee: number | null
          area_ha: number
          contract_end: string | null
          contract_start: string | null
          created_at: string
          created_by: string | null
          id: string
          leaseholder_id: string | null
          notes: string | null
          price_per_ha: number
        }
        ComputedFields: never
        Insert: {
          annual_fee?: never
          area_ha?: number
          contract_end?: string | null
          contract_start?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          leaseholder_id?: string | null
          notes?: string | null
          price_per_ha?: number
        }
        Update: {
          annual_fee?: never
          area_ha?: number
          contract_end?: string | null
          contract_start?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          leaseholder_id?: string | null
          notes?: string | null
          price_per_ha?: number
        }
        Relationships: [
          {
            foreignKeyName: "land_leases_leaseholder_id_fkey"
            columns: ["leaseholder_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["id"]
          },
        ]
      }
      machines: {
        Row: {
          brand: string | null
          created_at: string
          current_hours: number | null
          estimated_value: number | null
          id: string
          image_url: string | null
          insurance_company: string | null
          insurance_expiry: string | null
          last_service_date: string | null
          last_service_hours: number | null
          lease_expiry: string | null
          model: string | null
          name: string
          next_service_date: string | null
          next_service_hours: number | null
          notes: string | null
          ownership: string | null
          preferred_supplier_id: string | null
          registration_number: string | null
          serial_number: string | null
          service_interval_hours: number | null
          service_interval_months: number | null
          status: string | null
          type: string | null
          updated_at: string
          year: number | null
        }
        ComputedFields: never
        Insert: {
          brand?: string | null
          created_at?: string
          current_hours?: number | null
          estimated_value?: number | null
          id?: string
          image_url?: string | null
          insurance_company?: string | null
          insurance_expiry?: string | null
          last_service_date?: string | null
          last_service_hours?: number | null
          lease_expiry?: string | null
          model?: string | null
          name: string
          next_service_date?: string | null
          next_service_hours?: number | null
          notes?: string | null
          ownership?: string | null
          preferred_supplier_id?: string | null
          registration_number?: string | null
          serial_number?: string | null
          service_interval_hours?: number | null
          service_interval_months?: number | null
          status?: string | null
          type?: string | null
          updated_at?: string
          year?: number | null
        }
        Update: {
          brand?: string | null
          created_at?: string
          current_hours?: number | null
          estimated_value?: number | null
          id?: string
          image_url?: string | null
          insurance_company?: string | null
          insurance_expiry?: string | null
          last_service_date?: string | null
          last_service_hours?: number | null
          lease_expiry?: string | null
          model?: string | null
          name?: string
          next_service_date?: string | null
          next_service_hours?: number | null
          notes?: string | null
          ownership?: string | null
          preferred_supplier_id?: string | null
          registration_number?: string | null
          serial_number?: string | null
          service_interval_hours?: number | null
          service_interval_months?: number | null
          status?: string | null
          type?: string | null
          updated_at?: string
          year?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "machines_preferred_supplier_id_fkey"
            columns: ["preferred_supplier_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["id"]
          },
        ]
      }
      maintenance_tasks: {
        Row: {
          actual_cost: number | null
          assigned_contact_id: string | null
          building_id: string | null
          category: string | null
          completed_date: string | null
          created_at: string
          description: string | null
          due_date: string | null
          estimated_cost: number | null
          id: string
          machine_id: string | null
          notes: string | null
          preferred_supplier_id: string | null
          priority: string
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          actual_cost?: number | null
          assigned_contact_id?: string | null
          building_id?: string | null
          category?: string | null
          completed_date?: string | null
          created_at?: string
          description?: string | null
          due_date?: string | null
          estimated_cost?: number | null
          id?: string
          machine_id?: string | null
          notes?: string | null
          preferred_supplier_id?: string | null
          priority?: string
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          actual_cost?: number | null
          assigned_contact_id?: string | null
          building_id?: string | null
          category?: string | null
          completed_date?: string | null
          created_at?: string
          description?: string | null
          due_date?: string | null
          estimated_cost?: number | null
          id?: string
          machine_id?: string | null
          notes?: string | null
          preferred_supplier_id?: string | null
          priority?: string
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "maintenance_tasks_assigned_contact_id_fkey"
            columns: ["assigned_contact_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "maintenance_tasks_building_id_fkey"
            columns: ["building_id"]
            isOneToOne: false
            referencedRelation: "buildings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "maintenance_tasks_machine_id_fkey"
            columns: ["machine_id"]
            isOneToOne: false
            referencedRelation: "machines"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "maintenance_tasks_preferred_supplier_id_fkey"
            columns: ["preferred_supplier_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["id"]
          },
        ]
      }
      parcels: {
        Row: {
          contract_id: string | null
          created_at: string
          custom_geometry: Json | null
          ejerlav: string
          field_area_ha: number | null
          id: string
          land_lease_id: string | null
          matrikel_id: string
          net_area_ha: number | null
          notes: string | null
          updated_at: string
          use_type: string | null
        }
        ComputedFields: never
        Insert: {
          contract_id?: string | null
          created_at?: string
          custom_geometry?: Json | null
          ejerlav?: string
          field_area_ha?: number | null
          id?: string
          land_lease_id?: string | null
          matrikel_id: string
          net_area_ha?: number | null
          notes?: string | null
          updated_at?: string
          use_type?: string | null
        }
        Update: {
          contract_id?: string | null
          created_at?: string
          custom_geometry?: Json | null
          ejerlav?: string
          field_area_ha?: number | null
          id?: string
          land_lease_id?: string | null
          matrikel_id?: string
          net_area_ha?: number | null
          notes?: string | null
          updated_at?: string
          use_type?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "parcels_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contracts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "parcels_land_lease_id_fkey"
            columns: ["land_lease_id"]
            isOneToOne: false
            referencedRelation: "land_leases"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          display_name: string | null
          email: string | null
          id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_name?: string | null
          email?: string | null
          id: string
        }
        Update: {
          created_at?: string
          display_name?: string | null
          email?: string | null
          id?: string
        }
        Relationships: []
      }
      receipts: {
        Row: {
          amount: number | null
          created_at: string
          created_by: string
          dinero_marked_at: string | null
          file_path: string
          file_size: number
          id: string
          in_dinero: boolean
          merchant: string
          mime_type: string
          note: string
          receipt_date: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount?: number | null
          created_at?: string
          created_by: string
          dinero_marked_at?: string | null
          file_path: string
          file_size: number
          id?: string
          in_dinero?: boolean
          merchant?: string
          mime_type: string
          note?: string
          receipt_date?: string
          updated_at?: string
        }
        Update: {
          amount?: number | null
          created_at?: string
          created_by?: string
          dinero_marked_at?: string | null
          file_path?: string
          file_size?: number
          id?: string
          in_dinero?: boolean
          merchant?: string
          mime_type?: string
          note?: string
          receipt_date?: string
          updated_at?: string
        }
        Relationships: []
      }
      service_logs: {
        Row: {
          cost: number | null
          created_at: string
          description: string | null
          hours_at_service: number | null
          id: string
          machine_id: string
          next_service_date: string | null
          next_service_hours: number | null
          service_date: string
          supplier_id: string | null
        }
        ComputedFields: never
        Insert: {
          cost?: number | null
          created_at?: string
          description?: string | null
          hours_at_service?: number | null
          id?: string
          machine_id: string
          next_service_date?: string | null
          next_service_hours?: number | null
          service_date: string
          supplier_id?: string | null
        }
        Update: {
          cost?: number | null
          created_at?: string
          description?: string | null
          hours_at_service?: number | null
          id?: string
          machine_id?: string
          next_service_date?: string | null
          next_service_hours?: number | null
          service_date?: string
          supplier_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "service_logs_machine_id_fkey"
            columns: ["machine_id"]
            isOneToOne: false
            referencedRelation: "machines"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_logs_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["id"]
          },
        ]
      }
      site_settings: {
        Row: {
          created_at: string
          id: string
          liquidity_opening_balance: number
          map_background_opacity: number
          map_background_url: string | null
          map_scale_m_per_px: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          liquidity_opening_balance?: number
          map_background_opacity?: number
          map_background_url?: string | null
          map_scale_m_per_px?: number | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          liquidity_opening_balance?: number
          map_background_opacity?: number
          map_background_url?: string | null
          map_scale_m_per_px?: number | null
          updated_at?: string
        }
        Relationships: []
      }
      straw_inventory: {
        Row: {
          bale_type: string
          harvest_year: number | null
          id: string
          notes: string | null
          price_per_unit: number
          quantity: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          bale_type: string
          harvest_year?: number | null
          id?: string
          notes?: string | null
          price_per_unit?: number
          quantity?: number
          updated_at?: string
        }
        Update: {
          bale_type?: string
          harvest_year?: number | null
          id?: string
          notes?: string | null
          price_per_unit?: number
          quantity?: number
          updated_at?: string
        }
        Relationships: []
      }
      straw_movements: {
        Row: {
          bale_type: string
          contact_id: string | null
          created_at: string
          direction: string
          id: string
          invoice_id: string | null
          movement_date: string | null
          notes: string | null
          quantity: number
          total_amount: number | null
          unit_price: number
        }
        ComputedFields: never
        Insert: {
          bale_type: string
          contact_id?: string | null
          created_at?: string
          direction: string
          id?: string
          invoice_id?: string | null
          movement_date?: string | null
          notes?: string | null
          quantity?: number
          total_amount?: never
          unit_price?: number
        }
        Update: {
          bale_type?: string
          contact_id?: string | null
          created_at?: string
          direction?: string
          id?: string
          invoice_id?: string | null
          movement_date?: string | null
          notes?: string | null
          quantity?: number
          total_amount?: never
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "straw_movements_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "straw_movements_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
        ]
      }
      tasks: {
        Row: {
          assigned_contact_id: string | null
          category: string | null
          completed_date: string | null
          created_at: string
          description: string | null
          due_date: string | null
          id: string
          notes: string | null
          priority: string
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assigned_contact_id?: string | null
          category?: string | null
          completed_date?: string | null
          created_at?: string
          description?: string | null
          due_date?: string | null
          id?: string
          notes?: string | null
          priority?: string
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          assigned_contact_id?: string | null
          category?: string | null
          completed_date?: string | null
          created_at?: string
          description?: string | null
          due_date?: string | null
          id?: string
          notes?: string | null
          priority?: string
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tasks_assigned_contact_id_fkey"
            columns: ["assigned_contact_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["id"]
          },
        ]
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
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      geojson_area_ha: { Args: { geom: Json }; Returns: number }
      has_mobile_access: { Args: { _user_id: string }; Returns: boolean }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      import_bank_statement: {
        Args: { p_rows: Json }
        Returns: {
          added: number
          total: number
          unknown: number
        }[]
      }
      is_member: { Args: { _user_id: string }; Returns: boolean }
      latest_bank_statement_balance: {
        Args: Record<PropertyKey, never>
        Returns: {
          balance: number
          booked_date: string
          order_uncertain: boolean
        }[]
      }
    }
    Enums: {
      app_role: "admin" | "member" | "mobil"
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
      app_role: ["admin", "member", "mobil"],
    },
  },
} as const
