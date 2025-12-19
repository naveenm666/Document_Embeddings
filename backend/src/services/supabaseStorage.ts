import { supabase } from '../config/supabase';

/**
 * Sanitize filename for storage (same logic as upload.ts)
 */
export function sanitizeFileName(fileName: string): string {
  return fileName.replace(/[^a-zA-Z0-9.-]/g, '_');
}

/**
 * Get Supabase public URL for a file
 */
export async function getSupabaseUrl(fileName: string): Promise<string | null> {
  try {
    const { data: files } = await supabase.storage
      .from('documents')
      .list('documents', { limit: 1000 });

    if (!files?.length) return null;

    const sanitizedDbFileName = sanitizeFileName(fileName);

    const matchingFile = files.find((f) => {
      // Extract the filename from storage path (remove timestamp prefix)
      const firstUnderscoreIndex = f.name.indexOf('_');
      if (firstUnderscoreIndex === -1) return false;

      const storedSanitizedFileName = f.name.substring(firstUnderscoreIndex + 1);
      return storedSanitizedFileName === sanitizedDbFileName;
    });

    if (!matchingFile) return null;

    const { data: urlData } = supabase.storage
      .from('documents')
      .getPublicUrl(`documents/${matchingFile.name}`);

    return urlData.publicUrl;
  } catch {
    return null;
  }
}
