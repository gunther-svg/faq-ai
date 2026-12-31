export type Visibility = "private" | "unlisted" | "public";
export type InterviewDepth = "quick" | "standard" | "deep";
export type SourceType = "prompt" | "file" | "note" | "url";
export type ItemStatus = "draft" | "reviewed";
export type GapStatus = "open" | "resolved" | "dismissed";

export interface FaqDoc {
  id: string;
  owner_id: string;
  title: string;
  slug: string;
  description: string;
  visibility: Visibility;
  published_version_id: string | null;
  settings_json: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface SourceMaterial {
  id: string;
  doc_id: string;
  type: SourceType;
  title: string;
  source_uri: string | null;
  storage_path: string | null;
  extracted_text: string;
  crawl_meta_json: Record<string, unknown>;
  selected: boolean;
  status: "pending" | "processing" | "ready" | "error";
  created_at: string;
}

export interface InterviewOption {
  id: string;
  label: string;
}

export interface InterviewTurn {
  id: string;
  question: string;
  reason?: string;
  selection_mode: "single" | "multiple";
  options: InterviewOption[];
  allow_custom_input: boolean;
  selected_option_ids?: string[];
  custom_text?: string;
  skipped?: boolean;
}

export interface InterviewSession {
  id: string;
  doc_id: string;
  depth: InterviewDepth;
  target_question_count: number;
  status: "active" | "completed" | "skipped";
  transcript_json: InterviewTurn[];
  created_at: string;
  updated_at: string;
}

export interface FaqCategory {
  id: string;
  doc_id: string;
  title: string;
  position: number;
  created_at: string;
}

export interface FaqItem {
  id: string;
  doc_id: string;
  category_id: string | null;
  question: string;
  answer: string;
  position: number;
  status: ItemStatus;
  created_at: string;
  updated_at: string;
}

export interface SnapshotCategory {
  id: string;
  title: string;
  position: number;
  items: {
    id: string;
    question: string;
    answer: string;
    position: number;
  }[];
}

export interface FaqVersion {
  id: string;
  doc_id: string;
  version_number: number;
  snapshot_json: {
    title: string;
    description: string;
    categories: SnapshotCategory[];
  };
  is_published: boolean;
  note: string;
  created_at: string;
}

export interface UnansweredGap {
  id: string;
  doc_id: string;
  canonical_question: string;
  hit_count: number;
  sample_queries_json: string[];
  status: GapStatus;
  resolved_item_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface RagCitation {
  faq_item_id: string;
  category_title: string;
  question: string;
  similarity: number;
}

export interface RagAnswerResponse {
  answered: boolean;
  answer: string;
  citations: RagCitation[];
  related: RagCitation[];
  confidence: number;
  gap_logged: boolean;
  provider: string;
}

export interface FaqChannel {
  id: string;
  doc_id: string;
  channel_type: "whatsapp" | "email";
  identifier: string;
  config_json: {
    handoff_contact?: string;
  };
  enabled: boolean;
  created_at: string;
  updated_at: string;
}
