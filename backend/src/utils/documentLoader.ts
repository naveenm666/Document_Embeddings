import { PDFLoader } from '@langchain/community/document_loaders/fs/pdf';
import { DocxLoader } from '@langchain/community/document_loaders/fs/docx';
import { TextLoader } from 'langchain/document_loaders/fs/text';
import path from 'path';

/**
 * Load document content based on file type
 * @param filePath - Path to the document file
 * @returns Promise with loaded documents
 */
export async function loadDocument(filePath: string) {
  const extension = path.extname(filePath).toLowerCase();
  let loader;

  switch (extension) {
    case '.pdf':
      loader = new PDFLoader(filePath);
      break;
    case '.docx':
      loader = new DocxLoader(filePath);
      break;
    case '.txt':
      loader = new TextLoader(filePath);
      break;
    default:
      throw new Error(`Unsupported file type: ${extension}`);
  }

  return await loader.load();
}

