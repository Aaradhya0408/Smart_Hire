export type InterviewMode = 'Technical' | 'HR' | 'Behavioral';
export type DifficultyLevel = 'easy' | 'medium' | 'hard';
export type InterviewStatus = 'Incompleted' | 'completed';
export type PlanTier = 'free' | 'starter' | 'pro' | 'unlimited';

export interface UserRecord {
  _id: string;
  name: string;
  email: string;
  passwordHash?: string;
  provider: 'local' | 'google' | 'demo';
  credits: number;
  plan: PlanTier;
  lastBonusClaimAt?: string;
  createdAt: string;
}

export interface SafeUser {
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

export interface InterviewRecord {
  _id: string;
  userId: string;
  role: string;
  experience: string;
  mode: InterviewMode;
  resumeText?: string;
  projects: string[];
  skills: string[];
  questions: InterviewQuestion[];
  finalScore: number;
  overallAdvice?: string;
  status: InterviewStatus;
  createdAt: string;
  updatedAt: string;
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
