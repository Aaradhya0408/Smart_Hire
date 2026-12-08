import { GoogleGenAI, Type, type GenerateContentParameters, type GenerateContentResponse } from '@google/genai';
import type { DifficultyLevel, InterviewMode, InterviewQuestion } from '../types.ts';

export class AiServiceError extends Error {
  public readonly statusCode: number;

  constructor(message: string, statusCode = 500) {
    super(message);
    this.name = 'AiServiceError';
    this.statusCode = statusCode;
  }
}

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new AiServiceError(
      'GEMINI_API_KEY is not configured. Add it in Settings > Secrets.',
      500
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const MODEL_FALLBACK_CHAIN = [
  'gemini-4-hydrogen',
  'gemini-3.8-flash',
  'gemini-3.5-flash',
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
];

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function extractUpstreamError(err: unknown): { code: number; message: string; transient: boolean } {
  const rawMessage = err instanceof Error ? err.message : String(err);
  let code = 500;
  let message = rawMessage;

  const statusProp = (err as { status?: number })?.status;
  if (typeof statusProp === 'number') {
    code = statusProp;
  }

  try {
    const jsonMatch = rawMessage.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]) as {
        error?: { code?: number; message?: string; status?: string };
      };
      if (parsed?.error) {
        if (typeof parsed.error.code === 'number') code = parsed.error.code;
        if (typeof parsed.error.message === 'string' && parsed.error.message.trim()) {
          message = parsed.error.message.trim();
        }
      }
    }
  } catch {
    // Keep original message if not JSON
  }

  const transient =
    code === 503 ||
    code === 429 ||
    code === 500 ||
    code === 404 ||
    /UNAVAILABLE|high demand|overloaded|RESOURCE_EXHAUSTED|quota|try again/i.test(message);

  if (code === 403 || code === 400 || /PERMISSION_DENIED|API_KEY_INVALID/i.test(message)) {
    message = 'Gemini API key is invalid or missing permissions. Check Settings > Secrets.';
    code = 403;
  } else if (code === 503 || /UNAVAILABLE|high demand|overloaded/i.test(message)) {
    message = 'The AI service is temporarily busy. Please try again in a few seconds.';
    code = 503;
  } else if (code === 429 || /RESOURCE_EXHAUSTED|quota/i.test(message)) {
    message = 'AI rate limit or quota reached temporarily. Please wait a moment and try again.';
    code = 429;
  }

  return { code, message, transient };
}

async function generateWithRetryAndFallback(
  params: Omit<GenerateContentParameters, 'model'>
): Promise<GenerateContentResponse> {
  const ai = getAiClient();
  let lastParsed = { code: 500, message: 'AI request failed.', transient: false };

  for (const model of MODEL_FALLBACK_CHAIN) {
    try {
      return await ai.models.generateContent({
        ...params,
        model,
      });
    } catch (err) {
      lastParsed = extractUpstreamError(err);
      if (!lastParsed.transient) {
        throw new AiServiceError(lastParsed.message, lastParsed.code);
      }
      await sleep(200);
    }
  }

  // Final retry pass after short backoff if all models were temporarily busy
  await sleep(1000);
  for (const model of ['gemini-3.5-flash-lite', 'gemini-3.8-flash']) {
    try {
      return await ai.models.generateContent({
        ...params,
        model,
      });
    } catch (err) {
      lastParsed = extractUpstreamError(err);
    }
  }

  throw new AiServiceError(lastParsed.message, lastParsed.code);
}

export interface ResumeInsights {
  role: string;
  experience: string;
  projects: string[];
  skills: string[];
  summary: string;
}

export async function extractResumeInsights(resumeText: string): Promise<ResumeInsights> {
  const truncated = resumeText.slice(0, 12000);

  const response = await generateWithRetryAndFallback({
    contents: `Analyze this candidate resume and extract structured interview setup metadata.\n\nResume Text:\n${truncated}`,
    config: {
      systemInstruction:
        'You are an expert technical recruiter extracting structured career details from a resume. Infer the primary target role and total years of experience if not stated explicitly. Keep project titles concise and list concrete technical/domain skills.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          role: { type: Type.STRING, description: 'Most fitting target job title.' },
          experience: { type: Type.STRING, description: 'Experience level, e.g. "3 years" or "Entry Level".' },
          projects: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: 'Up to 5 key projects or initiatives.',
          },
          skills: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: 'Up to 12 key technical or leadership skills.',
          },
          summary: { type: Type.STRING, description: '2-sentence professional summary of candidate background.' },
        },
        required: ['role', 'experience', 'projects', 'skills', 'summary'],
      },
    },
  });

  const raw = (response.text ?? '{}').trim();
  const parsed = JSON.parse(raw) as Partial<ResumeInsights>;
  return {
    role: parsed.role?.trim() || 'Software Engineer',
    experience: parsed.experience?.trim() || '1-2 years',
    projects: Array.isArray(parsed.projects) ? parsed.projects.slice(0, 6) : [],
    skills: Array.isArray(parsed.skills) ? parsed.skills.slice(0, 14) : [],
    summary: parsed.summary?.trim() || '',
  };
}

export async function generateInterviewQuestions(params: {
  role: string;
  experience: string;
  mode: InterviewMode;
  resumeText?: string;
  projects?: string[];
  skills?: string[];
}): Promise<InterviewQuestion[]> {
  const { role, experience, mode, resumeText, projects, skills } = params;

  const contextLines = [
    `Target Role: ${role}`,
    `Experience Level: ${experience}`,
    `Interview Mode: ${mode}`,
    `Projects: ${projects?.length ? projects.join(', ') : 'Not specified'}`,
    `Skills: ${skills?.length ? skills.join(', ') : 'Not specified'}`,
    `Resume Context: ${resumeText?.trim() ? resumeText.slice(0, 4000) : 'Not provided'}`,
  ].join('\n');

  const response = await generateWithRetryAndFallback({
    contents: `Generate 5 tailored interview questions for this candidate:\n\n${contextLines}`,
    config: {
      systemInstruction: `You are a seasoned interviewer conducting a ${mode} interview for a ${role} candidate with ${experience} experience.
Generate exactly 5 conversational, realistic, spoken-style interview questions with progressive difficulty:
- Question 1: easy (60 seconds)
- Question 2: easy (60 seconds)
- Question 3: medium (90 seconds)
- Question 4: medium (90 seconds)
- Question 5: hard (120 seconds)
Each question must be 1 to 2 clear sentences with no numbering prefix. If projects or skills are provided, tailor at least 2 questions directly to them.`,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          questions: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                question: { type: Type.STRING },
                difficulty: { type: Type.STRING },
                focusArea: { type: Type.STRING },
                expectedKeyPoints: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
              },
              required: ['question', 'difficulty', 'focusArea', 'expectedKeyPoints'],
            },
          },
        },
        required: ['questions'],
      },
    },
  });

  const raw = (response.text ?? '{}').trim();
  const parsed = JSON.parse(raw) as {
    questions?: Array<{
      question?: string;
      difficulty?: string;
      focusArea?: string;
      expectedKeyPoints?: string[];
    }>;
  };

  const difficulties: DifficultyLevel[] = ['easy', 'easy', 'medium', 'medium', 'hard'];
  const timeLimits = [60, 60, 90, 90, 120];

  const items = (parsed.questions ?? []).slice(0, 5);
  if (items.length === 0) {
    throw new AiServiceError('Failed to generate interview questions from AI.', 502);
  }

  return items.map((item, idx) => ({
    question: (item.question || '').trim(),
    difficulty: difficulties[idx] || 'medium',
    timeLimit: timeLimits[idx] || 90,
    focusArea: item.focusArea?.trim() || mode,
    expectedKeyPoints: Array.isArray(item.expectedKeyPoints) ? item.expectedKeyPoints : [],
    score: 0,
    confidence: 0,
    communication: 0,
    correctness: 0,
  }));
}

export interface AnswerEvaluation {
  confidence: number;
  communication: number;
  correctness: number;
  finalScore: number;
  feedback: string;
  strength: string;
  improvementTip: string;
  idealAnswerSummary: string;
  followUpPrompt: string;
}

export async function evaluateCandidateAnswer(params: {
  role: string;
  experience: string;
  mode: InterviewMode;
  question: string;
  expectedKeyPoints?: string[];
  answer: string;
  overTime?: boolean;
}): Promise<AnswerEvaluation> {
  const { role, experience, mode, question, expectedKeyPoints, answer, overTime } = params;

  const response = await generateWithRetryAndFallback({
    contents: [
      `Role: ${role} (${experience}, ${mode} mode)`,
      `Question: ${question}`,
      expectedKeyPoints?.length ? `Expected Key Points: ${expectedKeyPoints.join('; ')}` : '',
      `Candidate Answer: ${answer}`,
      overTime ? 'Note: Candidate submitted slightly after timer expired.' : '',
    ]
      .filter(Boolean)
      .join('\n\n'),
    config: {
      systemInstruction: `You are a fair, experienced human interviewer evaluating a candidate's response.
Score three dimensions from 0 to 10 (integers):
- confidence: clarity, conviction, decisive phrasing
- communication: structure, conciseness, ease of understanding
- correctness: technical/behavioral accuracy, depth, and relevance

Rules:
- Never inflate scores for vague, off-topic, or one-word answers (score 1-3 for very weak/incomplete answers, 4-6 for partial answers, 7-8 for solid answers, 9-10 for thorough, structured answers with concrete details).
- Compute finalScore as the rounded integer average of confidence, communication, and correctness.
- feedback: 12-20 words of natural spoken interviewer feedback.
- strength: 1 concise sentence on what worked well (or what was attempted).
- improvementTip: 1 concrete, actionable tip to raise the answer to a 9-10/10.
- idealAnswerSummary: 1-2 sentences summarizing what a top candidate covers.
- followUpPrompt: 1 short natural follow-up question an interviewer would ask next.`,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          confidence: { type: Type.INTEGER },
          communication: { type: Type.INTEGER },
          correctness: { type: Type.INTEGER },
          finalScore: { type: Type.INTEGER },
          feedback: { type: Type.STRING },
          strength: { type: Type.STRING },
          improvementTip: { type: Type.STRING },
          idealAnswerSummary: { type: Type.STRING },
          followUpPrompt: { type: Type.STRING },
        },
        required: [
          'confidence',
          'communication',
          'correctness',
          'finalScore',
          'feedback',
          'strength',
          'improvementTip',
          'idealAnswerSummary',
          'followUpPrompt',
        ],
      },
    },
  });

  const raw = (response.text ?? '{}').trim();
  const parsed = JSON.parse(raw) as Partial<AnswerEvaluation>;

  const clamp = (n: unknown) => {
    const num = typeof n === 'number' && !Number.isNaN(n) ? n : 5;
    return Math.max(0, Math.min(10, Math.round(num)));
  };

  const confidence = clamp(parsed.confidence);
  const communication = clamp(parsed.communication);
  const correctness = clamp(parsed.correctness);
  const finalScore = Math.round((confidence + communication + correctness) / 3);

  return {
    confidence,
    communication,
    correctness,
    finalScore,
    feedback: parsed.feedback?.trim() || 'Answer recorded and evaluated.',
    strength: parsed.strength?.trim() || 'Attempted to address the prompt directly.',
    improvementTip: parsed.improvementTip?.trim() || 'Add concrete examples and measurable outcomes.',
    idealAnswerSummary: parsed.idealAnswerSummary?.trim() || '',
    followUpPrompt: parsed.followUpPrompt?.trim() || '',
  };
}

export async function generateOverallCoachingSummary(params: {
  role: string;
  experience: string;
  mode: InterviewMode;
  finalScore: number;
  questions: InterviewQuestion[];
}): Promise<string> {
  const summaryRows = params.questions.map(
    (q, i) => `Q${i + 1} (${q.difficulty}, score ${q.score}/10): ${q.question}\nFeedback: ${q.feedback || 'N/A'}`
  );

  const response = await generateWithRetryAndFallback({
    contents: `Candidate applied for ${params.role} (${params.experience}, ${params.mode} interview). Overall score: ${params.finalScore.toFixed(1)}/10.\n\n${summaryRows.join('\n\n')}`,
    config: {
      systemInstruction:
        'Write a crisp, encouraging, actionable 2-to-3 sentence executive coaching summary for the candidate interview report. Mention specific strengths and the single highest-leverage area to practice next.',
    },
  });

  return (
    response.text?.trim() ||
    'Solid effort across the session. Focus on structuring answers with concrete examples and measurable results.'
  );
}
