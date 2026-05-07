import React from 'react';
import { PipelineStatus } from '../types';
import './PipelineVisualization.css';

interface PipelineVisualizationProps {
  pipelineStatus: PipelineStatus[];
}

const pipelineStages = [
  { id: 'upload', label: 'Upload', icon: '' },
  { id: 'parse', label: 'Parse', icon: '' },
  { id: 'ocr', label: 'OCR', icon: '' },
  { id: 'chunk', label: 'Chunk', icon: '' },
  { id: 'embed', label: 'Embed', icon: '' },
  { id: 'store', label: 'Store', icon: '' },
  { id: 'retrieve', label: 'Retrieve', icon: '' },
  { id: 're-rank', label: 'Re-rank', icon: '' },
  { id: 'llm', label: 'LLM', icon: '' },
  { id: 'ui', label: 'UI', icon: '' },
];

const PipelineVisualization: React.FC<PipelineVisualizationProps> = ({ pipelineStatus }) => {
  const getStageStatus = (stageId: string) => {
    const status = pipelineStatus.find(s => s.stage === stageId);
    return status?.status || 'pending';
  };

  const getStageProgress = (stageId: string) => {
    const status = pipelineStatus.find(s => s.stage === stageId);
    return status?.progress || 0;
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'completed':
        return '✓';
      case 'processing':
        return '⟳';
      case 'error':
        return '✗';
      default:
        return '○';
    }
  };

  return (
    <div className="pipeline-visualization">
      <h2>Processing Pipeline</h2>
      <div className="pipeline-container">
        {pipelineStages.map((stage, index) => {
          const status = getStageStatus(stage.id);
          const progress = getStageProgress(stage.id);

          return (
            <React.Fragment key={stage.id}>
              <div className={`pipeline-stage ${status}`}>
                <div className="stage-icon">{stage.icon}</div>
                <div className="stage-label">{stage.label}</div>
                <div className="stage-status-icon">{getStatusIcon(status)}</div>
                
                {status === 'processing' && (
                  <div className="stage-progress">
                    <div 
                      className="stage-progress-bar"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                )}
              </div>
              
              {index < pipelineStages.length - 1 && (
                <div className={`pipeline-connector ${status === 'completed' ? 'completed' : ''}`}>
                  <div className="connector-line" />
                  <div className="connector-arrow">→</div>
                </div>
              )}
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
};

export default PipelineVisualization;
