export function normalizeForEmbedding(text: string): string {
    let t = text;
  
    // Remove standalone version numbers (e.g., "3.7.0\n" at start of lines)
    t = t.replace(/^\d+(\.\d+)+\s*\n/gm, "");
    
    // Remove "Python Tutorial, Release 3.7.0" style headers
    t = t.replace(/^[A-Z][^.!?\n]*,\s*(Release|Version|Edition)\s*[\d.]+\s*\n?/gim, "");
    
    // Remove chapter/section headers
    t = t.replace(/^(Chapter|Section|Part|Module)\s*\d+(\.\d+)?[:\s]*.*/gim, "");
  
    // Remove page numbers (various formats)
    t = t.replace(/Page\s*\d+/gi, "");
    t = t.replace(/^\d+\s*$/gm, ""); // Standalone page numbers on their own line
    t = t.replace(/\n\d+\s*\n/g, "\n"); // Page numbers between newlines
  
    // Remove footers and copyright
    t = t.replace(/©.*$/gim, "");
    t = t.replace(/\(continues on next page\)/gi, "");
    t = t.replace(/\(continued from previous page\)/gi, "");
  
    // Fix hyphenated line breaks
    t = t.replace(/(\w+)-\n(\w+)/g, "$1$2");
  
    // Remove decorative lines
    t = t.replace(/^[=\-\*]{3,}$/gm, "");
  
    // Remove bullet symbols
    t = t.replace(/^[•–*]\s*/gm, "");
  
    // Normalize whitespace
    t = t.replace(/\s+/g, " ").trim();
  
    return t;
  }
  