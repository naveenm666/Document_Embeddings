-- Create the document_embeddings table
CREATE TABLE IF NOT EXISTS document_embeddings (
  id BIGSERIAL PRIMARY KEY,
  file_name TEXT NOT NULL,
  chunk_index INTEGER NOT NULL,
  text TEXT NOT NULL,
  embedding vector(1024), -- Mistral-embed uses 1024 dimensions, and 768 for Ollama's nomic-embed-text
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Create an index on the embedding column for vector similarity search
CREATE INDEX IF NOT EXISTS document_embeddings_embedding_idx ON document_embeddings 
USING ivfflat (embedding vector_cosine_ops)
WITH (lists = 100);

-- Create an index on file_name for faster lookups
CREATE INDEX IF NOT EXISTS document_embeddings_file_name_idx ON document_embeddings(file_name);

-- Enable the vector extension if not already enabled
CREATE EXTENSION IF NOT EXISTS vector;

