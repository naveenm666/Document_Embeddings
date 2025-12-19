/**
 * Parse embedding from Supabase vector type
 * Handles various formats: arrays, JSON strings, or bracket-delimited strings
 */
export function parseEmbedding(embedding: unknown): number[] {
  if (Array.isArray(embedding)) {
    return embedding.map((val) => Number(val));
  }

  if (typeof embedding === 'string') {
    const cleaned = embedding.trim();
    
    // Try parsing as JSON first
    try {
      const parsed = JSON.parse(cleaned);
      if (Array.isArray(parsed)) {
        return parsed.map((val) => Number(val));
      }
    } catch {
      // If JSON parsing fails, try bracket-delimited format
      if (cleaned.startsWith('[') && cleaned.endsWith(']')) {
        return cleaned
          .slice(1, -1)
          .split(',')
          .map((val) => {
            const num = Number(val.trim());
            if (isNaN(num)) {
              throw new Error(`Invalid number in embedding: ${val}`);
            }
            return num;
          });
      }
    }
  }

  throw new Error(`Unable to parse embedding: ${typeof embedding}`);
}
