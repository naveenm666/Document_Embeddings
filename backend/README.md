# Document Embeddings Backend

A Node.js/Express backend service for processing documents, generating embeddings, and performing semantic search using Supabase, Mistral AI, and Ollama.

## Table of Contents

- [Prerequisites](#prerequisites)
- [Installation](#installation)
- [Environment Variables](#environment-variables)
- [Database Setup](#database-setup)
- [Ollama Setup](#ollama-setup)
- [Running the Application](#running-the-application)
- [API Endpoints](#api-endpoints)
- [Troubleshooting](#troubleshooting)

## Prerequisites

Before you begin, ensure you have the following installed:

- **Node.js** (v18 or higher)
- **npm** or **yarn**
- **PostgreSQL** (via Supabase or local instance)
- **Ollama** (for local embeddings, optional if using Mistral AI)

## Installation

1. **Clone the repository** (if you haven't already):
   ```bash
   cd backend
   ```

2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Create a `.env` file** in the `backend` directory:
   ```bash
   touch .env
   ```

## Environment Variables

Create a `.env` file in the `backend` directory with the following variables:

### Required Variables

```env
# Supabase Configuration
SUPABASE_URL=your_supabase_project_url
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key

# Mistral AI Configuration (Required for LLM responses)
MISTRAL_API_KEY=your_mistral_api_key
MISTRAL_MODEL=mistral-small-latest  # Optional, defaults to mistral-small-latest

# Embedding Provider (Optional, defaults to 'ollama')
# Options: 'ollama' or 'mistral'
EMBEDDING_PROVIDER=ollama

# Ollama Configuration (Required if EMBEDDING_PROVIDER=ollama)
OLLAMA_EMBEDDING_MODEL=nomic-embed-text  # Optional, defaults to nomic-embed-text

# Server Configuration
PORT=3000  # Optional, defaults to 3000
```

### Getting API Keys

#### 1. Supabase Setup

1. Go to [https://supabase.com](https://supabase.com) and sign up/login
2. Create a new project or select an existing one
3. Go to **Project Settings** → **API**
4. Copy the **Project URL** → This is your `SUPABASE_URL`
5. Copy the **service_role** key (not the anon key) → This is your `SUPABASE_SERVICE_ROLE_KEY`
   - ⚠️ **Important**: Use the `service_role` key, not the `anon` key, as it has admin privileges needed for this backend

#### 2. Mistral AI Setup

1. Go to [https://console.mistral.ai](https://console.mistral.ai) and sign up/login
2. Navigate to **API Keys** section
3. Create a new API key or copy an existing one
4. Copy the API key → This is your `MISTRAL_API_KEY`

**Note**: Mistral AI is required for generating LLM responses. Even if you use Ollama for embeddings, you still need Mistral AI for query responses.

#### 3. Ollama Setup (Optional - Only if using Ollama for embeddings)

See the [Ollama Setup](#ollama-setup) section below for detailed instructions.

## Database Setup

### 1. Enable Vector Extension

The backend uses PostgreSQL's `pgvector` extension for vector similarity search. In Supabase:

1. Go to your Supabase project dashboard
2. Navigate to **SQL Editor**
3. Run the following SQL to enable the vector extension:
   ```sql
   CREATE EXTENSION IF NOT EXISTS vector;
   ```

### 2. Create the Document Embeddings Table

Run the schema file to create the necessary table:

1. Go to **SQL Editor** in Supabase
2. Copy and paste  
```sql
CREATE TABLE IF NOT EXISTS document_embeddings (
  id BIGSERIAL PRIMARY KEY,
  file_name TEXT NOT NULL,
  chunk_index INTEGER NOT NULL,
  text TEXT NOT NULL,
  topic TEXT,
  embedding vector(768), -- Mistral-embed uses 1024 dimensions
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Create an index on the embedding column for vector similarity search
CREATE INDEX IF NOT EXISTS document_embeddings_topic_idx ON document_embeddings(topic);
CREATE INDEX IF NOT EXISTS document_embeddings_embedding_idx ON document_embeddings 
USING ivfflat (embedding vector_cosine_ops)
WITH (lists = 100);

-- Create an index on file_name for faster lookups
CREATE INDEX IF NOT EXISTS document_embeddings_file_name_idx ON document_embeddings(file_name);
 ```
3. Execute the SQL


### 3. Choose Your Embedding Dimension

The backend supports two embedding dimensions:

- **768 dimensions**: For Ollama's `nomic-embed-text` model (default)
- **1024 dimensions**: For Mistral AI's `mistral-embed` model

## Ollama Setup

Ollama is optional and only needed if you want to use local embeddings instead of Mistral AI embeddings.

### Installation

#### Linux/macOS:

```bash
ollama -v
curl -fsSL https://ollama.com/install.sh | sh
```

#### Windows:
Download the installer from [https://ollama.com/download](https://ollama.com/download)

### Start Ollama Service

```bash
ollama serve
```

The service will run on `http://localhost:11434` by default.

### Install Embedding Model

Install the embedding model (default is `nomic-embed-text`):

```bash
ollama pull nomic-embed-text
```

If you use a different model, update `OLLAMA_EMBEDDING_MODEL` in your `.env` file.

### Verify Ollama is Running

Test that Ollama is working:
```bash
curl http://localhost:11434/api/tags
```

You should see a list of installed models.

## Running the Application

### Development Mode

Run the server in development mode with hot-reload:
```bash
npm run dev
```

The server will start on `http://localhost:3000` (or the port specified in your `.env` file).

### Verify Installation

Once the server is running, you should see:
```
Server is running on port 3000
Upload endpoint: http://localhost:3000/api/upload
Query endpoint: http://localhost:3000/api/query
```

## API Endpoints

### Upload Documents

**POST** `/api/upload`

Upload and process documents (PDF, DOCX, TXT).

**Request**:
- Content-Type: `multipart/form-data`
- Body: `file` (file upload)

**Response**:
```json
{
  "message": "File processed successfully",
  "file_name": "document.pdf",
  "chunks": 42
}
```

### Query Documents

**POST** `/api/query`

Query documents using semantic search.

**Request**:
```json
{
  "query": "What is the main topic?",
  "top_k": 5
}
```

**Response**:
```json
{
  "response": "The main topic is...",
  "sources": [
    {
      "file_name": "document.pdf",
      "content": "Relevant text chunk...",
      "similarity": 0.85
    }
  ]
}
```

## Additional Notes

- The backend supports both PDF and DOCX files
- DOCX files are automatically converted to PDF for processing
- Embeddings are stored in Supabase with vector similarity search capabilities
- The system uses cosine similarity for finding relevant document chunks
- Make sure your Supabase project has sufficient storage and compute resources
