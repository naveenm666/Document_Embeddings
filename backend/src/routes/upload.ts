import express from 'express';
import multer from 'multer';
import fs from 'fs';
import path from 'path';
import { processFiles } from '../controllers/processFiles';
import { supabase } from '../config/supabase';

const router = express.Router();

// Setup multer for file uploads
const upload = multer({ storage: multer.memoryStorage() });

// Ensure the uploads directory exists (for permanent storage)
const uploadsDir = path.resolve(__dirname, '../../uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// Ensure the temporary directory exists
const tempDir = path.resolve(__dirname, '../../tmp');
if (!fs.existsSync(tempDir)) {
  fs.mkdirSync(tempDir, { recursive: true });
}

router.post('/upload', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'No file uploaded' });
    }

    const fileBuffer = req.file.buffer;
    const fileName = req.file.originalname;

    // Save the file temporarily for processing
    const tempFilePath = path.join(tempDir, fileName);
    fs.writeFileSync(tempFilePath, fileBuffer);

    // Process the file (creates embeddings)
    await processFiles(tempFilePath);

    // Upload file to Supabase Storage
    let fileUrl: string | null = null;
    try {
      const sanitizedFileName = fileName.replace(/[^a-zA-Z0-9.-]/g, '_');
      const timestamp = Date.now();
      const storagePath = `documents/${timestamp}_${sanitizedFileName}`;
      
      const { data, error } = await supabase.storage
        .from('documents')
        .upload(storagePath, fileBuffer, {
          contentType: req.file.mimetype,
          upsert: false,
        });

      if (error) {
        console.warn('Failed to upload to Supabase Storage:', error.message);
      } else {
        // Get public URL
        const { data: urlData } = supabase.storage
          .from('documents')
          .getPublicUrl(storagePath);
        fileUrl = urlData.publicUrl;
      }
    } catch (storageError: any) {
      console.warn('Supabase Storage error:', storageError.message);
      // Continue with local storage as fallback
    }

    // Save the file permanently for later viewing (fallback)
    const permanentFilePath = path.join(uploadsDir, fileName);
    fs.writeFileSync(permanentFilePath, fileBuffer);

    // Remove the temporary file
    fs.unlinkSync(tempFilePath);

    res.status(200).json({ 
      message: 'File uploaded and processed successfully',
      fileUrl: fileUrl || null
    });
  } catch (error: any) {
    console.error('Error processing file:', error);
    
    // Clean up temp file if it exists
    if (req.file) {
      const tempFilePath = path.join(tempDir, req.file.originalname);
      if (fs.existsSync(tempFilePath)) {
        fs.unlinkSync(tempFilePath);
      }
    }

    res.status(500).json({ 
      message: 'Internal server error',
      error: error.message 
    });
  }
});

export default router;

