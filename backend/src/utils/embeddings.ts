import { Mistral } from '@mistralai/mistralai';
import { ollama } from 'ollama-ai-provider';
import { embed } from 'ai';
import dotenv from 'dotenv';
dotenv.config();

// Initialize Mistral AI client
export const mistral = new Mistral({
  apiKey: process.env.MISTRAL_API_KEY,
});

const EMBEDDING_PROVIDER = (process.env.EMBEDDING_PROVIDER || 'ollama').toLowerCase();
const OLLAMA_MODEL = process.env.OLLAMA_EMBEDDING_MODEL || 'nomic-embed-text';

async function createOllamaEmbeddings(text: string): Promise<number[]> {
  console.log(`Creating embeddings using Ollama with model: ${OLLAMA_MODEL}`);
  try {
    const response = await embed({
      model: ollama.textEmbeddingModel(OLLAMA_MODEL),
      value: text,
    });
    return response.embedding as number[];
  } catch (error: any) {
    const errorMessage = error.message || String(error);
    if (errorMessage.includes('Not Found') || errorMessage.includes('404')) {
      throw new Error(
        `Ollama model "${OLLAMA_MODEL}" not found. ` +
        `Please ensure:\n` +
        `1. Ollama is running (check with: ollama serve)\n` +
        `2. The model is installed (run: ollama pull ${OLLAMA_MODEL})\n` +
        `3. Ollama is accessible at http://localhost:11434`
      );
    }
    throw new Error(`Ollama error: ${errorMessage}. Make sure Ollama is running and the model ${OLLAMA_MODEL} is available.`);
  }
}

async function createMistralEmbeddings(text: string): Promise<number[]> {
  if (!process.env.MISTRAL_API_KEY) {
    throw new Error('MISTRAL_API_KEY environment variable is not set');
  }

  const response = await mistral.embeddings.create({
    model: 'mistral-embed',
    inputs: [text],
  });
  
  if (!response.data || response.data.length === 0 || !response.data[0].embedding) {
    throw new Error('No embedding data returned from Mistral AI');
  }
  
  return response.data[0].embedding;
}

/**
 * Create embeddings using the configured provider (Mistral AI or Ollama)
 * @param text - The text to embed
 * @returns Promise<number[]> - The embedding vector
 */
export async function createEmbeddings(text: string): Promise<number[]> {
  switch (EMBEDDING_PROVIDER) {
    case 'mistral':
      return await createMistralEmbeddings(text);
    case 'ollama':
    default:
      return await createOllamaEmbeddings(text);
  }
}

