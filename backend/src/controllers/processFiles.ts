import fs from 'fs';
import path from 'path';
import { supabase } from '../config/supabase';
import { loadDocument } from '../utils/documentLoader';
import { splitDocuments } from '../utils/textSplitter';
import { createEmbeddings } from '../utils/embeddings';

/**
 * Store embedding in Supabase database with retry logic
 */
async function storeEmbedding(
  fileName: string,
  chunkIndex: number,
  text: string,
  embedding: number[],
  retries: number = 3
): Promise<void> {
  let lastError: Error | null = null;

  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const { error } = await supabase
        .from('document_embeddings')
        .insert({
          file_name: fileName,
          chunk_index: chunkIndex,
          text: text,
          embedding: embedding,
        });

      if (error) {
        throw new Error(`Supabase error: ${error.message}`);
      }

      // Success - return early
      return;
    } catch (error: any) {
      lastError = error instanceof Error ? error : new Error(String(error));
      
      // If it's the last attempt, throw the error
      if (attempt === retries) {
        throw new Error(
          `Failed to store embedding after ${retries} attempts: ${lastError.message}`
        );
      }

      // Wait before retrying (exponential backoff)
      const delay = Math.min(1000 * Math.pow(2, attempt - 1), 10000);
      console.warn(
        `Attempt ${attempt} failed for chunk ${chunkIndex} of ${fileName}. Retrying in ${delay}ms...`
      );
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }

  // This should never be reached, but TypeScript needs it
  throw lastError || new Error('Unknown error storing embedding');
}

/**
 * Store multiple embeddings in batch (more efficient)
 */
async function storeEmbeddingsBatch(
  embeddings: Array<{
    fileName: string;
    chunkIndex: number;
    text: string;
    embedding: number[];
  }>,
  batchSize: number = 10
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
    } catch (error: any) {
      // If batch fails, try storing individually
      console.warn(`Batch insert failed, storing individually...`);
      for (const item of batch) {
        await storeEmbedding(
          item.fileName,
          item.chunkIndex,
          item.text,
          item.embedding
        );
      }
    }
  }
}

/**
 * Main function to process files from local directory or file
 */
export async function processFiles(urlOrDirectory: string) {
  try {
    const stats = fs.statSync(urlOrDirectory);

    if (stats.isFile()) {
      // Handle local file
      console.log(`Processing local file: ${urlOrDirectory}`);
      const fileName = path.basename(urlOrDirectory);

      // Load document based on file type
      const docs = await loadDocument(urlOrDirectory);

      // Split documents into chunks
      const splits = await splitDocuments(docs);
      console.log(`Split into ${splits.length} chunks`);
       
      // Create embeddings first
      const embeddingsToStore = [];
      for (let i = 0; i < splits.length; i++) {
        const chunkText = splits[i].pageContent;
        console.log(`Creating embedding ${i + 1}/${splits.length}...`);
        const embedding = await createEmbeddings(chunkText);
        embeddingsToStore.push({
          fileName,
          chunkIndex: i,
          text: chunkText,
          embedding,
        });
      }

      // Store embeddings in batches
      console.log(`Storing ${embeddingsToStore.length} embeddings...`);
      await storeEmbeddingsBatch(embeddingsToStore);

      console.log(`${fileName} processed and stored successfully`);
    } else if (stats.isDirectory()) {
      // Handle directory
      console.log(`Processing directory: ${urlOrDirectory}`);
      const files = fs.readdirSync(urlOrDirectory);

      for (const file of files) {
        const filePath = path.join(urlOrDirectory, file);
        const fileStats = fs.statSync(filePath);

        if (fileStats.isFile()) {
          console.log(`Processing file: ${file}`);

          try {
            // Load document
            const docs = await loadDocument(filePath);

            // Split documents into chunks
            const splits = await splitDocuments(docs);
            console.log(`Split ${file} into ${splits.length} chunks`);

            // Create embeddings first
            const embeddingsToStore = [];
            for (let i = 0; i < splits.length; i++) {
              const chunkText = splits[i].pageContent;
              console.log(`Creating embedding ${i + 1}/${splits.length} for ${file}...`);
              const embedding = await createEmbeddings(chunkText);
              embeddingsToStore.push({
                fileName: file,
                chunkIndex: i,
                text: chunkText,
                embedding,
              });
            }

            // Store embeddings in batches
            console.log(`Storing ${embeddingsToStore.length} embeddings for ${file}...`);
            await storeEmbeddingsBatch(embeddingsToStore);

            console.log(`${file} processed and stored successfully`);
          } catch (error) {
            console.error(`Error processing file ${file}:`, error);
            // Continue with next file
          }
        }
      }
    } else {
      throw new Error(`Path is neither a file nor a directory: ${urlOrDirectory}`);
    }
  } catch (error) {
    console.error('Error processing documents:', error);
    throw error;
  }
}

