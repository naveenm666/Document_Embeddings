# RAG Knowledge Base with Mistral AI

A full-stack Retrieval Augmented Generation (RAG) system built with Next.js, Express, Supabase, and Mistral AI. This application allows you to upload documents, create embeddings, and query your knowledge base with AI-powered responses.

## Architecture

The system follows the RAG architecture:

1. **Document Ingestion**: Upload PDFs, DOCX, or TXT files
2. **Embedding Generation**: Documents are split into chunks and embedded using Mistral embeddings
3. **Vector Storage**: Embeddings are stored in Supabase (PostgreSQL with pgvector)
4. **Query Processing**: User queries are embedded and matched against stored embeddings
5. **LLM Generation**: Mistral LLM generates responses based on retrieved context

## Tech Stack

### Backend
- **Express.js** - REST API server
- **Supabase** - Vector database (PostgreSQL + pgvector)
- **Mistral AI** - Embeddings and LLM
- **LangChain** - Document loading and text splitting
- **TypeScript** - Type safety

### Frontend
- **Next.js 14** - React framework with App Router
- **Tailwind CSS** - Utility-first CSS framework
- **TypeScript** - Type safety

## Setup Instructions

### Prerequisites

- Node.js 18+ and npm
- Supabase account and project
- Mistral AI API key

### Backend Setup

1. Navigate to the backend directory:
```bash
cd backend
```

2. Install dependencies:
```bash
npm install
```

3. Create a `.env` file in the `backend` directory:
```env
# Supabase Configuration
SUPABASE_URL=your_supabase_url
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key

# Mistral AI Configuration
MISTRAL_API_KEY=your_mistral_api_key
MISTRAL_MODEL=mistral-small-latest

# Embedding Provider (mistral or ollama)
EMBEDDING_PROVIDER=mistral

# Server Configuration
PORT=3000
```

4. Set up your Supabase database:
   - Run the migration files in `backend/database/` to create the `document_embeddings` table
   - Ensure pgvector extension is enabled

5. Start the backend server:
```bash
npm run dev
```

The backend will run on `http://localhost:3000`

### Frontend Setup

1. Navigate to the frontend directory:
```bash
cd frontend
```

2. Install dependencies (if not already installed):
```bash
npm install
```

3. Update the API URL in `frontend/app/page.tsx` if your backend runs on a different port:
```typescript
const response = await fetch('http://localhost:3000/api/query', {
  // ...
});
```

4. Start the frontend development server:
```bash
npm run dev
```

The frontend will run on `http://localhost:3001` (or another port if 3001 is taken)

## Usage

1. **Upload Documents**: Click the "Upload Document" button in the header and select a PDF, DOCX, or TXT file
2. **Ask Questions**: Type your question in the chat input and press Enter
3. **View Responses**: The AI will generate responses based on the content in your uploaded documents

## API Endpoints

### POST `/api/upload`
Upload and process a document file.

**Request**: `multipart/form-data` with `file` field

**Response**:
```json
{
  "message": "File uploaded and processed successfully"
}
```

### POST `/api/query`
Query the knowledge base.

**Request**:
```json
{
  "query": "Your question here",
  "stream": true  // Optional, defaults to false
}
```

**Response** (non-streaming):
```json
{
  "success": true,
  "query": "Your question",
  "answer": "AI-generated answer",
  "matches": [...],
  "totalMatches": 4,
  "message": "Found 4 relevant document(s) and generated response"
}
```

**Response** (streaming): Server-Sent Events (SSE) stream

## Project Structure

```
document_embeddings/
├── backend/
│   ├── src/
│   │   ├── config/          # Supabase configuration
│   │   ├── controllers/      # Business logic
│   │   ├── routes/           # API routes
│   │   ├── utils/            # Utility functions
│   │   └── types/            # TypeScript types
│   ├── database/             # Database migrations
│   └── package.json
├── frontend/
│   ├── app/                  # Next.js app directory
│   ├── components/           # React components
│   └── package.json
└── README.md
```

## Features

- ✅ Document upload (PDF, DOCX, TXT)
- ✅ Automatic text chunking and embedding
- ✅ Semantic search with similarity matching
- ✅ AI-powered response generation using Mistral
- ✅ Streaming responses for real-time chat experience
- ✅ ChatGPT-like clean UI
- ✅ Responsive design with Tailwind CSS

## Environment Variables

### Backend `.env`

| Variable | Description | Required |
|----------|-------------|----------|
| `SUPABASE_URL` | Your Supabase project URL | Yes |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service role key | Yes |
| `MISTRAL_API_KEY` | Mistral AI API key | Yes |
| `MISTRAL_MODEL` | Mistral model to use (default: mistral-small-latest) | No |
| `EMBEDDING_PROVIDER` | Embedding provider: 'mistral' or 'ollama' | No |
| `PORT` | Backend server port (default: 3000) | No |

## Troubleshooting

### Backend Issues

1. **Mistral API errors**: Ensure your `MISTRAL_API_KEY` is valid and has credits
2. **Supabase connection errors**: Verify your Supabase credentials
3. **Embedding dimension mismatches**: Ensure all embeddings use the same model

### Frontend Issues

1. **CORS errors**: The backend includes CORS middleware, but ensure the frontend URL matches
2. **API connection errors**: Check that the backend is running and the URL is correct

## License

MIT

# Document_Embeddings
# Document_Embeddings
