import { RecursiveCharacterTextSplitter } from 'langchain/text_splitter';

export async function splitDocuments(docs: any[]): Promise<any[]> {
  const textSplitter = new RecursiveCharacterTextSplitter({
    chunkSize: 1536, // Size of each chunk
    chunkOverlap: 200, // Overlap between chunks
  });
  return await textSplitter.splitDocuments(docs);
}

