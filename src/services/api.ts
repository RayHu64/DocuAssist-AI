import axios, { AxiosInstance, AxiosError } from 'axios';
import { UnifiedDocumentAnalysis, ChatRequest, ChatResponse } from '../types';

const isMockMode = import.meta.env.VITE_USE_MOCK_API === 'true';
let mockConversationLength = 0;

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const generateMockAnalysis = (file: File): UnifiedDocumentAnalysis => {
  const sessionId = `mock-session-${Date.now()}`;
  const documentId = `mock-doc-${Date.now()}`;

  return {
    document_id: documentId,
    title: file.name.replace(/\.[^.]+$/, '') || 'Uploaded Document',
    page_count: 8,
    session_id: sessionId,
    document_name: file.name,
    document_size: file.size,
    document_type: file.type || 'application/pdf',
    uploadedAt: new Date().toISOString(),
    category: 'Grant Application',
    confidence: 0.93,
    subcategories: ['Nonprofit Funding', 'Compliance', 'Financial Planning'],
    summary:
      'This document outlines a community-focused grant opportunity, including eligibility requirements, submission timeline, required documents, and reporting obligations.',
    key_highlights: [
      'Eligibility requires registered nonprofit status and 3+ years of operations.',
      'Application deadline appears to be December 15, 2026.',
      'Funding range is between $100,000 and $500,000.',
      'Quarterly progress reporting is mandatory after award.',
    ],
    categorized_insights: {
      critical: [
        {
          label: 'Eligibility Prerequisites',
          description: 'Applicants must be legally registered nonprofits with at least 3 years of documented operations.',
          source_chunk_id: 'chunk-1',
        },
        {
          label: 'Submission Deadline',
          description: 'Complete application package must be submitted before the stated cutoff date.',
          source_chunk_id: 'chunk-2',
        },
      ],
      important: [
        {
          label: 'Funding Range',
          description: 'Award amounts vary by project scope, with upper limits requiring stronger evidence and budget detail.',
          source_chunk_id: 'chunk-3',
        },
        {
          label: 'Required Attachments',
          description: 'Budget sheet, recent financial statements, and organizational profile are required.',
          source_chunk_id: 'chunk-4',
        },
      ],
      informational: [
        {
          label: 'Post-Award Reporting',
          description: 'Recipients are expected to submit quarterly progress and expense reports.',
          source_chunk_id: 'chunk-5',
        },
      ],
    },
    extracted_data: [
      { name: 'Application Deadline', value: 'December 15, 2026', source_chunk_id: 'chunk-2' },
      { name: 'Minimum Funding Amount', value: '$100,000', source_chunk_id: 'chunk-3' },
      { name: 'Maximum Funding Amount', value: '$500,000', source_chunk_id: 'chunk-3' },
      { name: 'Minimum Operational History', value: '3 years', source_chunk_id: 'chunk-1' },
    ],
    recommended_next_steps: [
      {
        action: 'Verify organizational eligibility criteria',
        priority: 'critical',
        rationale: 'This is the fastest go/no-go check before investing effort.',
        source_chunk_id: 'chunk-1',
      },
      {
        action: 'Prepare and validate budget attachments',
        priority: 'important',
        rationale: 'Incomplete budget documentation is a common rejection reason.',
        source_chunk_id: 'chunk-4',
      },
      {
        action: 'Draft submission checklist and internal timeline',
        priority: 'important',
        rationale: 'Helps avoid deadline misses and missing fields.',
        source_chunk_id: 'chunk-2',
      },
    ],
    references: [
      {
        chunk_id: 'chunk-1',
        page_number: 2,
        score: 0.95,
        preview: 'Applicants must be registered nonprofit entities with at least three years of operating history.',
        content: 'Applicants must be registered nonprofit entities with at least three years of operating history.',
        category: 'eligibility',
      },
      {
        chunk_id: 'chunk-2',
        page_number: 3,
        score: 0.92,
        preview: 'All application materials must be submitted by December 15, 2026 at 17:00 local time.',
        content: 'All application materials must be submitted by December 15, 2026 at 17:00 local time.',
        category: 'deadline',
      },
      {
        chunk_id: 'chunk-3',
        page_number: 4,
        score: 0.9,
        preview: 'Funding requests may range from $100,000 to $500,000 depending on project scale and impact.',
        content: 'Funding requests may range from $100,000 to $500,000 depending on project scale and impact.',
        category: 'financial',
      },
    ],
  };
};

const generateMockChatResponse = (question: string): Omit<ChatResponse, 'session_id' | 'conversation_length'> => {
  const lowered = question.toLowerCase();

  if (lowered.includes('deadline') || lowered.includes('截止') || lowered.includes('due')) {
    return {
      answer:
        'The primary application deadline is **December 15, 2026**. I recommend planning an internal submission at least 1 week earlier to account for document validation.',
      references: [
        {
          chunk_id: 'chunk-2',
          page_number: 3,
          content: 'All application materials must be submitted by December 15, 2026 at 17:00 local time.',
          relevance_score: 0.94,
          tag: 'deadline',
        },
      ],
    };
  }

  if (lowered.includes('eligibility') || lowered.includes('資格') || lowered.includes('符合')) {
    return {
      answer:
        'Key eligibility points include: 1) registered nonprofit status, 2) at least 3 years of operations, and 3) alignment with community-impact objectives.',
      references: [
        {
          chunk_id: 'chunk-1',
          page_number: 2,
          content: 'Applicants must be registered nonprofit entities with at least three years of operating history.',
          relevance_score: 0.95,
          tag: 'eligibility requirements',
        },
      ],
    };
  }

  return {
    answer:
      'I found relevant sections about eligibility, timeline, funding range, and required attachments. You can ask specifically about deadlines, budget requirements, or qualification criteria for a more focused answer.',
    references: [
      {
        chunk_id: 'chunk-3',
        page_number: 4,
        content: 'Funding requests may range from $100,000 to $500,000 depending on project scale and impact.',
        relevance_score: 0.88,
        tag: 'funding range',
      },
    ],
  };
};

// Create axios instance with base configuration
const createApiClient = (): AxiosInstance => {
  const baseURL = import.meta.env.VITE_API_URL || 'http://localhost:8000';
  
  const client = axios.create({
    baseURL,
    timeout: 120000, // 2 minutes for document processing
    headers: {
      'Content-Type': 'application/json',
    },
  });

  // Request interceptor for logging
  client.interceptors.request.use(
    (config) => {
      console.log(`[API] ${config.method?.toUpperCase()} ${config.url}`);
      return config;
    },
    (error) => {
      console.error('[API] Request error:', error);
      return Promise.reject(error);
    }
  );

  // Response interceptor for error handling
  client.interceptors.response.use(
    (response) => {
      console.log(`[API] Response from ${response.config.url}:`, response.status);
      return response;
    },
    (error: AxiosError) => {
      console.error('[API] Response error:', error.response?.status, error.message);
      return Promise.reject(error);
    }
  );

  return client;
};

const apiClient = createApiClient();

// ============================================
// Session Management (localStorage)
// ============================================

const SESSION_STORAGE_KEY = 'docuassist_session_id';

export const sessionManager = {
  save: (sessionId: string): void => {
    localStorage.setItem(SESSION_STORAGE_KEY, sessionId);
    console.log('[Session] Saved session ID:', sessionId);
  },

  get: (): string | null => {
    return localStorage.getItem(SESSION_STORAGE_KEY);
  },

  clear: (): void => {
    const sessionId = sessionManager.get();
    if (sessionId) {
      console.log('[Session] Clearing session ID:', sessionId);
      localStorage.removeItem(SESSION_STORAGE_KEY);
    }
  },

  exists: (): boolean => {
    return sessionManager.get() !== null;
  },
};

// ============================================
// API Service Methods
// ============================================

export interface AnalyzeDocumentOptions {
  onProgress?: (progress: number) => void;
}

/**
 * Upload and analyze a PDF document
 * Automatically saves session_id to localStorage
 */
export const analyzeDocument = async (
  file: File,
  options?: AnalyzeDocumentOptions
): Promise<UnifiedDocumentAnalysis> => {
  if (isMockMode) {
    sessionManager.clear();
    if (options?.onProgress) {
      options.onProgress(15);
      await delay(300);
      options.onProgress(55);
      await delay(300);
      options.onProgress(100);
    }

    await delay(800);
    const mockResult = generateMockAnalysis(file);
    sessionManager.save(mockResult.session_id);
    mockConversationLength = 1;
    console.log('[API] Mock mode enabled. Returning mock analysis result.');
    return mockResult;
  }

  try {
    // Clear previous session when uploading new document
    sessionManager.clear();

    const formData = new FormData();
    formData.append('file', file);

    console.log('[API] Uploading document:', file.name, `(${(file.size / 1024).toFixed(2)} KB)`);

    const response = await apiClient.post<UnifiedDocumentAnalysis>(
      '/v1/documents/analyze',
      formData,
      {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
        onUploadProgress: (progressEvent) => {
          if (progressEvent.total && options?.onProgress) {
            const percentCompleted = Math.round((progressEvent.loaded * 100) / progressEvent.total);
            options.onProgress(percentCompleted);
          }
        },
      }
    );

    // Save session_id to localStorage
    if (response.data.session_id) {
      sessionManager.save(response.data.session_id);
    }

    console.log('[API] Document analyzed successfully. Session ID:', response.data.session_id);
    return response.data;
  } catch (error) {
    if (axios.isAxiosError(error)) {
      const axiosError = error as AxiosError<{ detail: string }>;
      if (axiosError.response?.status === 400) {
        throw new Error('Invalid or empty file. Please upload a valid PDF.');
      } else if (axiosError.response?.status === 415) {
        throw new Error('Only PDF files are supported.');
      } else if (axiosError.response?.data?.detail) {
        throw new Error(axiosError.response.data.detail);
      }
    }
    console.error('[API] Error analyzing document:', error);
    throw new Error('Failed to analyze document. Please try again.');
  }
};

/**
 * Send a follow-up question about the analyzed document
 * Uses session_id from localStorage
 */
export const chatWithDocument = async (
  question: string,
  additionalContext?: string
): Promise<ChatResponse> => {
  if (isMockMode) {
    const sessionId = sessionManager.get();

    if (!sessionId) {
      throw new Error('No active session. Please upload a document first.');
    }

    await delay(500);
    mockConversationLength += 1;
    const mockResponse = generateMockChatResponse(question);
    console.log('[API] Mock mode enabled. Returning mock chat response.');

    return {
      ...mockResponse,
      session_id: sessionId,
      conversation_length: mockConversationLength,
    };
  }

  try {
    const sessionId = sessionManager.get();
    
    if (!sessionId) {
      throw new Error('No active session. Please upload a document first.');
    }

    const request: ChatRequest = {
      session_id: sessionId,
      question,
      additional_context: additionalContext || null,
    };

    console.log('[API] Sending chat question:', question);

    const response = await apiClient.post<ChatResponse>('/v1/chat', request);

    console.log('[API] Chat response received. Conversation length:', response.data.conversation_length);
    return response.data;
  } catch (error) {
    if (axios.isAxiosError(error)) {
      const axiosError = error as AxiosError<{ detail: string }>;
      if (axiosError.response?.status === 404) {
        // Session expired or not found
        sessionManager.clear();
        throw new Error('Session expired. Please upload the document again.');
      } else if (axiosError.response?.status === 400) {
        throw new Error('Invalid request. Please check your question.');
      } else if (axiosError.response?.data?.detail) {
        throw new Error(axiosError.response.data.detail);
      }
    }
    console.error('[API] Error in chat:', error);
    throw new Error('Failed to process your question. Please try again.');
  }
};

/**
 * Clear the current chat session on the backend
 * Also clears localStorage
 */
export const clearChatSession = async (): Promise<void> => {
  if (isMockMode) {
    sessionManager.clear();
    mockConversationLength = 0;
    console.log('[API] Mock mode enabled. Session cleared locally.');
    return;
  }

  try {
    const sessionId = sessionManager.get();
    
    if (!sessionId) {
      console.log('[API] No session to clear');
      return;
    }

    console.log('[API] Clearing session:', sessionId);

    await apiClient.delete(`/v1/chat/session/${sessionId}`);

    // Clear from localStorage
    sessionManager.clear();
    
    console.log('[API] Session cleared successfully');
  } catch (error) {
    console.error('[API] Error clearing session:', error);
    // Clear localStorage anyway
    sessionManager.clear();
  }
};

/**
 * Check if a session exists and is valid
 */
export const checkSessionStatus = async (sessionId: string): Promise<any> => {
  try {
    const response = await apiClient.get(`/v1/sessions/${sessionId}`);
    return response.data;
  } catch (error) {
    console.error('[API] Error checking session status:', error);
    throw error;
  }
};

/**
 * Health check endpoint
 */
export const checkHealth = async (): Promise<{ status: string }> => {
  if (isMockMode) {
    return { status: 'ok-mock' };
  }

  try {
    const response = await apiClient.get<{ status: string }>('/healthz');
    return response.data;
  } catch (error) {
    console.error('[API] Health check failed:', error);
    throw error;
  }
};

export default {
  analyzeDocument,
  chatWithDocument,
  clearChatSession,
  checkSessionStatus,
  checkHealth,
  sessionManager,
};
