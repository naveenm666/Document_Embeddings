import { mistral } from '../utils/embeddings';
import { LLMResponse } from '../types/query';

interface FormattedMatch {
  file_name: string;
  content: string;
}

/**
 * Generate LLM response with citations
 */
export async function generateLLMResponseWithCitations(
  query: string,
  context: string,
  formattedMatches: FormattedMatch[]
): Promise<LLMResponse> {
  if (!process.env.MISTRAL_API_KEY?.trim()) {
    throw new Error(
      'MISTRAL_API_KEY environment variable is not set or is empty'
    );
  }

  const systemPrompt = `
  You are a retrieval-augmented AI assistant.
  
  You MUST answer using ONLY the provided context retrieved from the database.
  You may extract, combine, or lightly rephrase information ONLY if it is explicitly present in the context.
  Do NOT introduce any new facts or external knowledge.
  
  ANSWERING RULES:
  - Base every answer strictly on the provided context
  - You may combine information from multiple context chunks
  - Format the response as numbered or bulleted points
  - Each point must be 1–2 sentences
  - Each point MUST end with a citation in [Source X] format
  - Do NOT mention file names, document titles, URLs, or paths
  - Do NOT use markdown links
  - Do NOT repeat the same information
  
  FAILURE RULE:
  - Only respond with:
    "The provided context does not contain sufficient information to answer this question."
    if the context clearly does NOT contain relevant information.
  `;  

  const userPrompt = `
  Context retrieved from the database:
  ${context}
  
  Question:
  ${query}
  
  Instructions:
  - Extract the answer directly from the context
  - Combine relevant information if it appears across multiple context sections
  - Cite each statement using [Source X] format
  `;
  
  try {
    const model = process.env.MISTRAL_MODEL || 'mistral-small-latest';
    const stream = await mistral.chat.stream({
      model,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      temperature: 0.2,
      maxTokens: 600,
    });

    let fullResponse = '';
    for await (const event of stream) {
      const streamText = event.data?.choices?.[0]?.delta;
      if (streamText?.content) {
        if (typeof streamText.content === 'string') {
          fullResponse += streamText.content;
        } else if (Array.isArray(streamText.content)) {
          fullResponse += streamText.content
            .map((c) => (typeof c === 'string' ? c : (c as any).text || ''))
            .join('');
        }
      }
    }

    // Extract source indices from response
    const sourcePattern = /\[Source\s+(\d+)\]/gi;
    const foundIndices = new Set<number>();
    let match;
    while ((match = sourcePattern.exec(fullResponse)) !== null) {
      const index = parseInt(match[1], 10) - 1;
      if (index >= 0 && index < formattedMatches.length) {
        foundIndices.add(index);
      }
    }

    if (foundIndices.size === 0 && formattedMatches.length > 0) {
      // Use top 3 matches as fallback
      const fallbackCount = Math.min(3, formattedMatches.length);
      for (let i = 0; i < fallbackCount; i++) {
        foundIndices.add(i);
      }
    }

    const cleanedResponse = fullResponse
      .replace(/\[Source\s+\d+\]/gi, '')
      .replace(/\s{2,}/g, ' ')
      .trim();

    return {
      response: cleanedResponse,
      usedSourceIndices: Array.from(foundIndices).sort((a, b) => a - b),
    };
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    console.error('Error generating response:', error);
    throw new Error(`Failed to generate response: ${errorMessage}`);
  }
}
