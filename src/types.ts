// ============================================
// API Response Types (matching backend schema)
// ============================================

export type InsightPriority = 'critical' | 'important' | 'informational';

export interface InsightItem {
  label: string;
  description: string;
  source_chunk_id?: string | null;
}

export interface CategorizedInsights {
  critical: InsightItem[];
  important: InsightItem[];
  informational: InsightItem[];
}

export interface ExtractedDataPoint {
  name: string;
  value: string;
  source_chunk_id?: string | null;
}

export interface RecommendedStep {
  action: string;
  priority: InsightPriority;
  rationale?: string | null;
  due_date?: string | null;
  owner?: string | null;
  source_chunk_id?: string | null;
}

export interface SourceReference {
  chunk_id: string;
  page_number?: number | null;
  score: number;
  preview: string;
  content?: string | null;
  category?: string | null;
}

export interface UnifiedDocumentAnalysis {
  document_id: string;
  title: string;
  page_count: number;
  session_id: string;
  document_name: string;
  document_size: number;
  document_type: string;
  uploadedAt: string;
  category: string;
  confidence: number;
  subcategories: string[];
  summary: string;
  key_highlights: string[];
  categorized_insights: CategorizedInsights;
  extracted_data: ExtractedDataPoint[];
  recommended_next_steps: RecommendedStep[];
  references: SourceReference[];
}

// Chat types
export interface ChatReference {
  chunk_id: string;
  page_number?: number | null;
  content: string;
  relevance_score: number;
  tag?: string | null;
}

export interface ChatRequest {
  session_id: string;
  question: string;
  additional_context?: string | null;
}

export interface ChatResponse {
  answer: string;
  session_id: string;
  conversation_length: number;
  references?: ChatReference[];
}

// ============================================
// Legacy UI Types (for backward compatibility)
// ============================================

export interface Document {
  id: string;
  name: string;
  size: number;
  type: string;
  uploadedAt: Date;
}

export type PipelineStage = 
  | 'upload'
  | 'parse'
  | 'ocr'
  | 'chunk'
  | 'embed'
  | 'store'
  | 'retrieve'
  | 're-rank'
  | 'llm'
  | 'ui';

export interface PipelineStatus {
  stage: PipelineStage;
  status: 'pending' | 'processing' | 'completed' | 'error';
  message?: string;
  progress?: number;
}

export interface ExtractedData {
  deadlines: DeadlineInfo[];
  eligibility: string[];
  financialFigures: FinancialFigure[];
}

export interface DeadlineInfo {
  description: string;
  date: string;
  priority: 'high' | 'medium' | 'low';
}

export interface FinancialFigure {
  label: string;
  amount: number;
  currency: string;
  context: string;
}

export interface DocumentClassification {
  category: string;
  confidence: number;
  subcategories: string[];
}

export interface DocumentSummary {
  title: string;
  sections: SectionSummary[];
  keyPoints: string[];
}

export interface SectionSummary {
  title: string;
  content: string;
  importance: 'critical' | 'important' | 'informational';
}

export interface ActionableStep {
  id: string;
  title: string;
  description: string;
  priority: 'high' | 'medium' | 'low';
  estimatedTime: string;
  completed: boolean;
}

export interface ProcessingResult {
  document: Document;
  classification: DocumentClassification;
  summary: DocumentSummary;
  extractedData: ExtractedData;
  actionableSteps: ActionableStep[];
  pipelineStatus: PipelineStatus[];
}

// Highlight and Tag types
export interface HighlightTag {
  id: string;
  label: string;
  keywords: string[];
  pageNumber?: number;
  additionalInfo?: string;
}

export interface ActiveHighlight {
  tagId: string;
  keywords: string[];
  pageNumber?: number;
  additionalInfo?: string;
}
