import { useState, useEffect, useRef } from 'react';
import { ActiveHighlight } from '../types';
import './DocumentViewer.css';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

// Set up the worker
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface DocumentViewerProps {
  file: File | null;
  activeHighlight: ActiveHighlight | null;
}

interface HighlightBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

function DocumentViewer({ file, activeHighlight }: DocumentViewerProps) {
  const [showHighlightInfo, setShowHighlightInfo] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [numPages, setNumPages] = useState(0);
  const [highlightBoxes, setHighlightBoxes] = useState<HighlightBox[]>([]);
  const [isRendering, setIsRendering] = useState(false);
  const [scale, setScale] = useState(1.5);
  
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const textLayerRef = useRef<HTMLDivElement>(null);
  const pdfDocRef = useRef<any>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Load PDF
  useEffect(() => {
    if (file) {
      loadPdf(file);
    }
    return () => {
      if (pdfDocRef.current) {
        pdfDocRef.current.destroy();
        pdfDocRef.current = null;
      }
    };
  }, [file]);

  const loadPdf = async (pdfFile: File) => {
    try {
      setIsRendering(true);
      const arrayBuffer = await pdfFile.arrayBuffer();
      const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
      const pdf = await loadingTask.promise;
      pdfDocRef.current = pdf;
      setNumPages(pdf.numPages);
      setCurrentPage(1);
      await renderPage(1);
      setIsRendering(false);
    } catch (error) {
      console.error('Error loading PDF:', error);
      setIsRendering(false);
    }
  };

  const renderPage = async (pageNum: number) => {
    if (!pdfDocRef.current || !canvasRef.current) return;

    try {
      const page = await pdfDocRef.current.getPage(pageNum);
      const viewport = page.getViewport({ scale });
      
      const canvas = canvasRef.current;
      const context = canvas.getContext('2d');
      if (!context) return;

      canvas.height = viewport.height;
      canvas.width = viewport.width;

      const renderContext = {
        canvasContext: context,
        viewport: viewport,
      };

      await page.render(renderContext).promise;
      
      // Extract text for highlighting
      const textContent = await page.getTextContent();
      if (textLayerRef.current) {
        textLayerRef.current.innerHTML = '';
        
        // Store text items for highlighting
        textContent.items.forEach((item: any) => {
          const textDiv = document.createElement('div');
          textDiv.textContent = item.str;
          textDiv.style.position = 'absolute';
          textDiv.style.left = `${item.transform[4] * scale}px`;
          textDiv.style.top = `${viewport.height - item.transform[5] * scale}px`;
          textDiv.style.fontSize = `${Math.sqrt(item.transform[0] * item.transform[0] + item.transform[1] * item.transform[1]) * scale}px`;
          textDiv.style.fontFamily = item.fontName;
          textDiv.style.opacity = '0'; // Hidden but searchable
          textDiv.style.pointerEvents = 'none';
          textDiv.className = 'pdf-text-item';
          textLayerRef.current?.appendChild(textDiv);
        });
      }
      
      // Re-apply highlights if active
      if (activeHighlight) {
        highlightKeywords(activeHighlight.keywords);
      }
    } catch (error) {
      console.error('Error rendering page:', error);
    }
  };

  // Handle page changes when activeHighlight changes - auto-navigate to keyword
  useEffect(() => {
    if (activeHighlight && pdfDocRef.current) {
      setShowHighlightInfo(true);
      
      // If a specific page is provided, go there
      if (activeHighlight.pageNumber && activeHighlight.pageNumber !== currentPage) {
        setCurrentPage(activeHighlight.pageNumber);
        renderPage(activeHighlight.pageNumber);
      } else if (activeHighlight.pageNumber && activeHighlight.pageNumber === currentPage) {
        // Already on the correct page, just highlight
        highlightKeywords(activeHighlight.keywords);
      } else {
        // Otherwise, search for the keyword across all pages
        findKeywordInPages(activeHighlight.keywords);
      }
    } else {
      setHighlightBoxes([]);
      setShowHighlightInfo(false);
    }
  }, [activeHighlight]);

  const findKeywordInPages = async (keywords: string[]) => {
    if (!pdfDocRef.current || numPages === 0) return;

    try {
      setIsRendering(true); // Show loading indicator while searching
      
      // Search through all pages to find the first occurrence
      for (let pageNum = 1; pageNum <= numPages; pageNum++) {
        const page = await pdfDocRef.current.getPage(pageNum);
        const textContent = await page.getTextContent();
        
        // Check if any keyword exists on this page
        const pageText = textContent.items.map((item: any) => item.str).join(' ').toLowerCase();
        const foundKeyword = keywords.some(keyword => 
          pageText.includes(keyword.toLowerCase())
        );

        if (foundKeyword) {
          // Found it! Navigate to this page
          if (pageNum !== currentPage) {
            setCurrentPage(pageNum);
            await renderPage(pageNum);
          } else {
            // Already on this page, just highlight
            highlightKeywords(keywords);
          }
          setIsRendering(false);
          return; // Stop searching
        }
      }
      
      // If no keyword found on any page, just highlight on current page
      highlightKeywords(keywords);
      setIsRendering(false);
    } catch (error) {
      console.error('Error finding keyword in pages:', error);
      highlightKeywords(keywords);
      setIsRendering(false);
    }
  };

  const highlightKeywords = (keywords: string[]) => {
    if (!textLayerRef.current || !canvasRef.current) {
      setHighlightBoxes([]);
      return;
    }

    const boxes: HighlightBox[] = [];
    const textDivs = textLayerRef.current.querySelectorAll('.pdf-text-item');
    const canvasRect = canvasRef.current.getBoundingClientRect();
    const canvasWidth = canvasRef.current.width;
    const canvasHeight = canvasRef.current.height;

    textDivs.forEach((div) => {
      const text = (div.textContent || '').trim(); // Remove whitespace
      const textLower = text.toLowerCase();
      
      // Skip empty or whitespace-only text
      if (!text || text.length === 0) return;
      
      keywords.forEach((keyword) => {
        const keywordLower = keyword.toLowerCase().trim();
        
        // Skip empty keywords
        if (!keywordLower) return;
        
        // Check if keyword exists in text
        if (textLower.includes(keywordLower)) {
          const rect = div.getBoundingClientRect();
          
          // Skip if dimensions are invalid
          if (rect.width <= 0 || rect.height <= 0) return;
          
          // Calculate position relative to canvas
          const left = rect.left - canvasRect.left;
          const top = rect.top - canvasRect.top;
          const width = rect.width;
          const height = rect.height;
          
          // Only add if within canvas bounds (with small margin)
          if (left >= -10 && left < canvasWidth && 
              top >= -10 && top < canvasHeight &&
              width > 0 && width < canvasWidth &&
              height > 0 && height < 100) { // Reasonable height limit
            
            boxes.push({
              left: Math.max(0, left),
              top: Math.max(0, top),
              width: Math.min(width, canvasWidth - left),
              height: Math.min(height, 100),
            });
          }
        }
      });
    });

    setHighlightBoxes(boxes);
    
    // Scroll to first highlight
    if (boxes.length > 0 && containerRef.current) {
      containerRef.current.scrollTo({
        top: Math.max(0, boxes[0].top - 100),
        behavior: 'smooth'
      });
    }
  };

  const handlePrevPage = () => {
    if (currentPage > 1) {
      const newPage = currentPage - 1;
      setCurrentPage(newPage);
      renderPage(newPage);
    }
  };

  const handleNextPage = () => {
    if (currentPage < numPages) {
      const newPage = currentPage + 1;
      setCurrentPage(newPage);
      renderPage(newPage);
    }
  };

  const handleZoomIn = () => {
    const newScale = Math.min(scale + 0.25, 3);
    setScale(newScale);
    setTimeout(() => renderPage(currentPage), 100);
  };

  const handleZoomOut = () => {
    const newScale = Math.max(scale - 0.25, 0.5);
    setScale(newScale);
    setTimeout(() => renderPage(currentPage), 100);
  };

  if (!file) {
    return (
      <div className="document-viewer">
        <div className="no-document">
          <div className="no-document-icon">📄</div>
          <p>No document loaded</p>
        </div>
      </div>
    );
  }

  return (
    <div className="document-viewer">
      {/* Header with Controls */}
      <div className="viewer-header">
        <span className="document-name">{file.name}</span>
        <div className="viewer-controls">
          <button onClick={handleZoomOut} disabled={scale <= 0.5} title="Zoom Out">−</button>
          <span className="zoom-level">{Math.round(scale * 100)}%</span>
          <button onClick={handleZoomIn} disabled={scale >= 3} title="Zoom In">+</button>
          <span className="page-separator">|</span>
          <button onClick={handlePrevPage} disabled={currentPage <= 1} title="Previous Page">←</button>
          <span className="page-info">
            {currentPage} / {numPages}
          </span>
          <button onClick={handleNextPage} disabled={currentPage >= numPages} title="Next Page">→</button>
        </div>
        {activeHighlight && (
          <div className="highlight-indicator">
            <span className="highlight-badge">
              Highlighting: {activeHighlight.keywords.slice(0, 3).join(', ')}
              {activeHighlight.keywords.length > 3 && '...'}
            </span>
          </div>
        )}
      </div>

      {/* Highlight Info Overlay */}
      {activeHighlight && showHighlightInfo && (
        <div className="highlight-info-overlay">
          <button 
            className="close-highlight-info"
            onClick={() => setShowHighlightInfo(false)}
          >
            ×
          </button>
          <div className="highlight-info-content">
            <h4>Highlighting Keywords</h4>
            <p className="highlight-page">Found on Page {currentPage}</p>
            <div className="highlight-keywords">
              <div className="keyword-list">
                {activeHighlight.keywords.map((keyword, idx) => (
                  <span key={idx} className="keyword-tag">{keyword}</span>
                ))}
              </div>
            </div>
            {activeHighlight.additionalInfo && (
              <p className="highlight-additional-info">
                {activeHighlight.additionalInfo}
              </p>
            )}
          </div>
        </div>
      )}

      {/* PDF Canvas with Highlights */}
      <div className="viewer-content" ref={containerRef}>
        {isRendering && (
          <div className="loading-pdf">
            <div className="spinner"></div>
            <p>Loading PDF...</p>
          </div>
        )}
        
        <div className="pdf-canvas-container">
          {/* Highlight boxes */}
          {highlightBoxes.map((box, idx) => (
            <div
              key={idx}
              className="highlight-box"
              style={{
                position: 'absolute',
                left: `${box.left}px`,
                top: `${box.top}px`,
                width: `${box.width}px`,
                height: `${box.height}px`,
                backgroundColor: 'rgba(118, 185, 0, 0.3)', // NVIDIA green with transparency
                border: '1px solid rgba(118, 185, 0, 0.6)',
                pointerEvents: 'none',
                zIndex: 10,
              }}
            />
          ))}
          
          {/* PDF Canvas */}
          <canvas ref={canvasRef} className="pdf-canvas" />
          
          {/* Hidden text layer for text extraction */}
          <div ref={textLayerRef} className="text-layer" style={{ position: 'absolute', top: 0, left: 0 }} />
        </div>
      </div>

      {/* Search Indicator - Fixed at bottom */}
      {highlightBoxes.length > 0 && activeHighlight && (
        <div className="search-indicator">
          Found {highlightBoxes.length} match{highlightBoxes.length !== 1 ? 'es' : ''} for: <strong>{activeHighlight.keywords.slice(0, 2).join(', ')}{activeHighlight.keywords.length > 2 ? '...' : ''}</strong>
        </div>
      )}
    </div>
  );
}

export default DocumentViewer;
