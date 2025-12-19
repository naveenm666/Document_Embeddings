const pdfjsLib = require("pdfjs-dist/legacy/build/pdf.js");

function toUint8Array(buffer: Buffer) {
  return new Uint8Array(buffer);
}

export async function highlightPDF(buffer: Buffer, text: string | string[]) {
  // Accept either a single string or array of strings
  const searchTexts = Array.isArray(text)
    ? text.map((t) => t.toLowerCase().trim()).filter((t) => t.length > 0)
    : [text.toLowerCase().trim()].filter((t) => t.length > 0);

  const uint8 = toUint8Array(buffer);
  const loadingTask = pdfjsLib.getDocument({ data: uint8 });
  const pdf = await loadingTask.promise;

  // --- 1. Build Global Normalized Text & Character Mapping ---

  let fullNormalizedText = "";

  // charMapping[i] = { pageIndex, itemIndex, charIndexInItem }
  const charMapping = [];

  // Store all items for later lookup: allItems[pageIndex][itemIndex]
  const allItems = [];

  for (let pageNo = 1; pageNo <= pdf.numPages; pageNo++) {
    const page = await pdf.getPage(pageNo);
    const textContent = await page.getTextContent();
    const viewport = page.getViewport({ scale: 1.0 });
    const pageHeight = viewport.height;
    const pageWidth = viewport.width;

    // Define margin regions (typical header/footer areas)
    // Headers typically in top 10% of page, footers in bottom 10%
    const headerThreshold = pageHeight * 0.1; // Top 10%
    const footerThreshold = pageHeight * 0.9; // Bottom 10%
    // Margins typically in outer 5% of page width
    const leftMarginThreshold = pageWidth * 0.05; // Left 5%
    const rightMarginThreshold = pageWidth * 0.95; // Right 5%

    const pageItems = textContent.items;
    allItems[pageNo] = pageItems;

    for (let itemIdx = 0; itemIdx < pageItems.length; itemIdx++) {
      const item = pageItems[itemIdx];
      const str = item.str; // Original string in the PDF item

      // Skip empty items
      if (!str) continue;

      // Get text position from transform matrix [a, b, c, d, x, y]
      // y coordinate is transform[5] (bottom-left Y in PDF coordinate system)
      const tx = item.transform[4]; // x coordinate
      const ty = item.transform[5]; // y coordinate (bottom of text)
      const textTop = ty + (item.height || 10); // Top of text

      // EXCLUDE: Text in header region (top 10% of page)
      if (textTop < headerThreshold) continue;

      // EXCLUDE: Text in footer region (bottom 10% of page)
      if (ty > footerThreshold) continue;

      // EXCLUDE: Text in left margin (left 5% of page) - often page numbers
      if (tx < leftMarginThreshold) {
        // But allow if it's not just a number (page numbers are typically just digits)
        if (/^\d+$/.test(str.trim()) || /^[ivxlcdm]+$/i.test(str.trim())) {
          continue; // Skip page numbers in margin
        }
      }

      // EXCLUDE: Text in right margin (right 5% of page) - often running headers
      if (tx > rightMarginThreshold) {
        // Skip if it looks like a running header (short, no punctuation)
        const trimmed = str.trim();
        if (trimmed.length < 60 && !/[.!?]/.test(trimmed)) {
          continue;
        }
      }

      // Process each character
      for (let charIdx = 0; charIdx < str.length; charIdx++) {
        const originalChar = str[charIdx];
        // Use NFKC normalization to expand ligatures (e.g., "ﬁ" -> "fi")
        const normalizedStr = originalChar.normalize("NFKC");

        for (let n = 0; n < normalizedStr.length; n++) {
          const char = normalizedStr[n].toLowerCase();

          //  Skip whitespace
          if (/\s/.test(char)) {
            continue;
          }
          // It's a non-whitespace character. Add to normalized text.
          fullNormalizedText += char;

          // Map this character back to the source
          // Note: If a ligature expanded to multiple chars, they all map to the same source charIdx
          charMapping.push({
            page: pageNo,
            itemIdx: itemIdx,
            charIdx: charIdx,
          });
        }
      }
    }
  }

  // --- 2. Search for Matches ---
  // Search for each text separately in the PDF
  if (searchTexts.length === 0) {
    return {
      pdf: buffer.toString("base64"),
      highlights: [],
    };
  }

  const matches: { start: number; end: number; textIndex: number }[] = [];

  // Helper function to find best match with fuzzy matching
  const findBestMatch = (searchText: string, pdfText: string, startIndex: number = 0): { index: number; length: number } | null => {
    const normalizedSearchText = searchText
      .normalize("NFKC")
      .replace(/\s+/g, "");
    
    if (normalizedSearchText.length === 0) return null;

    // Try exact match first
    let foundIndex = pdfText.indexOf(normalizedSearchText, startIndex);
    if (foundIndex !== -1) {
      return { index: foundIndex, length: normalizedSearchText.length };
    }

    // If exact match fails, try fuzzy matching with substring
    // Try matching progressively shorter substrings (minimum 10 chars or 70% of original)
    const minLength = Math.max(10, Math.floor(normalizedSearchText.length * 0.7));
    
    for (let len = normalizedSearchText.length - 1; len >= minLength; len--) {
      const substring = normalizedSearchText.substring(0, len);
      foundIndex = pdfText.indexOf(substring, startIndex);
      if (foundIndex !== -1) {
        // Found a partial match, return it with actual matched length
        return { index: foundIndex, length: len };
      }
    }

    // Try matching from the end (for cases where beginning is cut off)
    for (let len = normalizedSearchText.length - 1; len >= minLength; len--) {
      const substring = normalizedSearchText.substring(normalizedSearchText.length - len);
      foundIndex = pdfText.indexOf(substring, startIndex);
      if (foundIndex !== -1) {
        return { index: foundIndex, length: len };
      }
    }

    return null;
  };

  // Search for each text item separately and track which text index it came from
  for (let textIndex = 0; textIndex < searchTexts.length; textIndex++) {
    const searchText = searchTexts[textIndex];
    const normalizedSearchText = searchText
      .normalize("NFKC")
      .replace(/\s+/g, "");
    if (normalizedSearchText.length === 0) continue;

    let searchIndex = 0;
    let matchCount = 0;
    const maxMatches = 10; // Limit matches per text to avoid too many highlights

    while (matchCount < maxMatches) {
      const matchResult = findBestMatch(searchText, fullNormalizedText, searchIndex);
      if (matchResult === null) break;

      matches.push({
        start: matchResult.index,
        end: matchResult.index + matchResult.length - 1, // inclusive
        textIndex: textIndex, // Track which text this match came from
      });

      matchCount++;
      // Move forward to find next match
      searchIndex = matchResult.index + 1;
    }
  }

  // --- 3. Convert Matches Back to Rectangles ---
  const finalHighlights = [];
  // Track which page each text index appears on (for navigation)
  const textIndexToPage: { [key: number]: number } = {};

  // Helper to add a rect to the list
  const addRect = (page, rect) => {
    let pageEntry = finalHighlights.find((p) => p.page === page);
    if (!pageEntry) {
      pageEntry = { page, rects: [] };
      finalHighlights.push(pageEntry);
    }
    // Simple deduplication check
    // Check if a very similar rect is already added (same x, y, width, height)
    // This happens if we map multiple normalized chars (from a ligature) to the same source char
    const exists = pageEntry.rects.some(
      (r) =>
        Math.abs(r.x - rect.x) < 0.01 &&
        Math.abs(r.y - rect.y) < 0.01 &&
        Math.abs(r.width - rect.width) < 0.01
    );

    if (!exists) {
      pageEntry.rects.push(rect);
    }
  };

  for (const match of matches) {
    // Track the first page where this text index appears
    let firstPageForTextIndex: number | null = null;

    // Loop through every character in the match range
    for (let i = match.start; i <= match.end; i++) {
      const map = charMapping[i];
      if (!map) continue; // Should not happen

      const { page, itemIdx, charIdx } = map;
      const item = allItems[page][itemIdx];

      // Track the first page for this text index
      if (firstPageForTextIndex === null) {
        firstPageForTextIndex = page;
        // Store the page for this text index (use first occurrence)
        if (textIndexToPage[match.textIndex] === undefined) {
          textIndexToPage[match.textIndex] = page;
        }
      }

      // Approximate the specific character's bounding box.
      // PDF.js gives: transform [scaleX, skewY, skewX, scaleY, tx, ty]
      // item.width is the total width of the string string.
      // We will assume roughly monospace distribution for simplicity OR
      // calculate proportional width if possible.
      // A simple robust way for v1: Divide width by str.length.

      const totalLen = item.str.length;
      const charWidth = item.width / totalLen;

      // We need to calculate the x-offset for this specific character.
      // NOTE: This assumes left-to-right text. valid for English.
      // x coordinate is transform[4]
      // y coordinate is transform[5]

      const tx = item.transform[4];
      const ty = item.transform[5];
      const itemHeight = item.height || 10; 

      // Specific character rectangle
      const charRect = {
        x: tx + charIdx * charWidth,
        y: ty,
        width: charWidth,
        height: itemHeight,
      };

      addRect(page, charRect);
    }
  }

  return {
    pdf: buffer.toString("base64"),
    highlights: finalHighlights,
    textIndexToPage: textIndexToPage, // Return mapping of text index to page
  };
}
