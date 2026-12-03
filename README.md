# DocuMind — Chat with your PDFs

Upload a PDF, ask questions. It answers from your doc, not from thin air.

## Features
- PDF upload, text extraction, chunking and semantic retrieval
- Streaming answers grounded in the selected document
- Account registration and sign-in
- Per-account document isolation: listing, chatting and deleting are owner-scoped
- Upload validation, request limits, CORS allowlisting and API rate limits

## Stack
Next.js, Express, MongoDB, OpenAI embeddings + GPT-4o-mini

## Run locally with Docker

1. Create the backend environment file:

   ```bash
   cp documind-backend/.env.example documind-backend/.env
   ```

2. Set `MONGODB_URI`, `OPENAI_API_KEY`, and a unique `AUTH_SECRET` of at least 32 characters. Generate a secret with:

   ```bash
   openssl rand -base64 48
   ```

3. Start the services:

   ```bash
   docker compose up --build
   ```

4. Open http://localhost:3000 and create an account. The API is available on port 5000.

The backend refuses to start when required secrets are missing or the authentication secret is too short. Set `FRONTEND_URL` to the exact frontend origin(s), comma-separated, for deployments.

## Security notes

- Every document API endpoint requires a signed bearer token.
- A document can only be listed, opened for chat, or deleted by its owner.
- Passwords are stored as salted scrypt hashes; plaintext passwords are never persisted.
- Authentication tokens expire after 12 hours.
- Uploaded PDFs are limited to 15 MB and checked for the PDF file signature.
- The in-memory rate limiter is suitable only for a single backend process. Use a shared Redis-backed limiter when scaling horizontally.
- Configure HTTPS at the reverse proxy in production and restrict MongoDB network access.

### Existing database records

Documents created before account ownership was introduced have no owner and are intentionally not exposed to newly registered accounts. Assign legacy records to a verified account through a controlled, one-time administrative migration before making them available. Do not automatically assign all legacy documents to the first user.

## Tests

```bash
cd documind-backend
npm test
```
