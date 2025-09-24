export interface ErrorRecord {
  id: string;
  errorSignature: string;
  rawError: string;
  language?: string;
  framework?: string;
  createdAt: Date;
}

export interface Solution {
  id: string;
  errorRecordId: string;
  solutionText: string;
  code?: string;
  confidence: number;
  isVerified: boolean;
  createdAt: Date;
}

export interface ErrorPattern {
  id: string;
  pattern: string;
  commonSolutions: string[];
  frequency: number;
  lastSeen: Date;
}