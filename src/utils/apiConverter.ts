import { UnifiedDocumentAnalysis, ProcessingResult, InsightPriority } from '../types';

/**
 * Convert API response (UnifiedDocumentAnalysis) to legacy UI format (ProcessingResult)
 * This allows us to keep the existing UI components without major refactoring
 */
export const convertApiResponseToProcessingResult = (
  apiResponse: UnifiedDocumentAnalysis
): ProcessingResult => {
  // Helper to map priority
  const mapPriority = (priority: InsightPriority): 'high' | 'medium' | 'low' => {
    if (priority === 'critical') return 'high';
    if (priority === 'important') return 'medium';
    return 'low';
  };

  // Convert categorized insights to sections
  const sections = [
    ...apiResponse.categorized_insights.critical.map((insight) => ({
      title: insight.label,
      content: insight.description,
      importance: 'critical' as const,
    })),
    ...apiResponse.categorized_insights.important.map((insight) => ({
      title: insight.label,
      content: insight.description,
      importance: 'important' as const,
    })),
    ...apiResponse.categorized_insights.informational.map((insight) => ({
      title: insight.label,
      content: insight.description,
      importance: 'informational' as const,
    })),
  ];

  // Extract deadlines from extracted_data
  const deadlines = apiResponse.extracted_data
    .filter((item) => item.name.toLowerCase().includes('deadline') || item.name.toLowerCase().includes('date'))
    .map((item, index) => ({
      description: item.name,
      date: item.value,
      priority: index === 0 ? ('high' as const) : ('medium' as const),
    }));

  // Extract financial figures from extracted_data
  const financialFigures = apiResponse.extracted_data
    .filter((item) => item.value.includes('$') || item.name.toLowerCase().includes('amount') || item.name.toLowerCase().includes('funding'))
    .map((item) => {
      // Try to parse the amount
      const amountMatch = item.value.match(/\$?([\d,]+)/);
      const amount = amountMatch ? parseFloat(amountMatch[1].replace(/,/g, '')) : 0;
      
      return {
        label: item.name,
        amount,
        currency: '$',
        context: item.value,
      };
    });

  // Extract eligibility from extracted_data or categorized_insights
  const eligibility = [
    ...apiResponse.extracted_data
      .filter((item) => item.name.toLowerCase().includes('eligibility') || item.name.toLowerCase().includes('requirement'))
      .map((item) => item.value),
    ...apiResponse.categorized_insights.important
      .filter((insight) => insight.label.toLowerCase().includes('eligibility'))
      .map((insight) => insight.description),
  ];

  // Convert recommended_next_steps to actionable steps
  const actionableSteps = apiResponse.recommended_next_steps.map((step, index) => ({
    id: `step-${index + 1}`,
    title: step.action,
    description: step.rationale || '',
    priority: mapPriority(step.priority),
    estimatedTime: step.due_date || 'Not specified',
    completed: false,
  }));

  return {
    document: {
      id: apiResponse.document_id,
      name: apiResponse.document_name,
      size: apiResponse.document_size,
      type: apiResponse.document_type,
      uploadedAt: new Date(apiResponse.uploadedAt),
    },
    classification: {
      category: apiResponse.category,
      confidence: apiResponse.confidence,
      subcategories: apiResponse.subcategories,
    },
    summary: {
      title: apiResponse.title,
      sections,
      keyPoints: apiResponse.key_highlights,
    },
    extractedData: {
      deadlines: deadlines.length > 0 ? deadlines : [
        {
          description: 'Review document for specific deadlines',
          date: 'To be determined',
          priority: 'medium' as const,
        },
      ],
      eligibility: eligibility.length > 0 ? eligibility : [
        'Review document for eligibility requirements',
      ],
      financialFigures: financialFigures.length > 0 ? financialFigures : [],
    },
    actionableSteps: actionableSteps.length > 0 ? actionableSteps : [
      {
        id: 'step-1',
        title: 'Review Document',
        description: 'Carefully review the document content',
        priority: 'high',
        estimatedTime: '30 minutes',
        completed: false,
      },
    ],
    pipelineStatus: [],
  };
};
