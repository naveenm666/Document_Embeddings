export interface EmbeddingToStore {
  fileName: string;
  chunkIndex: number;
  text: string;
  embedding: number[];
}

export interface ProcessFileOptions {
  batchSize?: number;
  embeddingDelay?: number;
  minChunkLength?: number;
  retries?: number;
}

export const DEFAULT_PROCESS_OPTIONS: Required<ProcessFileOptions> = {
  batchSize: 10,
  embeddingDelay: 100,
  minChunkLength: 10,
  retries: 3,
};
