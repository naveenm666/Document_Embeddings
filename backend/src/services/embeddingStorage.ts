import { supabase } from '../config/supabase';
import { EmbeddingToStore, DEFAULT_PROCESS_OPTIONS } from '../types/processFiles';

/**
 * Store a single embedding in Supabase database with retry logic
 */
export async function storeEmbedding(
  embedding: EmbeddingToStore,
  retries: number = DEFAULT_PROCESS_OPTIONS.retries
): Promise<void> {
  let lastError: Error | null = null;

  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const { error } = await supabase
        .from('document_embeddings')
        .insert({
          file_name: embedding.fileName,
          chunk_index: embedding.chunkIndex,
          text: embedding.text,
          embedding: embedding.embedding,
        });

      if (error) {
        throw new Error(`Supabase error: ${error.message}`);
      }

      return; // Success
    } catch (error: unknown) {
      lastError = error instanceof Error ? error : new Error(String(error));
      
      if (attempt === retries) {
        throw new Error(
          `Failed to store embedding after ${retries} attempts: ${lastError.message}`
        );
      }

      // Exponential backoff
      const delay = Math.min(1000 * Math.pow(2, attempt - 1), 10000);
      console.warn(
        `Attempt ${attempt} failed for chunk ${embedding.chunkIndex} of ${embedding.fileName}. Retrying in ${delay}ms...`
      );
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }

  throw lastError || new Error('Unknown error storing embedding');
}

/**
 * Store multiple embeddings in batch (more efficient)
 */
export async function storeEmbeddingsBatch(
  embeddings: EmbeddingToStore[],
  batchSize: number = DEFAULT_PROCESS_OPTIONS.batchSize
): Promise<void> {
  for (let i = 0; i < embeddings.length; i += batchSize) {
    const batch = embeddings.slice(i, i + batchSize);
    
    try {
      const { error } = await supabase
        .from('document_embeddings')
        .insert(
          batch.map(({ fileName, chunkIndex, text, embedding }) => ({
            file_name: fileName,
            chunk_index: chunkIndex,
            text: text,
            embedding: embedding,
          }))
        );

      if (error) {
        throw new Error(`Batch insert error: ${error.message}`);
      }

      console.log(`Stored batch ${Math.floor(i / batchSize) + 1} (${batch.length} embeddings)`);
      
      // Small delay between batches to avoid rate limiting
      if (i + batchSize < embeddings.length) {
        await new Promise(resolve => setTimeout(resolve, 100));
      }
    } catch (error: unknown) {
      // If batch fails, try storing individually
      console.warn(`Batch insert failed, storing individually...`);
      for (const item of batch) {
        await storeEmbedding(item);
      }
    }
  }
}
