# DocuMind — Chat with your PDFs

Upload a PDF, ask questions, and receive answers grounded in its content.

## Features

- PDF text extraction, chunking and embeddings
- Retrieval-augmented chat with streamed responses
- Account registration and sign-in
- Private document ownership: list, chat and delete operations are scoped to the authenticated owner
- Upload size and PDF signature checks, request limits, security headers and restricted CORS

## Local development

1. Create `documind-backend/.env` from `documind-backend/.env.example`.
2. Configure `MONGODB_URI`, `OPENAI_API_KEY`, and a cryptographically random `JWT_SECRET` with at least 32 characters.
3. Set `FRONTEND_URL` to the exact frontend origin.
4. Install and start the backend:

   ```bash
   cd documind-backend
   npm install
   npm run dev
   ```

5. Create `documind-frontend/.env.local` with:

   ```env
   NEXT_PUBLIC_API_URL=http://localhost:5000
   ```

6. Install and start the frontend:

   ```bash
   cd documind-frontend
   npm install
   npm run dev
   ```

The frontend is available at `http://localhost:3000`.

## Existing database note

Documents created before account ownership was introduced do not have an owner and are intentionally excluded from user queries. Do not automatically assign legacy documents to the first account. If those records must be retained, perform an explicit, reviewed ownership mapping before migrating them.

## Production notes

- Serve both frontend and API over HTTPS.
- Use a strong, unique JWT secret and rotate it if it is exposed; existing sessions will then need to sign in again.
- Restrict `FRONTEND_URL` to trusted origins.
- Back up MongoDB and verify restores.
- Review file retention and deletion requirements before storing sensitive documents.
