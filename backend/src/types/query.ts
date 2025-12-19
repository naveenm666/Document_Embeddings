export interface SemanticMatch {
  id: number;
  similarity: number;
  content: string;
  file_name: string;
  chunk_index: number;
}

export interface FormattedMatch {
  similarity: number;
  similarityPercentage: string;
  file_name: string;
  chunk_index: number;
  content: string;
}

export interface Source {
  file_name: string;
  similarity: number;
  similarity_percentage: string;
  chunk_index: number;
  chunk_id: number;
  title: string;
  supabase_url: string | null;
  content: string;
  highlighted_text: string[];
}

export interface LLMResponse {
  response: string;
  usedSourceIndices: number[];
}

export interface QueryResponse {
  success: boolean;
  message: string;
  response: string | null;
  sources: Source[];
}
