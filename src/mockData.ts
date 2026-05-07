import { ProcessingResult, PipelineStatus, PipelineStage } from './types';

// Mock data for demonstration purposes
export const generateMockResult = (fileName: string): ProcessingResult => {
  return {
    document: {
      id: `doc-${Date.now()}`,
      name: fileName,
      size: 1024 * 1024 * 2.5, // 2.5 MB
      type: 'application/pdf',
      uploadedAt: new Date(),
    },
    classification: {
      category: 'Grant Application',
      confidence: 0.92,
      subcategories: ['Non-Profit Funding', 'Social Enterprise', 'Community Development'],
    },
    summary: {
      title: 'Community Health Initiative Grant Application',
      keyPoints: [
        'Focus on underserved communities in urban areas',
        'Requested funding amount: $250,000 over 2 years',
        'Must demonstrate 3+ years of operational history',
        'Quarterly reporting required with specific KPIs',
        'Application deadline: December 15, 2025',
      ],
      sections: [
        {
          title: 'Program Overview',
          content: 'This grant supports community health initiatives aimed at improving healthcare access in underserved urban neighborhoods. The program requires demonstrated impact and sustainable operational models.',
          importance: 'critical',
        },
        {
          title: 'Eligibility Criteria',
          content: 'Organizations must be registered 501(c)(3) nonprofits with at least 3 years of operational history. Geographic focus on target communities is required, along with proven community partnerships.',
          importance: 'critical',
        },
        {
          title: 'Funding Details',
          content: 'Awards range from $100,000 to $500,000 over 1-2 years. Multi-year funding available for high-performing organizations. Matching funds of 25% required.',
          importance: 'important',
        },
        {
          title: 'Reporting Requirements',
          content: 'Quarterly progress reports required, including financial statements, program metrics, and community impact assessments. Annual site visits may be conducted.',
          importance: 'informational',
        },
      ],
    },
    extractedData: {
      deadlines: [
        {
          description: 'Application Submission Deadline',
          date: 'December 15, 2025',
          priority: 'high',
        },
        {
          description: 'Letter of Intent (Optional)',
          date: 'November 1, 2025',
          priority: 'medium',
        },
        {
          description: 'Budget Template Submission',
          date: 'December 15, 2025',
          priority: 'high',
        },
        {
          description: 'References Required',
          date: 'December 10, 2025',
          priority: 'medium',
        },
      ],
      eligibility: [
        'Must be a registered 501(c)(3) nonprofit organization',
        'Minimum 3 years of operational history required',
        'Geographic focus on urban underserved communities',
        'Annual operating budget between $200K - $5M',
        'Strong community partnerships and support letters',
        'Demonstrated track record of program impact',
        'Financial audit from the past fiscal year',
      ],
      financialFigures: [
        {
          label: 'Maximum Award',
          amount: 500000,
          currency: '$',
          context: 'Per organization over 2 years',
        },
        {
          label: 'Minimum Award',
          amount: 100000,
          currency: '$',
          context: 'Per organization over 1 year',
        },
        {
          label: 'Matching Requirement',
          amount: 25,
          currency: '%',
          context: 'Of total grant amount',
        },
        {
          label: 'Indirect Costs',
          amount: 15,
          currency: '%',
          context: 'Maximum allowed rate',
        },
      ],
    },
    actionableSteps: [
      {
        id: 'step-1',
        title: 'Verify Organizational Eligibility',
        description: 'Confirm your organization meets all eligibility criteria including 501(c)(3) status, 3-year operational history, and geographic focus requirements.',
        priority: 'high',
        estimatedTime: '30 minutes',
        completed: false,
      },
      {
        id: 'step-2',
        title: 'Gather Required Documentation',
        description: 'Collect IRS determination letter, financial audit, board list, and community support letters. Ensure all documents are current and properly formatted.',
        priority: 'high',
        estimatedTime: '2-3 hours',
        completed: false,
      },
      {
        id: 'step-3',
        title: 'Submit Letter of Intent (Optional)',
        description: 'Consider submitting a letter of intent by November 1st to receive early feedback and increase your chances of success.',
        priority: 'medium',
        estimatedTime: '1 hour',
        completed: false,
      },
      {
        id: 'step-4',
        title: 'Prepare Detailed Budget',
        description: 'Complete the required budget template with line-item details, matching fund sources, and justifications. Include both direct and indirect costs.',
        priority: 'high',
        estimatedTime: '4-6 hours',
        completed: false,
      },
      {
        id: 'step-5',
        title: 'Secure References',
        description: 'Contact and confirm availability of 3 professional references by December 10th. Provide them with context about the grant opportunity.',
        priority: 'medium',
        estimatedTime: '1 hour',
        completed: false,
      },
      {
        id: 'step-6',
        title: 'Write Program Narrative',
        description: 'Develop comprehensive responses to all application questions focusing on community impact, sustainability, and measurable outcomes.',
        priority: 'high',
        estimatedTime: '8-10 hours',
        completed: false,
      },
      {
        id: 'step-7',
        title: 'Review and Submit Application',
        description: 'Conduct internal review, address any gaps, and submit complete application package by December 15th deadline.',
        priority: 'high',
        estimatedTime: '2-3 hours',
        completed: false,
      },
    ],
    pipelineStatus: [],
  };
};

// Simulate pipeline processing
export const simulatePipelineProgress = (
  onUpdate: (status: PipelineStatus[]) => void,
  onComplete: () => void
) => {
  const stages: PipelineStage[] = [
    'upload',
    'parse',
    'ocr',
    'chunk',
    'embed',
    'store',
    'retrieve',
    're-rank',
    'llm',
    'ui',
  ];

  let currentStageIndex = 0;
  const statusArray: PipelineStatus[] = stages.map((stage) => ({
    stage,
    status: 'pending',
    progress: 0,
  }));

  const processNextStage = () => {
    if (currentStageIndex >= stages.length) {
      onComplete();
      return;
    }

    const currentStage = stages[currentStageIndex];
    
    // Mark current stage as processing
    statusArray[currentStageIndex] = {
      stage: currentStage,
      status: 'processing',
      progress: 0,
      message: `Processing ${currentStage}...`,
    };
    onUpdate([...statusArray]);

    // Simulate progress
    let progress = 0;
    const progressInterval = setInterval(() => {
      progress += 10;
      statusArray[currentStageIndex] = {
        stage: currentStage,
        status: 'processing',
        progress,
        message: `Processing ${currentStage}...`,
      };
      onUpdate([...statusArray]);

      if (progress >= 100) {
        clearInterval(progressInterval);
        
        // Mark as completed
        statusArray[currentStageIndex] = {
          stage: currentStage,
          status: 'completed',
          progress: 100,
          message: `${currentStage} completed`,
        };
        onUpdate([...statusArray]);

        // Move to next stage
        currentStageIndex++;
        setTimeout(processNextStage, 500);
      }
    }, 200);
  };

  // Start processing
  setTimeout(processNextStage, 500);
};
