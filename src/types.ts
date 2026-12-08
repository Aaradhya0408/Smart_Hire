export type InterviewMode = 'Technical' | 'HR' | 'Behavioral';
export type DifficultyLevel = 'easy' | 'medium' | 'hard';
export type InterviewStatus = 'Incompleted' | 'completed';
export type PlanTier = 'free' | 'starter' | 'pro' | 'unlimited';

export interface UserProfile {
  _id: string;
  name: string;
  email: string;
  provider: 'local' | 'google' | 'demo';
  credits: number;
  plan: PlanTier;
  createdAt: string;
}

export interface InterviewQuestion {
  question: string;
  difficulty: DifficultyLevel;
  timeLimit: number;
  focusArea?: string;
  expectedKeyPoints?: string[];
  answer?: string;
  feedback?: string;
  strength?: string;
  improvementTip?: string;
  idealAnswerSummary?: string;
  followUpPrompt?: string;
  score: number;
  confidence: number;
  communication: number;
  correctness: number;
  timeTaken?: number;
}

export interface InterviewSessionData {
  interviewId: string;
  creditsLeft?: number;
  userName: string;
  role: string;
  experience: string;
  mode: InterviewMode;
  questions: InterviewQuestion[];
  status?: InterviewStatus;
}

export interface InterviewReportData {
  _id?: string;
  role?: string;
  experience?: string;
  mode?: InterviewMode;
  status?: InterviewStatus;
  createdAt?: string;
  finalScore: number;
  confidence: number;
  communication: number;
  correctness: number;
  overallAdvice?: string;
  questionWiseScore: InterviewQuestion[];
}

export interface InterviewSummaryItem {
  _id: string;
  role: string;
  experience: string;
  mode: InterviewMode;
  finalScore: number;
  status: InterviewStatus;
  questionCount: number;
  answeredCount: number;
  createdAt: string;
}

export interface CreditPlan {
  id: PlanTier;
  name: string;
  audience: string;
  priceLabel: string;
  credits: number;
  sessionsLabel: string;
  features: string[];
}

export interface CreditTransaction {
  _id: string;
  userId: string;
  planId: string;
  planName: string;
  creditsAdded: number;
  amountLabel: string;
  status: 'completed';
  createdAt: string;
}
