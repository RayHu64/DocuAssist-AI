import { useState, useRef, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { HighlightTag, ActiveHighlight, UnifiedDocumentAnalysis, ChatReference } from '../types';
import { chatWithDocument, sessionManager } from '../services/api';
import './ChatPanel.css';

interface Message {
  id: string;
  text: string;
  sender: 'user' | 'ai';
  timestamp: Date;
  tags?: HighlightTag[];
  references?: ChatReference[];
}

interface ChatPanelProps {
  onTagClick: (highlight: ActiveHighlight) => void;
  analysisResult: UnifiedDocumentAnalysis | null;
}

function ChatPanel({ onTagClick, analysisResult }: ChatPanelProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Initialize chat with analysis result
  useEffect(() => {
    if (analysisResult) {
      // Create comprehensive initial message with analysis results
      const initialMessageText = createAnalysisMessage(analysisResult);
      
      const initialMessage: Message = {
        id: '1',
        text: initialMessageText,
        sender: 'ai',
        timestamp: new Date(),
        tags: createInitialTags(analysisResult),
      };
      setMessages([initialMessage]);
    }
  }, [analysisResult]);

  const createAnalysisMessage = (result: UnifiedDocumentAnalysis): string => {
    let message = `# 📄 Document Analysis Complete\n\n`;
    message += `I've analyzed **"${result.title}"** (${result.page_count} pages).\n\n`;
    
    // Document Summary
    message += `## 📋 Document Summary\n\n`;
    message += `${result.summary}\n\n`;
    
    // Key Highlights
    if (result.key_highlights && result.key_highlights.length > 0) {
      message += `## ✨ Key Highlights\n\n`;
      result.key_highlights.forEach((highlight) => {
        message += `- ${highlight}\n`;
      });
      message += `\n`;
    }
    
    // Recommended Next Steps
    if (result.recommended_next_steps && result.recommended_next_steps.length > 0) {
      message += `## 🎯 Recommended Next Steps\n\n`;
      result.recommended_next_steps.forEach((step, idx) => {
        const priorityEmoji = step.priority === 'critical' ? '🔴' : step.priority === 'important' ? '🟡' : '🟢';
        message += `${idx + 1}. ${priorityEmoji} **${step.action}**\n`;
        if (step.rationale) {
          message += `   - ${step.rationale}\n`;
        }
      });
      message += `\n`;
    }
    
    message += `---\n\n`;
    message += `💬 Feel free to ask me any questions about this document! You can also click the tags below to explore specific sections.\n`;
    
    return message;
  };

  const createInitialTags = (result: UnifiedDocumentAnalysis): HighlightTag[] => {
    const tags: HighlightTag[] = [];
    
    // Helper function to find page number from references using chunk_id
    const findPageNumber = (chunkId: string | null | undefined): number | undefined => {
      if (!chunkId) return undefined;
      const reference = result.references.find(ref => ref.chunk_id === chunkId);
      return reference?.page_number || undefined;
    };
    
    // Helper function to extract keywords from label
    const extractKeywords = (label: string, preview: string | null | undefined): string[] => {
      // Use words from the label
      const labelWords = label.toLowerCase().split(/\s+/).filter(word => word.length > 3);
      
      // Also add words from preview if available
      if (preview) {
        const previewWords = preview.toLowerCase()
          .split(/\s+/)
          .filter(word => word.length > 4)
          .slice(0, 3); // Take first 3 meaningful words
        return [...labelWords, ...previewWords];
      }
      
      return labelWords;
    };
    
    // Add tags from categorized insights - CRITICAL
    result.categorized_insights.critical.slice(0, 3).forEach((insight, idx) => {
      const pageNumber = findPageNumber(insight.source_chunk_id);
      const reference = result.references.find(ref => ref.chunk_id === insight.source_chunk_id);
      const keywords = extractKeywords(insight.label, reference?.preview);
      
      tags.push({
        id: `critical-${idx}`,
        label: `🔴 ${insight.label}`,
        keywords: keywords,
        pageNumber: pageNumber,
        additionalInfo: insight.description,
      });
    });

    // Add tags from categorized insights - IMPORTANT
    result.categorized_insights.important.slice(0, 3).forEach((insight, idx) => {
      const pageNumber = findPageNumber(insight.source_chunk_id);
      const reference = result.references.find(ref => ref.chunk_id === insight.source_chunk_id);
      const keywords = extractKeywords(insight.label, reference?.preview);
      
      tags.push({
        id: `important-${idx}`,
        label: `🟡 ${insight.label}`,
        keywords: keywords,
        pageNumber: pageNumber,
        additionalInfo: insight.description,
      });
    });

    return tags.slice(0, 6); // Limit to 6 tags
  };

  const handleSend = async () => {
    if (!inputValue.trim()) return;

    const hasSession = sessionManager.exists();
    if (!hasSession) {
      setError('No active session. Please upload and analyze a document first.');
      return;
    }

    // Add user message
    const userMessage: Message = {
      id: Date.now().toString(),
      text: inputValue,
      sender: 'user',
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInputValue('');
    setIsTyping(true);
    setError(null);

    try {
      // Call real API
      const response = await chatWithDocument(inputValue);
      
      // Create tags from references if available
      const referenceTags = response.references ? createTagsFromReferences(response.references) : undefined;
      
      const aiMessage: Message = {
        id: (Date.now() + 1).toString(),
        text: response.answer,
        sender: 'ai',
        timestamp: new Date(),
        tags: referenceTags,
        references: response.references,
      };
      
      setMessages((prev) => [...prev, aiMessage]);
    } catch (err) {
      console.error('[ChatPanel] Error sending message:', err);
      setError(err instanceof Error ? err.message : 'Failed to send message');
      
      // Add error message to chat
      const errorMessage: Message = {
        id: (Date.now() + 1).toString(),
        text: `Sorry, I encountered an error: ${err instanceof Error ? err.message : 'Unknown error'}`,
        sender: 'ai',
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setIsTyping(false);
    }
  };

  const createTagsFromReferences = (references: ChatReference[]): HighlightTag[] => {
    return references
      .filter(ref => ref.tag || ref.content) // Only create tags if we have tag or content
      .map((ref, idx) => {
        // Use the tag field if available, otherwise extract from content
        const label = ref.tag || `Reference ${idx + 1}`;
        
        // Extract keywords from content for highlighting
        const keywords = extractKeywordsFromContent(ref.content, label);
        
        return {
          id: `ref-${ref.chunk_id}-${idx}`,
          label: capitalizeTag(label),
          keywords,
          pageNumber: ref.page_number || undefined,
          additionalInfo: ref.content,
        };
      });
  };

  const extractKeywordsFromContent = (content: string, tag: string): string[] => {
    // Extract meaningful words from content (longer than 3 characters)
    const contentWords = content
      .toLowerCase()
      .split(/\s+/)
      .filter(word => word.length > 3 && /^[a-z]+$/.test(word))
      .slice(0, 5); // Take first 5 meaningful words
    
    // Also include words from the tag
    const tagWords = tag
      .toLowerCase()
      .split(/[\s_-]+/)
      .filter(word => word.length > 2);
    
    // Combine and deduplicate
    return [...new Set([...tagWords, ...contentWords])];
  };

  const capitalizeTag = (tag: string): string => {
    return tag
      .split(/[\s_-]+/)
      .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
      .join(' ');
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleTagClickInternal = (tag: HighlightTag) => {
    onTagClick({
      tagId: tag.id,
      keywords: tag.keywords,
      pageNumber: tag.pageNumber,
      additionalInfo: tag.additionalInfo
    });
  };

  return (
    <div className="chat-panel">
      {/* Chat Header */}
      <div className="chat-header">
        <div className="chat-header-content">
          <div className="chat-icon">AI</div>
          <div>
            <h3>AI Assistant</h3>
            <p className="chat-status">Ready to help</p>
          </div>
        </div>
      </div>

      {/* Messages Area */}
      <div className="chat-messages">
        {messages.map((message) => (
          <div
            key={message.id}
            className={`message ${message.sender === 'user' ? 'message-user' : 'message-ai'}`}
          >
            <div className="message-avatar">
              {message.sender === 'user' ? 'U' : 'AI'}
            </div>
            <div className="message-content">
              <div className="message-text">
                {message.sender === 'ai' ? (
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>
                    {message.text}
                  </ReactMarkdown>
                ) : (
                  message.text
                )}
              </div>
              {message.tags && message.tags.length > 0 && (
                <div className="message-tags">
                  {message.tags.map((tag) => (
                    <button
                      key={tag.id}
                      className="tag-chip"
                      onClick={() => handleTagClickInternal(tag)}
                      title={tag.additionalInfo}
                    >
                      {tag.label}
                    </button>
                  ))}
                </div>
              )}
              <div className="message-time">
                {message.timestamp.toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </div>
            </div>
          </div>
        ))}

        {isTyping && (
          <div className="message message-ai">
            <div className="message-avatar">AI</div>
            <div className="message-content">
              <div className="typing-indicator">
                <span></span>
                <span></span>
                <span></span>
              </div>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input Area */}
      <div className="chat-input-area">
        {error && (
          <div className="chat-error">
            <span className="error-icon">⚠️</span>
            {error}
          </div>
        )}
        <div className="chat-input-row">
          <textarea
            className="chat-input"
            placeholder="Ask a question about your document..."
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyPress={handleKeyPress}
            rows={2}
          />
          <button
            className="chat-send-btn"
            onClick={handleSend}
            disabled={!inputValue.trim() || isTyping}
          >
            {isTyping ? 'Sending...' : 'Send'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default ChatPanel;
