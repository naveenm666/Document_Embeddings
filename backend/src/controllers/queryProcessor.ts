import { supabase } from "../config/supabase";
import { createEmbeddings, mistral } from "../utils/embeddings";
import { createMistral } from "@ai-sdk/mistral";
import { streamText } from "ai";
import dotenv from "dotenv";

dotenv.config();

// Initialize Mistral provider for LLM
if (!process.env.MISTRAL_API_KEY) {
  console.warn("Warning: MISTRAL_API_KEY is not set in environment variables");
}

const mistralProvider = createMistral({
  apiKey: process.env.MISTRAL_API_KEY || "",
});

interface SemanticMatch {
  id: number;
  similarity: number;
  content: string;
  file_name: string;
  chunk_index: number;
}


/**
 * Parse embedding from Supabase vector type
 */
function parseEmbedding(embedding: any): number[] {
  if (Array.isArray(embedding)) {
    return embedding.map((val) => Number(val));
  }
  
  if (typeof embedding === 'string') {
    const cleaned = embedding.trim();
    try {
      const parsed = JSON.parse(cleaned);
      if (Array.isArray(parsed)) {
        return parsed.map((val) => Number(val));
      }
    } catch (e) {
      if (cleaned.startsWith('[') && cleaned.endsWith(']')) {
        const values = cleaned.slice(1, -1).split(',');
        return values.map((val) => {
          const num = Number(val.trim());
          if (isNaN(num)) {
            throw new Error(`Invalid number in embedding: ${val}`);
          }
          return num;
        });
      }
    }
  }
  
  throw new Error(`Unable to parse embedding: ${typeof embedding}, value: ${String(embedding).substring(0, 100)}`);
}

/**
 * Calculate cosine similarity between two vectors
 */
function cosineSimilarity(vecA: number[], vecB: number[]): number {
  if (vecA.length !== vecB.length) {
    throw new Error(
      `Vectors must be the same length for cosine similarity. ` +
      `Query embedding: ${vecA.length} dimensions, ` +
      `Stored embedding: ${vecB.length} dimensions.`
    );
  }

  const dotProduct = vecA.reduce((sum, a, i) => sum + a * vecB[i], 0);
  const magnitudeA = Math.sqrt(vecA.reduce((sum, a) => sum + a * a, 0));
  const magnitudeB = Math.sqrt(vecB.reduce((sum, b) => sum + b * b, 0));

  if (magnitudeA === 0 || magnitudeB === 0) {
    return 0;
  }

  return dotProduct / (magnitudeA * magnitudeB);
}

/**
 * Find semantic matches for a query with a similarity threshold
 */
export async function findSemanticMatches(
  queryEmbedding: number[],
  topK: number = 4,
  similarityThreshold: number = 0.3
): Promise<SemanticMatch[]> {
  const { data: allEmbeddings, error } = await supabase
    .from("document_embeddings")
    .select("id, text, file_name, chunk_index, embedding");

  if (error) {
    throw new Error(`Failed to fetch embeddings: ${error.message}`);
  }

  if (!allEmbeddings || allEmbeddings.length === 0) {
    return [];
  }

  const queryDim = queryEmbedding.length;
  const matches: SemanticMatch[] = allEmbeddings
    .map((embedding: any) => {
      try {
        const parsedEmbedding = parseEmbedding(embedding.embedding);
        
        if (!parsedEmbedding || parsedEmbedding.length !== queryDim) {
          return null;
        }

        const similarity = cosineSimilarity(queryEmbedding, parsedEmbedding);
        const content = embedding.text || '';
        
        if (!content) {
          return null;
        }
        
        return {
          id: embedding.id!,
          similarity,
          content: content,
          file_name: embedding.file_name || 'unknown',
          chunk_index: embedding.chunk_index || 0,
        };
      } catch (error: any) {
        console.warn(`Error processing embedding ID ${embedding.id}: ${error.message}`);
        return null;
      }
    })
    .filter((match): match is SemanticMatch => match !== null)
    .filter((match: SemanticMatch) => match.similarity >= similarityThreshold)
    .sort((a: SemanticMatch, b: SemanticMatch) => b.similarity - a.similarity)
    .slice(0, topK);

  return matches;
}


/**
 * Generate complete response using Mistral LLM with retrieved context
 */
export async function generateLLMResponse(
  query: string,
  context: string
): Promise<string> {
  if (!process.env.MISTRAL_API_KEY) {
    throw new Error("MISTRAL_API_KEY environment variable is not set");
  }

  if (process.env.MISTRAL_API_KEY.trim() === "") {
    throw new Error("MISTRAL_API_KEY is empty. Please set a valid API key.");
  }

  const systemPrompt = `You are a helpful AI assistant that answers questions based on the provided context from an enterprise knowledge base. 
Use only the information from the context to answer the question. If the context doesn't contain enough information to answer the question, 
say so clearly. Be concise, accurate, and helpful.`;

  const userPrompt = `Context from knowledge base:
${context}

Question: ${query}

Answer based on the context above:`;

  try {
    console.log(`Generating response using Mistral model: ${process.env.MISTRAL_MODEL || "mistral-small-latest"}`);
    
    // Use Mistral client directly for streaming to avoid AI SDK issues
    const stream = await mistral.chat.stream({
      model: process.env.MISTRAL_MODEL || "mistral-small-latest",
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt }
      ],
      temperature: 0.7,
      maxTokens: 1000,
    });

    // Collect all response chunks
    let fullResponse = '';
    // CompletionEvent structure: { data: CompletionChunk }
    // CompletionChunk has: { choices: Array<{ delta: { content?: string } }> }
    for await (const event of stream) {
      if (event.data?.choices && event.data.choices.length > 0) {
        const delta = event.data.choices[0]?.delta;
        if (delta?.content) {
          // content can be string or array, handle both
          if (typeof delta.content === 'string') {
            fullResponse += delta.content;
          } else if (Array.isArray(delta.content)) {
            // If it's an array, extract text from ContentChunk objects
            for (const chunk of delta.content) {
              if (typeof chunk === 'string') {
                fullResponse += chunk;
              } else if (chunk && typeof chunk === 'object' && 'text' in chunk) {
                fullResponse += chunk.text;
              }
            }
          }
        }
      }
    }
    
    return fullResponse;
  } catch (error: any) {
    console.error("Error generating streaming LLM response:", error);
    
    if (error.statusCode === 401) {
      throw new Error(
        `Mistral API authentication failed. Please check your MISTRAL_API_KEY in the .env file. ` +
        `The API key may be invalid, expired, or missing. Error: ${error.message}`
      );
    }
    
    throw new Error(`Failed to generate streaming response: ${error.message}`);
  }
}

/**
 * Process a user query and return JSON response
 */
export async function processQuery(query: string, res: any): Promise<void> {
  try {
    console.log(`Processing query: "${query}"`);
    const queryEmbedding = await createEmbeddings(query);

    const semanticMatches = await findSemanticMatches(queryEmbedding, 4, 0.3);

    if (semanticMatches.length === 0) {
      res.status(200).json({
        success: false,
        message: "I couldn't find any relevant information in the knowledge base to answer your question. Please try rephrasing your query or ensure documents have been uploaded.",
        response: null,
        sources: []
      });
      return;
    }

    const formattedMatches = semanticMatches.map((match) => ({
      similarity: match.similarity,
      similarityPercentage: `${(match.similarity * 100).toFixed(2)}%`,
      file_name: match.file_name || 'unknown',
      chunk_index: match.chunk_index || 0,
      content: match.content || '',
    }));

    // Build context for LLM
    const context = formattedMatches
      .map((match, index) => `[Source ${index + 1}: ${match.file_name}]\n${match.content}`)
      .join("\n\n---\n\n");

    // Generate complete response
    const response = await generateLLMResponse(query, context);

    // Send JSON response
    res.status(200).json({
      success: true,
      message: "Query processed successfully",
      response: response,
      sources: formattedMatches.map(m => ({
        file_name: m.file_name,
        chunk_index: m.chunk_index,
        similarity: m.similarity,
        similarityPercentage: m.similarityPercentage
      }))
    });

  } catch (error: any) {
    console.error('Error in processQuery:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'An error occurred while processing your query',
      response: null,
      sources: []
    });
  }
}
