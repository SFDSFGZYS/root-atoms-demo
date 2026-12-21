import type { ErrorCode } from "@/lib/contracts/errors";
import type {
  RunEventAgent,
  RunEventType,
  RunStage,
  RunStatus,
} from "@/lib/contracts/run";

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json }
  | Json[];

export type VisitorRow = {
  id: string;
  token_hash: string;
  created_at: string;
}

export type ProjectRow = {
  id: string;
  visitor_id: string;
  name: string;
  created_at: string;
  updated_at: string;
}

export type VersionRow = {
  id: string;
  project_id: string;
  number: number;
  title: string;
  summary: string;
  parent_version_id: string | null;
  files: Record<string, string>;
  source_run_id: string | null;
  created_at: string;
}

export type RunRow = {
  id: string;
  project_id: string;
  user_message: string;
  base_version_id: string | null;
  status: RunStatus;
  current_stage: RunStage | null;
  error_code: ErrorCode | null;
  error_message: string | null;
  version_id: string | null;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
}

export type RunEventRow = {
  id: number;
  run_id: string;
  sequence: number;
  agent: RunEventAgent;
  type: RunEventType;
  title: string;
  detail: Record<string, unknown>;
  created_at: string;
}

export type UsageCounterRow = {
  visitor_id: string;
  period_date: string;
  count: number;
}

export type Database = {
  public: {
    Tables: {
      visitors: {
        Row: VisitorRow;
        Insert: {
          id?: string;
          token_hash: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          token_hash?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      projects: {
        Row: ProjectRow;
        Insert: {
          id?: string;
          visitor_id: string;
          name: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          visitor_id?: string;
          name?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      versions: {
        Row: VersionRow;
        Insert: {
          id?: string;
          project_id: string;
          number: number;
          title: string;
          summary: string;
          parent_version_id?: string | null;
          files: Json;
          source_run_id?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          project_id?: string;
          number?: number;
          title?: string;
          summary?: string;
          parent_version_id?: string | null;
          files?: Json;
          source_run_id?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      runs: {
        Row: RunRow;
        Insert: {
          id?: string;
          project_id: string;
          user_message: string;
          base_version_id?: string | null;
          status: RunStatus;
          current_stage?: RunStage | null;
          error_code?: string | null;
          error_message?: string | null;
          version_id?: string | null;
          created_at?: string;
          updated_at?: string;
          completed_at?: string | null;
        };
        Update: {
          id?: string;
          project_id?: string;
          user_message?: string;
          base_version_id?: string | null;
          status?: RunStatus;
          current_stage?: RunStage | null;
          error_code?: string | null;
          error_message?: string | null;
          version_id?: string | null;
          created_at?: string;
          updated_at?: string;
          completed_at?: string | null;
        };
        Relationships: [];
      };
      run_events: {
        Row: RunEventRow;
        Insert: {
          id?: number;
          run_id: string;
          sequence: number;
          agent: RunEventAgent;
          type: RunEventType;
          title: string;
          detail?: Json;
          created_at?: string;
        };
        Update: {
          id?: number;
          run_id?: string;
          sequence?: number;
          agent?: RunEventAgent;
          type?: RunEventType;
          title?: string;
          detail?: Json;
          created_at?: string;
        };
        Relationships: [];
      };
      usage_counters: {
        Row: UsageCounterRow;
        Insert: {
          visitor_id: string;
          period_date: string;
          count?: number;
        };
        Update: {
          visitor_id?: string;
          period_date?: string;
          count?: number;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      create_project_version: {
        Args: {
          p_project_id: string;
          p_title: string;
          p_summary: string;
          p_parent_version_id: string | null;
          p_files: Json;
          p_source_run_id: string | null;
        };
        Returns: VersionRow;
      };
      consume_quota: {
        Args: {
          p_visitor_id: string;
          p_limit: number;
        };
        Returns: number;
      };
    };
  };
};

