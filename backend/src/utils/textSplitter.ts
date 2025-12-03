import { RecursiveCharacterTextSplitter } from 'langchain/text_splitter';

/**
 * Split documents into chunks for embedding
 * @param docs - Array of documents to split
 * @returns Promise with split documents
 */
export async function splitDocuments(docs: any[]): Promise<any[]> {
  const textSplitter = new RecursiveCharacterTextSplitter({
    chunkSize: 1536, // Size of each chunk
    chunkOverlap: 200, // Overlap between chunks
  });
  return await textSplitter.splitDocuments(docs);
}

