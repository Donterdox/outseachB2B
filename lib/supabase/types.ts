// Database types — รูปแบบเดียวกับที่ `supabase gen types typescript` สร้าง
// เมื่อเชื่อม Supabase จริงแล้ว ให้รันคำสั่งนั้น overwrite ไฟล์นี้:
//   supabase gen types typescript --project-id <id> > lib/supabase/types.ts

export type ContactCategory =
  | "lifestyle"
  | "pharmacy"
  | "dental_clinic"
  | "personal_care"
  | "beauty_home"
  | "fmcg"
  | "household"
  | "other";

export type PipelineStage =
  | "new"
  | "contacted"
  | "replied"
  | "interested"
  | "onboarded"
  | "rejected";

export type ChannelStatus = "pending" | "sent" | "failed" | "unsubscribed";
export type Channel = "email" | "sms";
export type ContactSource = "manual" | "csv_import" | "ai_research";
export type SocialLink = { type: string; url: string };
export type CandidateStatus = "pending_review" | "approved" | "rejected" | "duplicate";
export type JobStatus = "queued" | "running" | "done" | "error";
export type ProgressEntry = { at: string; msg: string };
export type ResearchParams = {
  category?: ContactCategory | "";
  area?: string;
  keywords?: string;
  limit?: number;
  provider?: "claude" | "gemini";
};

export interface Database {
  public: {
    Tables: {
      contacts: {
        Row: {
          id: string;
          owner_id: string;
          shop_name: string;
          category: ContactCategory | null;
          tier: number | null;
          phone: string | null;
          email: string | null;
          social_links: SocialLink[];
          website: string | null;
          address: string | null;
          notes: string | null;
          stage: PipelineStage;
          email_status: ChannelStatus;
          sms_status: ChannelStatus;
          email_sent_at: string | null;
          sms_sent_at: string | null;
          opted_out: boolean;
          source: ContactSource;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          owner_id?: string;
          shop_name: string;
          category?: ContactCategory | null;
          tier?: number | null;
          phone?: string | null;
          email?: string | null;
          social_links?: SocialLink[];
          website?: string | null;
          address?: string | null;
          notes?: string | null;
          stage?: PipelineStage;
          email_status?: ChannelStatus;
          sms_status?: ChannelStatus;
          email_sent_at?: string | null;
          sms_sent_at?: string | null;
          opted_out?: boolean;
          source?: ContactSource;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["contacts"]["Insert"]>;
        Relationships: [];
      };
      outreach_log: {
        Row: {
          id: string;
          owner_id: string;
          contact_id: string | null;
          channel: Channel;
          status: "sent" | "failed" | "skipped";
          message_body: string | null;
          provider_id: string | null;
          error: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          owner_id?: string;
          contact_id?: string | null;
          channel: Channel;
          status: "sent" | "failed" | "skipped";
          message_body?: string | null;
          provider_id?: string | null;
          error?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["outreach_log"]["Insert"]>;
        Relationships: [];
      };
      message_templates: {
        Row: {
          id: string;
          owner_id: string;
          name: string;
          channel: Channel;
          category: ContactCategory | null;
          subject: string | null;
          body: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          owner_id?: string;
          name: string;
          channel: Channel;
          category?: ContactCategory | null;
          subject?: string | null;
          body: string;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["message_templates"]["Insert"]>;
        Relationships: [];
      };
      lead_candidates: {
        Row: {
          id: string;
          owner_id: string;
          shop_name: string;
          category: ContactCategory | null;
          tier: number | null;
          website: string | null;
          public_phone: string | null;
          public_email: string | null;
          social_links: SocialLink[];
          area: string | null;
          fit_score: number | null;
          fit_reason: string | null;
          sources: string[];
          research_query: string | null;
          status: CandidateStatus;
          approved_contact_id: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          owner_id?: string;
          shop_name: string;
          category?: ContactCategory | null;
          tier?: number | null;
          website?: string | null;
          public_phone?: string | null;
          public_email?: string | null;
          social_links?: SocialLink[];
          area?: string | null;
          fit_score?: number | null;
          fit_reason?: string | null;
          sources?: string[];
          research_query?: string | null;
          status?: CandidateStatus;
          approved_contact_id?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["lead_candidates"]["Insert"]>;
        Relationships: [];
      };
      research_jobs: {
        Row: {
          id: string;
          owner_id: string;
          params: ResearchParams;
          status: JobStatus;
          found: number | null;
          inserted: number | null;
          duplicates: number | null;
          error: string | null;
          progress_step: string | null;
          progress_log: ProgressEntry[];
          created_at: string;
          finished_at: string | null;
        };
        Insert: {
          id?: string;
          owner_id?: string;
          params?: ResearchParams;
          status?: JobStatus;
          found?: number | null;
          inserted?: number | null;
          duplicates?: number | null;
          error?: string | null;
          progress_step?: string | null;
          progress_log?: ProgressEntry[];
          created_at?: string;
          finished_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["research_jobs"]["Insert"]>;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}

export type Contact = Database["public"]["Tables"]["contacts"]["Row"];
export type ContactInsert = Database["public"]["Tables"]["contacts"]["Insert"];
export type ContactUpdate = Database["public"]["Tables"]["contacts"]["Update"];
export type OutreachLog = Database["public"]["Tables"]["outreach_log"]["Row"];
export type MessageTemplate = Database["public"]["Tables"]["message_templates"]["Row"];
export type LeadCandidate = Database["public"]["Tables"]["lead_candidates"]["Row"];
export type LeadCandidateInsert = Database["public"]["Tables"]["lead_candidates"]["Insert"];
export type ResearchJob = Database["public"]["Tables"]["research_jobs"]["Row"];
