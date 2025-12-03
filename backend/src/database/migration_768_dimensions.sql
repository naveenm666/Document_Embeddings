-- Migration: Update embedding dimension from 1024 to 768 for nomic-embed-text
-- IMPORTANT: You cannot convert 1024-dim vectors to 768-dim vectors.
-- You MUST clear existing embeddings and re-process your documents.

-- Step 1: Drop the existing index
DROP INDEX IF EXISTS document_embeddings_embedding_idx;

-- Step 2: Clear all existing embeddings (they have wrong dimensions)
-- WARNING: This deletes all existing embeddings!
TRUNCATE TABLE document_embeddings;

-- Step 3: Drop and recreate the column with correct dimension
ALTER TABLE document_embeddings 
DROP COLUMN embedding;

ALTER TABLE document_embeddings 
ADD COLUMN embedding vector(768);

-- Step 4: Recreate the index with the new dimension
CREATE INDEX IF NOT EXISTS document_embeddings_embedding_idx 
ON document_embeddings 
USING ivfflat (embedding vector_cosine_ops)
WITH (lists = 100);

-- After running this migration:
-- 1. Re-process all your documents using: POST /api/upload
-- 2. All new embeddings will be 768-dimensional (nomic-embed-text)

