import { supabase } from '../config/supabase';
import { parseEmbedding } from '../utils/embeddingParser';
import { cosineSimilarity } from '../utils/similarity';
import { SemanticMatch } from '../types/query';

/**
 * Find semantic matches for a query with a similarity threshold
 */
export async function findSemanticMatches(
  queryEmbedding: number[],
  topK: number = 10,
  similarityThreshold: number = 0.4
): Promise<SemanticMatch[]> {
  const { data: allEmbeddings, error } = await supabase
    .from('document_embeddings')
    .select('id, text, file_name, chunk_index, embedding');

  if (error) {
    throw new Error(`Failed to fetch embeddings: ${error.message}`);
  }
  
  if (!allEmbeddings?.length) {
    return [];
  }

  const queryDim = queryEmbedding.length;
  
  return allEmbeddings
    .map((embedding: any) => {
      try {
        const parsedEmbedding = parseEmbedding(embedding.embedding);
        if (parsedEmbedding.length !== queryDim || !embedding.text) {
          return null;
        }

        return {
          id: embedding.id!,
          similarity: cosineSimilarity(queryEmbedding, parsedEmbedding),
          content: embedding.text,
          file_name: embedding.file_name || 'unknown',
          chunk_index: embedding.chunk_index || 0,
        };
      } catch (error: unknown) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        console.warn(
          `Error processing embedding ID ${embedding.id}: ${errorMessage}`
        );
        return null;
      }
    })
    .filter(
      (match): match is SemanticMatch =>
        match !== null && match.similarity >= similarityThreshold
    )
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, topK);
}
