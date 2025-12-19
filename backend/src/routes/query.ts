import express from 'express';
import { processQuery } from '../controllers/queryProcessor';
import multer from 'multer';
import { highlightPDF } from '../utils/pdf_highlight';
import { convertDocxToPdf } from '../utils/docxToPdf';

const router = express.Router();
const upload = multer();

router.post('/query', async (req, res) => {
  try {
    const { query } = req.body;

    if (!query) {
      return res.status(400).json({ 
        success: false,
        message: 'Query is required',
        response: null,
        sources: []
      });
    }

    await processQuery(query, res);

  } catch (error: any) {
    console.error('Error processing query:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Internal server error',
      response: null,
      sources: []
    });
  }
});

 
router.post("/highlight", upload.single("pdf"), async (req, res) => {
  try {
    let buffer = req.file.buffer;
    const fileName = req.file.originalname || '';
    const fileExt = fileName.toLowerCase().split('.').pop();
    
    // If DOCX file, convert to PDF first
    if (fileExt === 'docx') {
      buffer = await convertDocxToPdf(buffer);
    }
    
    // Accept text as JSON array or single string
    let texts: string[] = [];
    try {
      texts = JSON.parse(req.body.text);
    } catch {
      texts = [req.body.text || ''];
    }
    texts = texts.filter(t => t && t.trim().length > 0);

    if (texts.length === 0) {
      return res.json({ pdf: buffer.toString("base64"), highlights: [] });
    }

    const { pdf, highlights, textIndexToPage } = await highlightPDF(buffer, texts);
    return res.json({ pdf, highlights, textIndexToPage: textIndexToPage });
  } catch (error: any) {
    console.error('Error highlighting document:', error);
    return res.status(500).json({ message: error.message || 'Internal server error', textIndexToPage: null });
  }
});
export default router;

