import { useState } from 'react';
import DocumentUpload from './components/DocumentUpload';
import DocumentViewer from './components/DocumentViewer';
import ChatPanel from './components/ChatPanel';
import { ActiveHighlight, UnifiedDocumentAnalysis } from './types';
import { analyzeDocument, sessionManager } from './services/api';
import './App.css';

const isDemo = import.meta.env.VITE_USE_MOCK_API === 'true';
const SAMPLE_PDF = 'Community_Health_Grant_2026.pdf';

function App() {
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [showAnalysis, setShowAnalysis] = useState(false);
  const [activeHighlight, setActiveHighlight] = useState<ActiveHighlight | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<UnifiedDocumentAnalysis | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleFileSelect = (file: File) => {
    setUploadedFile(file);
    setShowAnalysis(false);
    setActiveHighlight(null);
    setAnalysisResult(null);
    setError(null);
  };

  const handleUseSample = async () => {
    try {
      const response = await fetch(`${import.meta.env.BASE_URL}sample/${SAMPLE_PDF}`);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const blob = await response.blob();
      handleFileSelect(new File([blob], SAMPLE_PDF, { type: 'application/pdf' }));
    } catch (err) {
      setError(`Could not load the sample document: ${err instanceof Error ? err.message : err}`);
    }
  };

  const handleStartAnalysis = async () => {
    if (!uploadedFile) return;

    setIsAnalyzing(true);
    setError(null);

    try {
      console.log('[App] Starting document analysis...');
      
      // Call API to analyze document - this also saves session_id to localStorage
      const result = await analyzeDocument(uploadedFile);
      
      console.log('[App] Analysis complete. Session ID:', result.session_id);
      setAnalysisResult(result);
      setShowAnalysis(true);
      
    } catch (err) {
      console.error('[App] Error analyzing document:', err);
      setError(err instanceof Error ? err.message : 'Failed to analyze document');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleUploadAnother = () => {
    // Clear session when uploading new document
    sessionManager.clear();
    setUploadedFile(null);
    setShowAnalysis(false);
    setActiveHighlight(null);
    setAnalysisResult(null);
    setError(null);
  };

  const handleTagClick = (highlight: ActiveHighlight) => {
    setActiveHighlight(highlight);
  };

  return (
    <div className="app">
      <header className="app-header">
        <div className="header-content">
          <div className="logo-section">
            <div className="logo">
              <span className="logo-text">DocuAssist AI</span>
            </div>
            <div className="powered-by">
              Powered by <span className="nvidia-brand">NVIDIA NIM</span>
            </div>
          </div>
          <p className="tagline">
            Intelligent Document Understanding for Nonprofits & Social Enterprises
          </p>
        </div>
      </header>

      {isDemo && (
        <div className="demo-banner" role="note">
          <strong>Demo mode:</strong> this page runs without a backend, so the analysis and chat
          answers are built-in sample data, not a live model.{' '}
          <a href="https://github.com/RayHu64/DocuAssist-AI" target="_blank" rel="noreferrer">
            View the source
          </a>
        </div>
      )}

      <main className="app-main">
        {!uploadedFile ? (
          <div className="container">
            <div className="welcome-section fade-in">
              <h1>Transform Complex Documents into Actionable Insights</h1>
              <p className="subtitle">
                Upload grant applications, financial templates, or compliance documents
                to receive instant analysis, extracted data, and clear next steps.
              </p>
            </div>
            <DocumentUpload onFileSelect={handleFileSelect} isProcessing={false} />
            {isDemo && (
              <div className="sample-cta">
                <button type="button" className="sample-button" onClick={handleUseSample}>
                  No PDF handy? Try a sample grant document
                </button>
                {error && <p className="sample-error">{error}</p>}
              </div>
            )}
          </div>
        ) : !showAnalysis ? (
          <div className="container">
            <div className="file-ready-section fade-in">
              <div className="file-info-card">
                <div className="file-icon">📄</div>
                <div className="file-details">
                  <h3>Document Ready</h3>
                  <p className="file-name">{uploadedFile.name}</p>
                  <p className="file-size">
                    {(uploadedFile.size / 1024).toFixed(2)} KB
                  </p>
                </div>
              </div>
              
              {error && (
                <div className="error-message">
                  <span className="error-icon">⚠️</span>
                  {error}
                </div>
              )}
              
              <div className="action-buttons">
                <button 
                  className="analyze-btn"
                  onClick={handleStartAnalysis}
                  disabled={isAnalyzing}
                >
                  {isAnalyzing ? 'Analyzing...' : 'Start Analysis'}
                </button>
                <button 
                  className="upload-another-btn"
                  onClick={handleUploadAnother}
                  disabled={isAnalyzing}
                >
                  Upload Another File
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="analysis-container">
            <div className="analysis-header">
              <button 
                className="upload-another-btn-small"
                onClick={handleUploadAnother}
              >
                Upload Another
              </button>
            </div>
            <div className="split-view">
              <div className="document-panel">
                <DocumentViewer 
                  file={uploadedFile} 
                  activeHighlight={activeHighlight}
                />
              </div>
              <div className="chat-panel-container">
                <ChatPanel 
                  onTagClick={handleTagClick}
                  analysisResult={analysisResult}
                />
              </div>
            </div>
          </div>
        )}
      </main>

      <footer className="app-footer">
        <div className="container">
        </div>
      </footer>
    </div>
  );
}

export default App;
