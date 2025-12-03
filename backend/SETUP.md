# Setup Instructions

## Quick Start

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Create `.env` file:**
   ```bash
   cp .env.example .env
   ```
   
   Then edit `.env` and add your Supabase and Mistral AI credentials:
   ```env
   SUPABASE_URL=https://your-project.supabase.co
   SUPABASE_ANON_KEY=your_anon_key_here
   SUPABASE_SERVICE_ROLE_KEY=your_service_role_key_here
   MISTRAL_API_KEY=your_mistral_api_key_here
   PORT=3000
   ```

3. **Set up Supabase database:**
   - Go to your Supabase project dashboard
   - Navigate to SQL Editor
   - Run the SQL from `src/database/schema.sql`

4. **Get Mistral AI API Key:**
   - Go to https://console.mistral.ai
   - Sign in or create an account
   - Navigate to your Workspace settings
   - Create a new API key
   - Add it to your `.env` file as `MISTRAL_API_KEY`

5. **Start the server:**
   ```bash
   npm run dev
   ```

## Getting Supabase Credentials

1. Go to https://supabase.com
2. Sign in to your account
3. Select your project (or create a new one)
4. Go to Settings > API
5. Copy:
   - Project URL → `SUPABASE_URL`
   - anon/public key → `SUPABASE_ANON_KEY`
   - service_role key → `SUPABASE_SERVICE_ROLE_KEY` (keep this secret!)

## Database Schema

The schema creates a table with vector support for storing embeddings. Make sure the `vector` extension is enabled in your Supabase project.

