# DocuAssist AI

DocuAssist AI is a full-stack document understanding assistant that helps users turn long PDF documents into structured summaries, extracted data, source references, and recommended next steps.

It started as a team project at an NVIDIA hackathon at Santa Clara University, aimed at document-heavy work such as grant applications, funding documents, compliance paperwork, and financial templates. This repository is my portfolio version: the full frontend plus a simplified FastAPI backend.

**[Try the live demo](https://rayhu64.github.io/DocuAssist-AI/)** (mock mode: no backend or API key, answers are sample data).

![DocuAssist AI analyzing a sample grant PDF](docs/screenshot.png)

*Screenshot taken in mock mode with a fictional sample PDF, so the answers come from built-in sample data rather than a live model.*

## Demo Workflow

1. Upload a PDF document.
2. The backend extracts document text and sends it to an NVIDIA/OpenAI-compatible chat completion endpoint.
3. The model returns structured JSON containing summary, highlights, categorized insights, extracted data, next steps, and references.
4. The frontend displays the document, analysis results, and a chat panel for follow-up questions.

## Key Features

- PDF upload and analysis workflow
- React + TypeScript frontend with document viewer and chat UI
- FastAPI backend for PDF parsing and model orchestration
- Pydantic response schemas shared conceptually with frontend TypeScript types
- Session-based follow-up chat about the uploaded document
- Mock mode for frontend testing without a live backend API
- Source-reference design for connecting answers back to document evidence

## Tech Stack

- Frontend: React, TypeScript, Vite, CSS
- Backend: Python, FastAPI, Pydantic
- Document Processing: pypdf
- AI API: NVIDIA NIM / OpenAI-compatible chat completion API
- Tooling: npm, Vite, ESLint

## Project Structure

```text
.
├─ main.py                    # FastAPI backend
├─ src/
│  ├─ App.tsx                 # Main frontend flow
│  ├─ services/api.ts         # API client and mock mode
│  ├─ components/             # Upload, viewer, chat, and results UI
│  ├─ types.ts                # TypeScript response models
│  └─ utils/apiConverter.ts   # API-to-UI conversion helpers
├─ public/
├─ package.json
├─ requirements.txt
└─ .env.example
```

## Local Setup

### Frontend

```bash
npm install
npm run dev
```

The frontend runs at `http://localhost:3000`.

### Backend

```bash
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

### Environment Variables

Create a local `.env` file based on `.env.example`.

```text
VITE_API_URL=http://localhost:8000
VITE_USE_MOCK_API=false
NVIDIA_API_KEY=your_local_key_here
NVIDIA_MODEL=meta/llama-4-maverick-17b-128e-instruct
```

Do not commit `.env` files or API keys.

## Mock Mode

For frontend-only testing, set:

```text
VITE_USE_MOCK_API=true
VITE_API_URL=http://localhost:8000
```

Then run:

```bash
npm run dev
```

## Portfolio Highlights

- Designed an end-to-end AI document analysis workflow from upload to structured output.
- Implemented backend prompts and schemas for consistent JSON responses.
- Built a frontend that supports document viewing, analysis review, and follow-up chat.
- Practiced security hygiene by keeping API keys in environment variables and excluding local runtime files from version control.

## Security Note

This repository intentionally excludes `.env`, `.env.local`, virtual environments, `node_modules`, build artifacts, and local caches.

## Limitations

- The simplified backend sends only the first 12,000 characters of the extracted text to the model, so later parts of a long PDF are not analyzed. The hackathon version split documents into chunks and retrieved the relevant ones with embeddings (RAG); that part is not included here.
- Scanned PDFs without a text layer are not supported (no OCR).
- Chat sessions are kept in memory and are lost when the backend restarts.
