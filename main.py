import json
import os
import uuid
from pathlib import Path
from typing import Dict, List, Optional, Literal

try:
    from dotenv import load_dotenv

    load_dotenv(Path(__file__).resolve().parent / ".env", override=False)
except ImportError:
    pass

import requests
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from pypdf import PdfReader


# ===========================
# NVIDIA / NIM configuration
# ===========================

NVIDIA_API_KEY = os.getenv("NVIDIA_API_KEY")
# 預設直接使用你 Quick Start 提供的模型名稱
NVIDIA_MODEL = os.getenv(
    "NVIDIA_MODEL", "meta/llama-4-maverick-17b-128e-instruct"
)


def call_nvidia_chat(prompt: str) -> str:
    """
    Call NVIDIA's OpenAI-compatible /chat/completions endpoint and
    return the assistant message content as plain text.
    """
    if not NVIDIA_API_KEY:
        raise RuntimeError(
            "NVIDIA_API_KEY is not set. Please export it in your environment."
        )

    # 與 NVIDIA Quick Start 完全相同的 endpoint
    url = "https://integrate.api.nvidia.com/v1/chat/completions"
    headers = {
        "Authorization": f"Bearer {NVIDIA_API_KEY}",
        "Content-Type": "application/json",
        "Accept": "application/json",
    }
    payload = {
        "model": NVIDIA_MODEL,
        "messages": [
            {
                "role": "system",
                "content": (
                    "You are DocuAssist AI, an expert assistant that analyzes grant, "
                    "funding, compliance, and similar documents for nonprofits and "
                    "social enterprises."
                ),
            },
            {"role": "user", "content": prompt},
        ],
        "temperature": 0.2,
        "max_tokens": 1024,
    }

    response = requests.post(url, headers=headers, json=payload, timeout=180)
    try:
        response.raise_for_status()
    except requests.HTTPError as exc:
        raise RuntimeError(
            f"NVIDIA API error: {exc} - {response.text[:500]}"
        ) from exc

    data = response.json()
    try:
        return data["choices"][0]["message"]["content"]
    except (KeyError, IndexError) as exc:
        raise RuntimeError(f"Unexpected NVIDIA response format: {data}") from exc


# ===========================
# Pydantic models (match FE)
# ===========================

InsightPriority = Literal["critical", "important", "informational"]


class InsightItem(BaseModel):
    label: str
    description: str
    source_chunk_id: Optional[str] = None


class CategorizedInsights(BaseModel):
    critical: List[InsightItem] = Field(default_factory=list)
    important: List[InsightItem] = Field(default_factory=list)
    informational: List[InsightItem] = Field(default_factory=list)


class ExtractedDataPoint(BaseModel):
    name: str
    value: str
    source_chunk_id: Optional[str] = None


class RecommendedStep(BaseModel):
    action: str
    priority: InsightPriority
    rationale: Optional[str] = None
    due_date: Optional[str] = None
    owner: Optional[str] = None
    source_chunk_id: Optional[str] = None


class SourceReference(BaseModel):
    chunk_id: str
    page_number: Optional[int] = None
    score: float = 1.0
    preview: str
    content: Optional[str] = None
    category: Optional[str] = None


class UnifiedDocumentAnalysis(BaseModel):
    document_id: str
    title: str
    page_count: int
    session_id: str
    document_name: str
    document_size: int
    document_type: str
    uploadedAt: str
    category: str
    confidence: float
    subcategories: List[str]
    summary: str
    key_highlights: List[str]
    categorized_insights: CategorizedInsights
    extracted_data: List[ExtractedDataPoint]
    recommended_next_steps: List[RecommendedStep]
    references: List[SourceReference]


class ChatRequest(BaseModel):
    session_id: str
    question: str
    additional_context: Optional[str] = None


class ChatReference(BaseModel):
    chunk_id: str
    page_number: Optional[int] = None
    content: str
    relevance_score: float
    tag: Optional[str] = None


class ChatResponse(BaseModel):
    answer: str
    session_id: str
    conversation_length: int
    references: Optional[List[ChatReference]] = None


# ===========================
# In-memory session storage
# ===========================


class SessionData(BaseModel):
    document_text: str
    title: str
    page_count: int
    conversation_length: int = 0


sessions: Dict[str, SessionData] = {}


# ===========================
# FastAPI app & middleware
# ===========================

app = FastAPI(title="DocuAssist AI Backend")

# CORS 設定：開發階段放寬，允許任何 localhost/127.0.0.1 來源
app.add_middleware(
    CORSMiddleware,
    allow_origin_regex=r"https?://(localhost|127\.0\.0\.1)(:\d+)?",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/healthz")
def healthz():
    return {"status": "ok"}


# ===========================
# Helper functions
# ===========================


def read_pdf_text(upload_file: UploadFile) -> (str, int):
    try:
        reader = PdfReader(upload_file.file)
        texts: List[str] = []
        for page in reader.pages:
            texts.append(page.extract_text() or "")
        full_text = "\n\n".join(texts)
        page_count = len(reader.pages)
        return full_text, page_count
    except Exception as exc:  # pragma: no cover - defensive
        raise HTTPException(status_code=400, detail=f"Failed to read PDF: {exc}")


def build_analysis_prompt(document_text: str, file_name: str) -> str:
    truncated = document_text[:12000]
    return (
        "You are analyzing a document that was uploaded by a nonprofit or social "
        "enterprise. Your job is to extract structured insights for the frontend. "
        "Respond ONLY with valid JSON matching this schema:\n\n"
        "{\n"
        '  "category": string,\n'
        '  "confidence": number between 0 and 1,\n'
        '  "subcategories": string[],\n'
        '  "summary": string,\n'
        '  "key_highlights": string[],\n'
        '  "categorized_insights": {\n'
        '    "critical": [{"label": string, "description": string}],\n'
        '    "important": [{"label": string, "description": string}],\n'
        '    "informational": [{"label": string, "description": string}]\n'
        "  },\n"
        '  "extracted_data": [\n'
        '    {"name": string, "value": string}\n'
        "  ],\n"
        '  "recommended_next_steps": [\n'
        '    {"action": string, "priority": "critical" | "important" | "informational", "rationale": string}\n'
        "  ],\n"
        '  "references": [\n'
        '    {"chunk_id": string, "preview": string, "category": string}\n'
        "  ]\n"
        "}\n\n"
        f"Document file name: {file_name}\n\n"
        "Document content:\n"
        f"{truncated}"
    )


def build_chat_prompt(
    session: SessionData, question: str, additional_context: Optional[str]
) -> str:
    base = (
        "You are answering a question about a single document that has already "
        "been uploaded and analyzed. Use ONLY the document text below.\n\n"
        f"Document title: {session.title}\n"
        f"Page count: {session.page_count}\n\n"
        "Document text (may be truncated):\n"
        f"{session.document_text[:12000]}\n\n"
        "User question:\n"
        f"{question}\n\n"
        "Additional context from the user (optional):\n"
        f"{additional_context or 'None'}\n\n"
        "Respond ONLY with valid JSON in this shape:\n"
        "{\n"
        '  "answer": string,\n'
        '  "references": [\n'
        '    {"chunk_id": string, "content": string, "relevance_score": number, "tag": string}\n'
        "  ]\n"
        "}\n"
    )
    return base


# ===========================
# API endpoints
# ===========================


@app.post("/v1/documents/analyze", response_model=UnifiedDocumentAnalysis)
async def analyze_document(file: UploadFile = File(...)):
    if not file.filename:
        raise HTTPException(status_code=400, detail="Empty file.")

    if file.content_type != "application/pdf":
        raise HTTPException(
            status_code=415,
            detail="Only PDF files are supported.",
        )

    document_text, page_count = read_pdf_text(file)

    if not document_text.strip():
        raise HTTPException(status_code=400, detail="PDF appears to be empty.")

    document_id = str(uuid.uuid4())
    session_id = str(uuid.uuid4())

    prompt = build_analysis_prompt(document_text, file.filename)

    try:
        llm_raw = call_nvidia_chat(prompt)
        parsed = json.loads(llm_raw)
    except json.JSONDecodeError:
        # Fallback: wrap raw text into a minimal structure
        parsed = {
            "category": "Document",
            "confidence": 0.7,
            "subcategories": [],
            "summary": llm_raw,
            "key_highlights": [],
            "categorized_insights": {
                "critical": [],
                "important": [],
                "informational": [],
            },
            "extracted_data": [],
            "recommended_next_steps": [],
            "references": [],
        }
    except RuntimeError as exc:
        raise HTTPException(status_code=500, detail=str(exc))

    categorized_insights = parsed.get("categorized_insights", {}) or {}

    unified = UnifiedDocumentAnalysis(
        document_id=document_id,
        title=os.path.splitext(file.filename)[0] or "Uploaded Document",
        page_count=page_count,
        session_id=session_id,
        document_name=file.filename,
        # Starlette UploadFile 沒有 size 屬性，僅作為顯示用，先填 0
        document_size=0,
        document_type=file.content_type or "application/pdf",
        uploadedAt=os.getenv("DOCUASSIST_TIME_OVERRIDE") or "",
        category=parsed.get("category", "Document"),
        confidence=float(parsed.get("confidence", 0.7)),
        subcategories=list(parsed.get("subcategories", [])),
        summary=parsed.get("summary", ""),
        key_highlights=list(parsed.get("key_highlights", [])),
        categorized_insights=CategorizedInsights(
            critical=[
                InsightItem(**item)
                for item in categorized_insights.get("critical", []) or []
            ],
            important=[
                InsightItem(**item)
                for item in categorized_insights.get("important", []) or []
            ],
            informational=[
                InsightItem(**item)
                for item in categorized_insights.get("informational", []) or []
            ],
        ),
        extracted_data=[
            ExtractedDataPoint(**item)
            for item in parsed.get("extracted_data", []) or []
        ],
        recommended_next_steps=[
            RecommendedStep(**item)
            for item in parsed.get("recommended_next_steps", []) or []
        ],
        references=[
            SourceReference(
                chunk_id=item.get("chunk_id", "chunk-1"),
                preview=item.get("preview", ""),
                category=item.get("category"),
                score=float(item.get("score", 1.0)),
                content=item.get("content"),
            )
            for item in parsed.get("references", []) or []
        ],
    )

    # Save session in memory for follow-up chat
    sessions[session_id] = SessionData(
        document_text=document_text,
        title=unified.title,
        page_count=page_count,
        conversation_length=0,
    )

    return unified


@app.post("/v1/chat", response_model=ChatResponse)
async def chat_with_document(request: ChatRequest):
    session = sessions.get(request.session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found.")

    prompt = build_chat_prompt(session, request.question, request.additional_context)

    try:
        llm_raw = call_nvidia_chat(prompt)
        parsed = json.loads(llm_raw)
    except json.JSONDecodeError:
        parsed = {
            "answer": llm_raw,
            "references": [],
        }
    except RuntimeError as exc:
        raise HTTPException(status_code=500, detail=str(exc))

    session.conversation_length += 1
    sessions[request.session_id] = session

    references_raw = parsed.get("references") or []
    references: List[ChatReference] = []
    for idx, item in enumerate(references_raw):
        try:
            references.append(ChatReference(**item))
        except TypeError:
            # Fallback if structure is partial
            references.append(
                ChatReference(
                    chunk_id=item.get("chunk_id", f"chunk-{idx+1}"),
                    content=item.get("content", ""),
                    relevance_score=float(item.get("relevance_score", 1.0)),
                    tag=item.get("tag"),
                )
            )

    return ChatResponse(
        answer=parsed.get("answer", llm_raw),
        session_id=request.session_id,
        conversation_length=session.conversation_length,
        references=references or None,
    )


@app.delete("/v1/chat/session/{session_id}")
async def clear_chat_session(session_id: str):
    sessions.pop(session_id, None)
    return {"status": "cleared"}


@app.get("/v1/sessions/{session_id}")
async def check_session_status(session_id: str):
    if session_id not in sessions:
        raise HTTPException(status_code=404, detail="Session not found.")
    return {"status": "active", "session_id": session_id}

