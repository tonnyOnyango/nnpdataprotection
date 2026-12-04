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
      activity_log: {
        Row: {
          action: string
          actor_email: string | null
          actor_id: string | null
          created_at: string
          details: Json | null
          entity_id: string
          entity_type: string
          id: string
          new_value: string | null
          old_value: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_email?: string | null
          actor_id?: string | null
          created_at?: string
          details?: Json | null
          entity_id: string
          entity_type: string
          id?: string
          new_value?: string | null
          old_value?: string | null
        }
        Update: {
          action?: string
          actor_email?: string | null
          actor_id?: string | null
          created_at?: string
          details?: Json | null
          entity_id?: string
          entity_type?: string
          id?: string
          new_value?: string | null
          old_value?: string | null
        }
        Relationships: []
      }
      breach_attachments: {
        Row: {
          breach_id: string
          created_at: string
          file_name: string
          file_path: string
          file_size: number
          id: string
          mime_type: string
          uploaded_by: string | null
        }
        ComputedFields: never
        Insert: {
          breach_id: string
          created_at?: string
          file_name: string
          file_path: string
          file_size: number
          id?: string
          mime_type: string
          uploaded_by?: string | null
        }
        Update: {
          breach_id?: string
          created_at?: string
          file_name?: string
          file_path?: string
          file_size?: number
          id?: string
          mime_type?: string
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "breach_attachments_breach_id_fkey"
            columns: ["breach_id"]
            isOneToOne: false
            referencedRelation: "breach_records"
            referencedColumns: ["id"]
          },
        ]
      }
      breach_records: {
        Row: {
          affected_subjects_count: number
          assigned_to: string | null
          breach_type: Database["public"]["Enums"]["breach_type"]
          closed_at: string | null
          contained_at: string | null
          created_at: string
          data_categories_affected: string[]
          description: string
          discovered_at: string
          id: string
          lessons_learned: string | null
          notified_subjects_at: string | null
          occurred_at: string | null
          reference_number: string
          remediation_actions: string | null
          reportable_to_odpc: boolean
          reportable_to_subjects: boolean
          reported_by: string | null
          reported_to_odpc_at: string | null
          reporting_justification: string | null
          root_cause: string | null
          severity: Database["public"]["Enums"]["breach_severity"]
          status: Database["public"]["Enums"]["breach_status"]
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          affected_subjects_count?: number
          assigned_to?: string | null
          breach_type: Database["public"]["Enums"]["breach_type"]
          closed_at?: string | null
          contained_at?: string | null
          created_at?: string
          data_categories_affected?: string[]
          description: string
          discovered_at?: string
          id?: string
          lessons_learned?: string | null
          notified_subjects_at?: string | null
          occurred_at?: string | null
          reference_number: string
          remediation_actions?: string | null
          reportable_to_odpc?: boolean
          reportable_to_subjects?: boolean
          reported_by?: string | null
          reported_to_odpc_at?: string | null
          reporting_justification?: string | null
          root_cause?: string | null
          severity?: Database["public"]["Enums"]["breach_severity"]
          status?: Database["public"]["Enums"]["breach_status"]
          title: string
          updated_at?: string
        }
        Update: {
          affected_subjects_count?: number
          assigned_to?: string | null
          breach_type?: Database["public"]["Enums"]["breach_type"]
          closed_at?: string | null
          contained_at?: string | null
          created_at?: string
          data_categories_affected?: string[]
          description?: string
          discovered_at?: string
          id?: string
          lessons_learned?: string | null
          notified_subjects_at?: string | null
          occurred_at?: string | null
          reference_number?: string
          remediation_actions?: string | null
          reportable_to_odpc?: boolean
          reportable_to_subjects?: boolean
          reported_by?: string | null
          reported_to_odpc_at?: string | null
          reporting_justification?: string | null
          root_cause?: string | null
          severity?: Database["public"]["Enums"]["breach_severity"]
          status?: Database["public"]["Enums"]["breach_status"]
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "breach_records_assigned_to_fkey"
            columns: ["assigned_to"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      complaint_attachments: {
        Row: {
          complaint_id: string
          created_at: string
          file_name: string
          file_path: string
          file_size: number
          id: string
          mime_type: string
        }
        ComputedFields: never
        Insert: {
          complaint_id: string
          created_at?: string
          file_name: string
          file_path: string
          file_size: number
          id?: string
          mime_type: string
        }
        Update: {
          complaint_id?: string
          created_at?: string
          file_name?: string
          file_path?: string
          file_size?: number
          id?: string
          mime_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "complaint_attachments_complaint_id_fkey"
            columns: ["complaint_id"]
            isOneToOne: false
            referencedRelation: "complaints"
            referencedColumns: ["id"]
          },
        ]
      }
      complaint_followup_attachments: {
        Row: {
          created_at: string
          file_name: string
          file_path: string
          file_size: number
          followup_id: string
          id: string
          mime_type: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          file_name: string
          file_path: string
          file_size: number
          followup_id: string
          id?: string
          mime_type: string
        }
        Update: {
          created_at?: string
          file_name?: string
          file_path?: string
          file_size?: number
          followup_id?: string
          id?: string
          mime_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "complaint_followup_attachments_followup_id_fkey"
            columns: ["followup_id"]
            isOneToOne: false
            referencedRelation: "complaint_followups"
            referencedColumns: ["id"]
          },
        ]
      }
      complaint_followups: {
        Row: {
          complaint_id: string
          created_at: string
          id: string
          message: string
          sender_type: string
        }
        ComputedFields: never
        Insert: {
          complaint_id: string
          created_at?: string
          id?: string
          message: string
          sender_type?: string
        }
        Update: {
          complaint_id?: string
          created_at?: string
          id?: string
          message?: string
          sender_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "complaint_followups_complaint_id_fkey"
            columns: ["complaint_id"]
            isOneToOne: false
            referencedRelation: "complaints"
            referencedColumns: ["id"]
          },
        ]
      }
      complaints: {
        Row: {
          admin_notes: string | null
          assigned_to: string | null
          category: string
          complainant_email: string
          complainant_id: string | null
          complainant_name: string
          complainant_phone: string
          complainant_type: string | null
          created_at: string
          data_controller: string
          date_of_incident: string
          deadline_at: string | null
          department: string | null
          description: string
          id: string
          is_anonymous: boolean
          priority: string | null
          status: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          assigned_to?: string | null
          category: string
          complainant_email: string
          complainant_id?: string | null
          complainant_name: string
          complainant_phone: string
          complainant_type?: string | null
          created_at?: string
          data_controller: string
          date_of_incident: string
          deadline_at?: string | null
          department?: string | null
          description: string
          id?: string
          is_anonymous?: boolean
          priority?: string | null
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          admin_notes?: string | null
          assigned_to?: string | null
          category?: string
          complainant_email?: string
          complainant_id?: string | null
          complainant_name?: string
          complainant_phone?: string
          complainant_type?: string | null
          created_at?: string
          data_controller?: string
          date_of_incident?: string
          deadline_at?: string | null
          department?: string | null
          description?: string
          id?: string
          is_anonymous?: boolean
          priority?: string | null
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "complaints_assigned_to_fkey"
            columns: ["assigned_to"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      consent_batch_rows: {
        Row: {
          batch_id: string
          consent_record_id: string | null
          course: string | null
          created_at: string
          department: string | null
          full_name: string
          id: string
          id_number: string
          is_minor: boolean
          purpose_choices: string[]
          signed: boolean
          signed_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          batch_id: string
          consent_record_id?: string | null
          course?: string | null
          created_at?: string
          department?: string | null
          full_name: string
          id?: string
          id_number: string
          is_minor?: boolean
          purpose_choices?: string[]
          signed?: boolean
          signed_at?: string | null
          updated_at?: string
        }
        Update: {
          batch_id?: string
          consent_record_id?: string | null
          course?: string | null
          created_at?: string
          department?: string | null
          full_name?: string
          id?: string
          id_number?: string
          is_minor?: boolean
          purpose_choices?: string[]
          signed?: boolean
          signed_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "consent_batch_rows_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "consent_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "consent_batch_rows_consent_record_id_fkey"
            columns: ["consent_record_id"]
            isOneToOne: false
            referencedRelation: "consent_records"
            referencedColumns: ["id"]
          },
        ]
      }
      consent_batches: {
        Row: {
          cohort: string
          consent_date: string
          consent_method: string
          consented_rows: number
          course: string | null
          created_at: string
          department: string | null
          dpo_contact: NonNullable<Json>
          evidence_path: string | null
          id: string
          imported_by: string | null
          imported_by_email: string | null
          name: string
          notes: string | null
          purposes: string[]
          reference: string | null
          skipped_rows: number
          status: string
          total_rows: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cohort?: string
          consent_date?: string
          consent_method?: string
          consented_rows?: number
          course?: string | null
          created_at?: string
          department?: string | null
          dpo_contact?: NonNullable<Json>
          evidence_path?: string | null
          id?: string
          imported_by?: string | null
          imported_by_email?: string | null
          name: string
          notes?: string | null
          purposes?: string[]
          reference?: string | null
          skipped_rows?: number
          status?: string
          total_rows?: number
          updated_at?: string
        }
        Update: {
          cohort?: string
          consent_date?: string
          consent_method?: string
          consented_rows?: number
          course?: string | null
          created_at?: string
          department?: string | null
          dpo_contact?: NonNullable<Json>
          evidence_path?: string | null
          id?: string
          imported_by?: string | null
          imported_by_email?: string | null
          name?: string
          notes?: string | null
          purposes?: string[]
          reference?: string | null
          skipped_rows?: number
          status?: string
          total_rows?: number
          updated_at?: string
        }
        Relationships: []
      }
      consent_pack_audit: {
        Row: {
          actor_email: string | null
          actor_id: string | null
          batch_id: string | null
          cohort: string | null
          consented_rows: number
          created_at: string
          details: Json | null
          event_id: string | null
          event_type: string
          id: string
          reference: string | null
          scope: string | null
          skipped_rows: number
          total_rows: number
        }
        ComputedFields: never
        Insert: {
          actor_email?: string | null
          actor_id?: string | null
          batch_id?: string | null
          cohort?: string | null
          consented_rows?: number
          created_at?: string
          details?: Json | null
          event_id?: string | null
          event_type: string
          id?: string
          reference?: string | null
          scope?: string | null
          skipped_rows?: number
          total_rows?: number
        }
        Update: {
          actor_email?: string | null
          actor_id?: string | null
          batch_id?: string | null
          cohort?: string | null
          consented_rows?: number
          created_at?: string
          details?: Json | null
          event_id?: string | null
          event_type?: string
          id?: string
          reference?: string | null
          scope?: string | null
          skipped_rows?: number
          total_rows?: number
        }
        Relationships: []
      }
      consent_pack_settings: {
        Row: {
          created_at: string
          dpo_email: string
          dpo_name: string
          dpo_office: string
          dpo_phone: string
          id: string
          setting_key: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          dpo_email?: string
          dpo_name?: string
          dpo_office?: string
          dpo_phone?: string
          id?: string
          setting_key?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          dpo_email?: string
          dpo_name?: string
          dpo_office?: string
          dpo_phone?: string
          id?: string
          setting_key?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      consent_purposes: {
        Row: {
          code: string
          created_at: string
          description_en: string | null
          description_sw: string | null
          display_order: number
          id: string
          is_active: boolean
          label_en: string
          label_sw: string
          lawful_basis_note: string | null
          requires_consent: boolean
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          description_en?: string | null
          description_sw?: string | null
          display_order?: number
          id?: string
          is_active?: boolean
          label_en: string
          label_sw: string
          lawful_basis_note?: string | null
          requires_consent?: boolean
        }
        Update: {
          code?: string
          created_at?: string
          description_en?: string | null
          description_sw?: string | null
          display_order?: number
          id?: string
          is_active?: boolean
          label_en?: string
          label_sw?: string
          lawful_basis_note?: string | null
          requires_consent?: boolean
        }
        Relationships: []
      }
      consent_records: {
        Row: {
          active_purposes: string[] | null
          batch_id: string | null
          capture_method: Database["public"]["Enums"]["consent_capture_method"]
          consent_method: string | null
          consent_text_version: string
          consented: boolean
          course: string | null
          created_at: string
          created_by: string | null
          date_of_birth: string | null
          department: string | null
          email: string | null
          event_id: string | null
          evidence_path: string | null
          expires_at: string | null
          full_name: string
          granted_at: string
          guardian_full_name: string | null
          guardian_id_number: string | null
          guardian_relationship: string | null
          guardian_signature_path: string | null
          id: string
          id_number: string | null
          ip_address: string | null
          is_minor: boolean
          language: string
          legal_basis: Database["public"]["Enums"]["legal_basis"]
          notes: string | null
          phone: string | null
          purposes: string[]
          scanned_form_path: string | null
          signature_path: string | null
          status: Database["public"]["Enums"]["consent_status"]
          subject_role: Database["public"]["Enums"]["data_subject_role"]
          updated_at: string
          user_agent: string | null
          withdrawal_reason: string | null
          withdrawn_at: string | null
          withdrawn_by: string | null
          withdrawn_purposes: string[]
        }
        ComputedFields: never
        Insert: {
          active_purposes?: string[] | null
          batch_id?: string | null
          capture_method?: Database["public"]["Enums"]["consent_capture_method"]
          consent_method?: string | null
          consent_text_version?: string
          consented?: boolean
          course?: string | null
          created_at?: string
          created_by?: string | null
          date_of_birth?: string | null
          department?: string | null
          email?: string | null
          event_id?: string | null
          evidence_path?: string | null
          expires_at?: string | null
          full_name: string
          granted_at?: string
          guardian_full_name?: string | null
          guardian_id_number?: string | null
          guardian_relationship?: string | null
          guardian_signature_path?: string | null
          id?: string
          id_number?: string | null
          ip_address?: string | null
          is_minor?: boolean
          language?: string
          legal_basis?: Database["public"]["Enums"]["legal_basis"]
          notes?: string | null
          phone?: string | null
          purposes?: string[]
          scanned_form_path?: string | null
          signature_path?: string | null
          status?: Database["public"]["Enums"]["consent_status"]
          subject_role?: Database["public"]["Enums"]["data_subject_role"]
          updated_at?: string
          user_agent?: string | null
          withdrawal_reason?: string | null
          withdrawn_at?: string | null
          withdrawn_by?: string | null
          withdrawn_purposes?: string[]
        }
        Update: {
          active_purposes?: string[] | null
          batch_id?: string | null
          capture_method?: Database["public"]["Enums"]["consent_capture_method"]
          consent_method?: string | null
          consent_text_version?: string
          consented?: boolean
          course?: string | null
          created_at?: string
          created_by?: string | null
          date_of_birth?: string | null
          department?: string | null
          email?: string | null
          event_id?: string | null
          evidence_path?: string | null
          expires_at?: string | null
          full_name?: string
          granted_at?: string
          guardian_full_name?: string | null
          guardian_id_number?: string | null
          guardian_relationship?: string | null
          guardian_signature_path?: string | null
          id?: string
          id_number?: string | null
          ip_address?: string | null
          is_minor?: boolean
          language?: string
          legal_basis?: Database["public"]["Enums"]["legal_basis"]
          notes?: string | null
          phone?: string | null
          purposes?: string[]
          scanned_form_path?: string | null
          signature_path?: string | null
          status?: Database["public"]["Enums"]["consent_status"]
          subject_role?: Database["public"]["Enums"]["data_subject_role"]
          updated_at?: string
          user_agent?: string | null
          withdrawal_reason?: string | null
          withdrawn_at?: string | null
          withdrawn_by?: string | null
          withdrawn_purposes?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "consent_records_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "consent_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "consent_records_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "training_events"
            referencedColumns: ["id"]
          },
        ]
      }
      dsar_requests: {
        Row: {
          admin_notes: string | null
          created_at: string
          deadline_at: string | null
          department: string | null
          description: string
          email: string
          full_name: string
          id: string
          id_number: string | null
          phone: string | null
          processed_at: string | null
          processed_by: string | null
          relationship_to_data: string
          request_type: Database["public"]["Enums"]["dsar_request_type"]
          status: Database["public"]["Enums"]["dsar_status"]
          updated_at: string
          user_id: string | null
          verification_status: string
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          created_at?: string
          deadline_at?: string | null
          department?: string | null
          description: string
          email: string
          full_name: string
          id?: string
          id_number?: string | null
          phone?: string | null
          processed_at?: string | null
          processed_by?: string | null
          relationship_to_data: string
          request_type: Database["public"]["Enums"]["dsar_request_type"]
          status?: Database["public"]["Enums"]["dsar_status"]
          updated_at?: string
          user_id?: string | null
          verification_status?: string
        }
        Update: {
          admin_notes?: string | null
          created_at?: string
          deadline_at?: string | null
          department?: string | null
          description?: string
          email?: string
          full_name?: string
          id?: string
          id_number?: string | null
          phone?: string | null
          processed_at?: string | null
          processed_by?: string | null
          relationship_to_data?: string
          request_type?: Database["public"]["Enums"]["dsar_request_type"]
          status?: Database["public"]["Enums"]["dsar_status"]
          updated_at?: string
          user_id?: string | null
          verification_status?: string
        }
        Relationships: []
      }
      notification_preferences: {
        Row: {
          created_at: string
          email: string
          followup_responses: boolean
          id: string
          resolution_feedback: boolean
          status_updates: boolean
          unsubscribe_token: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          followup_responses?: boolean
          id?: string
          resolution_feedback?: boolean
          status_updates?: boolean
          unsubscribe_token?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string
          followup_responses?: boolean
          id?: string
          resolution_feedback?: boolean
          status_updates?: boolean
          unsubscribe_token?: string
          updated_at?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          full_name: string | null
          id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          full_name?: string | null
          id?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          full_name?: string | null
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      purge_audit: {
        Row: {
          archive_path: string | null
          archive_sha256: string | null
          entity_id: string
          entity_type: string
          id: string
          mirror_error: string | null
          mirror_key: string | null
          mirror_status: string
          purged_at: string
          purged_by: string | null
          purged_by_email: string | null
          reason: string | null
          reference: string | null
          trigger: string
        }
        ComputedFields: never
        Insert: {
          archive_path?: string | null
          archive_sha256?: string | null
          entity_id: string
          entity_type: string
          id?: string
          mirror_error?: string | null
          mirror_key?: string | null
          mirror_status?: string
          purged_at?: string
          purged_by?: string | null
          purged_by_email?: string | null
          reason?: string | null
          reference?: string | null
          trigger?: string
        }
        Update: {
          archive_path?: string | null
          archive_sha256?: string | null
          entity_id?: string
          entity_type?: string
          id?: string
          mirror_error?: string | null
          mirror_key?: string | null
          mirror_status?: string
          purged_at?: string
          purged_by?: string | null
          purged_by_email?: string | null
          reason?: string | null
          reference?: string | null
          trigger?: string
        }
        Relationships: []
      }
      rate_limits: {
        Row: {
          count: number
          key: string
          updated_at: string
          window_start: string
        }
        ComputedFields: never
        Insert: {
          count?: number
          key: string
          updated_at?: string
          window_start?: string
        }
        Update: {
          count?: number
          key?: string
          updated_at?: string
          window_start?: string
        }
        Relationships: []
      }
      resolution_feedback: {
        Row: {
          comment: string | null
          complaint_id: string
          created_at: string
          id: string
          rating: string
        }
        ComputedFields: never
        Insert: {
          comment?: string | null
          complaint_id: string
          created_at?: string
          id?: string
          rating: string
        }
        Update: {
          comment?: string | null
          complaint_id?: string
          created_at?: string
          id?: string
          rating?: string
        }
        Relationships: [
          {
            foreignKeyName: "resolution_feedback_complaint_id_fkey"
            columns: ["complaint_id"]
            isOneToOne: true
            referencedRelation: "complaints"
            referencedColumns: ["id"]
          },
        ]
      }
      retention_policies: {
        Row: {
          action: string
          after_close_days: number
          entity_type: string
          id: string
          live_retention_days: number
          notes: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          action?: string
          after_close_days: number
          entity_type: string
          id?: string
          live_retention_days: number
          notes?: string | null
          updated_at?: string
        }
        Update: {
          action?: string
          after_close_days?: number
          entity_type?: string
          id?: string
          live_retention_days?: number
          notes?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      ropa_entries: {
        Row: {
          activity_name: string
          created_at: string
          created_by: string | null
          cross_border_transfer: boolean
          data_categories: string[]
          data_subject_categories: string[]
          department: string | null
          description: string
          dpia_notes: string | null
          dpia_required: boolean
          id: string
          is_active: boolean
          last_reviewed_at: string | null
          legal_basis: Database["public"]["Enums"]["legal_basis"]
          legal_basis_notes: string | null
          next_review_at: string | null
          owner: string | null
          purpose: string
          recipients: string[]
          retention_period: string
          review_notes: string | null
          review_year: number | null
          reviewed_by: string | null
          security_measures: string
          special_categories: string[]
          transfer_safeguards: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activity_name: string
          created_at?: string
          created_by?: string | null
          cross_border_transfer?: boolean
          data_categories?: string[]
          data_subject_categories?: string[]
          department?: string | null
          description: string
          dpia_notes?: string | null
          dpia_required?: boolean
          id?: string
          is_active?: boolean
          last_reviewed_at?: string | null
          legal_basis: Database["public"]["Enums"]["legal_basis"]
          legal_basis_notes?: string | null
          next_review_at?: string | null
          owner?: string | null
          purpose: string
          recipients?: string[]
          retention_period: string
          review_notes?: string | null
          review_year?: number | null
          reviewed_by?: string | null
          security_measures: string
          special_categories?: string[]
          transfer_safeguards?: string | null
          updated_at?: string
        }
        Update: {
          activity_name?: string
          created_at?: string
          created_by?: string | null
          cross_border_transfer?: boolean
          data_categories?: string[]
          data_subject_categories?: string[]
          department?: string | null
          description?: string
          dpia_notes?: string | null
          dpia_required?: boolean
          id?: string
          is_active?: boolean
          last_reviewed_at?: string | null
          legal_basis?: Database["public"]["Enums"]["legal_basis"]
          legal_basis_notes?: string | null
          next_review_at?: string | null
          owner?: string | null
          purpose?: string
          recipients?: string[]
          retention_period?: string
          review_notes?: string | null
          review_year?: number | null
          reviewed_by?: string | null
          security_measures?: string
          special_categories?: string[]
          transfer_safeguards?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      training_events: {
        Row: {
          created_at: string
          created_by: string | null
          description: string | null
          event_date: string
          id: string
          is_open: boolean
          language: string
          location: string | null
          name: string
          organizer: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          event_date: string
          id?: string
          is_open?: boolean
          language?: string
          location?: string | null
          name: string
          organizer?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          event_date?: string
          id?: string
          is_open?: boolean
          language?: string
          location?: string | null
          name?: string
          organizer?: string | null
          updated_at?: string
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
          role?: Database["public"]["Enums"]["app_role"]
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
      current_user_email: { Args: Record<PropertyKey, never>; Returns: string }
      email_owns_complaint: {
        Args: { check_email: string; complaint_id: string }
        Returns: boolean
      }
      expire_unsigned_roster_rows: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      log_activity: {
        Args: {
          _action: string
          _details?: Json
          _entity_id: string
          _entity_type: string
          _new_value?: string
          _old_value?: string
        }
        Returns: string
      }
    }
    Enums: {
      app_role: "admin" | "dpo" | "user"
      breach_severity: "low" | "medium" | "high" | "critical"
      breach_status: "open" | "investigating" | "contained" | "closed"
      breach_type: "confidentiality" | "integrity" | "availability"
      consent_capture_method:
        | "digital_signature"
        | "scanned_form"
        | "both"
        | "signed_register"
        | "online_form"
      consent_status: "active" | "withdrawn" | "expired"
      data_subject_role:
        | "staff"
        | "trainer"
        | "attendee"
        | "student"
        | "visitor"
        | "other"
      dsar_request_type:
        | "access"
        | "rectification"
        | "erasure"
        | "restriction"
        | "portability"
        | "objection"
      dsar_status: "pending" | "in_progress" | "completed" | "rejected"
      legal_basis:
        | "consent"
        | "contract"
        | "legal_obligation"
        | "vital_interests"
        | "public_task"
        | "legitimate_interests"
      ropa_review_status: "current" | "due_soon" | "overdue"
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
      app_role: ["admin", "dpo", "user"],
      breach_severity: ["low", "medium", "high", "critical"],
      breach_status: ["open", "investigating", "contained", "closed"],
      breach_type: ["confidentiality", "integrity", "availability"],
      consent_capture_method: [
        "digital_signature",
        "scanned_form",
        "both",
        "signed_register",
        "online_form",
      ],
      consent_status: ["active", "withdrawn", "expired"],
      data_subject_role: [
        "staff",
        "trainer",
        "attendee",
        "student",
        "visitor",
        "other",
      ],
      dsar_request_type: [
        "access",
        "rectification",
        "erasure",
        "restriction",
        "portability",
        "objection",
      ],
      dsar_status: ["pending", "in_progress", "completed", "rejected"],
      legal_basis: [
        "consent",
        "contract",
        "legal_obligation",
        "vital_interests",
        "public_task",
        "legitimate_interests",
      ],
      ropa_review_status: ["current", "due_soon", "overdue"],
    },
  },
} as const
