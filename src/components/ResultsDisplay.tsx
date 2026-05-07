import React, { useState } from 'react';
import { ProcessingResult } from '../types';
import './ResultsDisplay.css';

interface ResultsDisplayProps {
  result: ProcessingResult | null;
}

const ResultsDisplay: React.FC<ResultsDisplayProps> = ({ result }) => {
  const [activeTab, setActiveTab] = useState<'summary' | 'extracted' | 'actions'>('summary');

  if (!result) {
    return null;
  }

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'high':
      case 'critical':
        return '#ff6b6b';
      case 'medium':
      case 'important':
        return '#ffa94d';
      case 'low':
      case 'informational':
        return '#51cf66';
      default:
        return 'var(--text-secondary)';
    }
  };

  return (
    <div className="results-display">
      <div className="results-header">
        <h2>Analysis Results</h2>
        <div className="document-classification">
          <span className="classification-label">Category:</span>
          <span className="classification-value">{result.classification.category}</span>
          <span className="classification-confidence">
            {Math.round(result.classification.confidence * 100)}% confidence
          </span>
        </div>
      </div>

      <div className="results-tabs">
        <button
          className={`tab-button ${activeTab === 'summary' ? 'active' : ''}`}
          onClick={() => setActiveTab('summary')}
        >
          Summary
        </button>
        <button
          className={`tab-button ${activeTab === 'extracted' ? 'active' : ''}`}
          onClick={() => setActiveTab('extracted')}
        >
          Extracted Data
        </button>
        <button
          className={`tab-button ${activeTab === 'actions' ? 'active' : ''}`}
          onClick={() => setActiveTab('actions')}
        >
          Action Items
        </button>
      </div>

      <div className="results-content">
        {activeTab === 'summary' && (
          <div className="summary-section fade-in">
            <h3>{result.summary.title}</h3>
            
            <div className="key-points">
              <h4>Key Points</h4>
              <ul>
                {result.summary.keyPoints.map((point, index) => (
                  <li key={index}>{point}</li>
                ))}
              </ul>
            </div>

            <div className="sections">
              {result.summary.sections.map((section, index) => (
                <div 
                  key={index} 
                  className={`section-card importance-${section.importance}`}
                >
                  <div className="section-header">
                    <h4>{section.title}</h4>
                    <span className="importance-badge" style={{ 
                      backgroundColor: getPriorityColor(section.importance) 
                    }}>
                      {section.importance}
                    </span>
                  </div>
                  <p>{section.content}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'extracted' && (
          <div className="extracted-section fade-in">
            <div className="extracted-category">
              <h4>Deadlines</h4>
              <div className="deadline-list">
                {result.extractedData.deadlines.map((deadline, index) => (
                  <div key={index} className="deadline-card">
                    <div className="deadline-header">
                      <span className="deadline-date">{deadline.date}</span>
                      <span 
                        className="priority-badge"
                        style={{ backgroundColor: getPriorityColor(deadline.priority) }}
                      >
                        {deadline.priority}
                      </span>
                    </div>
                    <p className="deadline-description">{deadline.description}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="extracted-category">
              <h4>Eligibility Requirements</h4>
              <ul className="eligibility-list">
                {result.extractedData.eligibility.map((req, index) => (
                  <li key={index}>{req}</li>
                ))}
              </ul>
            </div>

            <div className="extracted-category">
              <h4>Financial Figures</h4>
              <div className="financial-list">
                {result.extractedData.financialFigures.map((figure, index) => (
                  <div key={index} className="financial-card">
                    <div className="financial-amount">
                      {figure.currency} {figure.amount.toLocaleString()}
                    </div>
                    <div className="financial-label">{figure.label}</div>
                    <div className="financial-context">{figure.context}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'actions' && (
          <div className="actions-section fade-in">
            <h3>Next Steps</h3>
            <p className="actions-intro">
              Follow these actionable steps to proceed with your application:
            </p>
            
            <div className="action-items">
              {result.actionableSteps.map((step) => (
                <div key={step.id} className={`action-card priority-${step.priority}`}>
                  <div className="action-header">
                    <div className="action-title-row">
                      <input 
                        type="checkbox" 
                        checked={step.completed}
                        readOnly
                        className="action-checkbox"
                      />
                      <h4>{step.title}</h4>
                    </div>
                    <div className="action-meta">
                      <span 
                        className="priority-badge"
                        style={{ backgroundColor: getPriorityColor(step.priority) }}
                      >
                        {step.priority}
                      </span>
                      <span className="estimated-time">{step.estimatedTime}</span>
                    </div>
                  </div>
                  <p className="action-description">{step.description}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ResultsDisplay;
