import { createEmbeddings } from '../utils/embeddings';
import { findSemanticMatches } from '../services/semanticSearch';
import { generateLLMResponseWithCitations } from '../services/llmService';
import { getSupabaseUrl } from '../services/supabaseStorage';
import { extractHighlightedText } from '../utils/textFilter';
import { SemanticMatch, FormattedMatch, Source, QueryResponse } from '../types/query';

/**
 * Format semantic matches for LLM context
 */
function formatMatchesForContext(matches: SemanticMatch[]): FormattedMatch[] {
  return matches.map((match) => ({
    similarity: match.similarity,
    similarityPercentage: `${(match.similarity * 100).toFixed(2)}%`,
    file_name: match.file_name,
    chunk_index: match.chunk_index,
    content: match.content,
  }));
}

/**
 * Build context string from formatted matches
 */
function buildContext(formattedMatches: FormattedMatch[]): string {
  return formattedMatches
    .map(
      (match, index) =>
        `[Source ${index + 1}: ${match.file_name}]\n${match.content}`
    )
    .join('\n\n---\n\n');
}

/**
 * Build sources array with URLs and highlighted text
 */
async function buildSources(
  semanticMatches: SemanticMatch[],
  usedSourceIndices: number[]
): Promise<Source[]> {
  const urlCache = new Map<string, string | null>();
  
  return Promise.all(
    usedSourceIndices
      .filter((index) => index >= 0 && index < semanticMatches.length)
      .map(async (index) => {
        const match = semanticMatches[index];
        
        // Get Supabase URL (with caching)
        let supabaseUrl = urlCache.get(match.file_name);
        if (supabaseUrl === undefined) {
          supabaseUrl = await getSupabaseUrl(match.file_name);
          urlCache.set(match.file_name, supabaseUrl);
        }
        
        // Extract key sentences from this chunk to highlight in the document
        const highlighted_text = extractHighlightedText(match.content);

        return {
          file_name: match.file_name,
          similarity: match.similarity,
          similarity_percentage: `${(match.similarity * 100).toFixed(2)}%`,
          chunk_index: match.chunk_index,
          chunk_id: match.id,
          title: match.file_name,
          supabase_url: supabaseUrl,
          content: match.content,
          highlighted_text,
        };
      })
  );
}

/**
 * Process a user query and return JSON response with sources
 */
export async function processQuery(query: string, res: any): Promise<void> {
  try {
    // Create query embedding
    const queryEmbedding = await createEmbeddings(query);

    // Find semantic matches
    const semanticMatches = await findSemanticMatches(queryEmbedding, 10, 0.4);

    if (semanticMatches.length === 0) {
      const response: QueryResponse = {
        success: false,
        message: 'No relevant information found in the knowledge base.',
        response: null,
        sources: [],
      };
      return res.status(200).json(response);
    }

    // Use top matches for LLM context (limit to 6 for efficiency)
    const topMatches = semanticMatches.slice(0, 6);
    const formattedMatches = formatMatchesForContext(semanticMatches);
    const context = buildContext(formattedMatches);

    // Generate LLM response with citations
    const { response, usedSourceIndices } =
      await generateLLMResponseWithCitations(query, context, formattedMatches);

    // Build sources with URLs and highlighted text
    const sources = await buildSources(semanticMatches, usedSourceIndices);

    const responseData: QueryResponse = {
      success: true,
      message: 'Query processed successfully',
      response,
      sources,
    };

    res.status(200).json(responseData);
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : 'An error occurred while processing your query';
    console.error('Error in processQuery:', error);
    
    const errorResponse: QueryResponse = {
      success: false,
      message: errorMessage,
      response: null,
      sources: [],
    };
    
    res.status(500).json(errorResponse);
  }
}
