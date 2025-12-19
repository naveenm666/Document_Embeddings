/**
 * Convert DOCX file buffer to PDF buffer
 * Uses docx-pdf-converter package for DOCX to PDF conversion
 * This package works entirely in Node.js using Mammoth and Puppeteer
 */
export async function convertDocxToPdf(docxBuffer: Buffer): Promise<Buffer> {
  try {
    // Use require to avoid TypeScript import issues
    const { convertDocxToPdf: convertDocx } = require('docx-pdf-converter');
    
    // Convert DOCX buffer directly to PDF buffer
    // Function signature: convertDocxToPdf(fileBuffer, originalFilename, options, formatOptions)
    const result = await convertDocx(
      docxBuffer, 
      'document.docx', 
      { returnType: 'buffer' },
      {}
    );

    // Check if result has buffer property
    if (!result || !result.buffer) {
      throw new Error('Conversion did not return a valid PDF buffer');
    }

    // Convert ArrayBuffer to Buffer if needed
    const pdfBuffer = Buffer.isBuffer(result.buffer) 
      ? result.buffer 
      : Buffer.from(result.buffer as ArrayBuffer);

    return pdfBuffer;
  } catch (error: any) {
    console.error('Error converting DOCX to PDF:', error);
    throw new Error(`Failed to convert DOCX to PDF: ${error.message}`);
  }
}
