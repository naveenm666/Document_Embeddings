export interface DocumentEmbedding {
  id?: number;
  file_name: string;
  chunk_index: number;
  text: string;
  embedding: number[];
  created_at?: Date;
}

