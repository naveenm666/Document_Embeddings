/**
 * Check if text is a header, footer, pagination artifact, or margin content
 * Returns true if the text should be EXCLUDED from highlighting
 */
export function isStructuralElement(line: string): boolean {
  const t = line.trim();
  if (!t || t.length === 0) return true;

  if (/^\d+$/.test(t)) return true;

  if (/^[ivxlcdm]+$/i.test(t) && t.length <= 5) return true;

  if (/^\d+\.\d+(\.\d+)*\s*$/.test(t)) return true;

  if (t.length < 10 && !/[.!?]/.test(t) && !/\d/.test(t)) return true;

  return false;
}

export function isSectionHeading(line: string): boolean {
  const t = line.trim();
  if (!t || t.length < 5) return false;

  if (/^\d+\.\d+\s+[A-Z]/.test(t)) return true;

  if (/^[A-Z][A-Za-z\s]{10,}$/.test(t) && !isStructuralElement(t)) {
    return true;
  }

  return false;
}

/**
 * Extract content flow from chunk for highlighting.
 * INCLUDES: narrative body text, section headings, preformatted code blocks
 * EXCLUDES: headers, footers, margins, pagination artifacts
 * Uses ORIGINAL content (not normalized) so it matches the document text.
 */
export function extractHighlightedText(content: string): string[] {
  if (!content) return [];

  const lines = content.split(/\n+/);
  const highlights: string[] = [];

  for (const line of lines) {
    const trimmed = line.trim();

    if (!trimmed) continue;

    if (isStructuralElement(trimmed)) continue;

    if (isSectionHeading(trimmed)) {
      highlights.push(trimmed);
      continue;
    }

    if (trimmed.length >= 20) {
      const hasPunctuation = /[.!?]/.test(trimmed);
      const hasLowercase = /[a-z]/.test(trimmed);

      if (hasPunctuation || hasLowercase) {
        highlights.push(trimmed);
      }
    }
  }

  return Array.from(new Set(highlights)).slice(0, 15);
}
