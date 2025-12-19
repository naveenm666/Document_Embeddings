import fs from 'fs';
import path from 'path';
import { loadDocument } from '../utils/documentLoader';
import { splitDocuments } from '../utils/textSplitter';
import { createEmbeddings } from '../utils/embeddings';
import { normalizeForEmbedding } from '../utils/normalizeForEmbeddings';
import { storeEmbeddingsBatch } from '../services/embeddingStorage';
import { EmbeddingToStore, ProcessFileOptions, DEFAULT_PROCESS_OPTIONS } from '../types/processFiles';

/**
 * Process a single file: load, split, create embeddings, and store them
 */
async function processSingleFile(
  filePath: string,
  options: Required<ProcessFileOptions>
): Promise<void> {
  const fileName = path.basename(filePath);
  console.log(`Processing file: ${fileName}`);

  // Load document based on file type
  const docs = await loadDocument(filePath);

  // Split documents into chunks
  const splits = await splitDocuments(docs);
  console.log(`Split ${fileName} into ${splits.length} chunks`);

  // Create embeddings with rate limiting
  const embeddingsToStore: EmbeddingToStore[] = [];
  
  for (let i = 0; i < splits.length; i++) {
    const originalText = splits[i].pageContent;
    const normalizedText = normalizeForEmbedding(originalText);
    
    // Skip empty chunks after normalization
    if (!normalizedText || normalizedText.length < options.minChunkLength) {
      console.log(`Skipping empty chunk ${i + 1}/${splits.length} for ${fileName}`);
      continue;
    }
    
    console.log(`Creating embedding ${i + 1}/${splits.length} for ${fileName}...`);
    const embedding = await createEmbeddings(normalizedText);
    
    embeddingsToStore.push({
      fileName,
      chunkIndex: i,
      text: originalText, // Store original text for highlighting
      embedding,
    });
    
    // Small delay between embeddings to prevent rate limiting
    if (i < splits.length - 1) {
      await new Promise(resolve => setTimeout(resolve, options.embeddingDelay));
    }
  }

  // Store embeddings in batches
  if (embeddingsToStore.length > 0) {
    console.log(`Storing ${embeddingsToStore.length} embeddings for ${fileName}...`);
    await storeEmbeddingsBatch(embeddingsToStore, options.batchSize);
    console.log(`${fileName} processed and stored successfully`);
  } else {
    console.warn(`No valid embeddings to store for ${fileName}`);
  }
}

/**
 * Process all files in a directory
 */
async function processDirectory(
  directoryPath: string,
  options: Required<ProcessFileOptions>
): Promise<void> {
  console.log(`Processing directory: ${directoryPath}`);
  const files = fs.readdirSync(directoryPath);

  for (const file of files) {
    const filePath = path.join(directoryPath, file);
    const fileStats = fs.statSync(filePath);

    if (fileStats.isFile()) {
      try {
        await processSingleFile(filePath, options);
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        console.error(`Error processing file ${file}:`, errorMessage);
        // Continue with next file
      }
    }
  }
}

/**
 * Main function to process files from local directory or file
 */
export async function processFiles(
  urlOrDirectory: string,
  options: ProcessFileOptions = {}
): Promise<void> {
  const mergedOptions: Required<ProcessFileOptions> = {
    ...DEFAULT_PROCESS_OPTIONS,
    ...options,
  };

  try {
    const stats = fs.statSync(urlOrDirectory);

    if (stats.isFile()) {
      await processSingleFile(urlOrDirectory, mergedOptions);
    } else if (stats.isDirectory()) {
      await processDirectory(urlOrDirectory, mergedOptions);
    } else {
      throw new Error(`Path is neither a file nor a directory: ${urlOrDirectory}`);
    }
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    console.error('Error processing documents:', errorMessage);
    throw error;
  }
}
