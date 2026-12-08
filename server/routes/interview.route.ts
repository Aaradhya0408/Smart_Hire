import express from 'express';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import multer from 'multer';
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import * as pdfjsWorker from 'pdfjs-dist/legacy/build/pdf.worker.mjs';
import { db } from '../store/db.ts';
import { requireAuth, type AuthenticatedRequest } from '../middlewares/auth.ts';
import {
  AiServiceError,
  evaluateCandidateAnswer,
  extractResumeInsights,
  generateInterviewQuestions,
  generateOverallCoachingSummary,
} from '../services/ai.service.ts';
import type { InterviewMode } from '../types.ts';

(globalThis as Record<string, unknown>).pdfjsWorker = pdfjsWorker;

const PDFJS_STANDARD_FONTS_URL = `${pathToFileURL(
  path.resolve(process.cwd(), 'node_modules/pdfjs-dist/standard_fonts')
).href}/`;
const PDFJS_CMAP_URL = `${pathToFileURL(
  path.resolve(process.cwd(), 'node_modules/pdfjs-dist/cmaps')
).href}/`;

const interviewRouter = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

const INTERVIEW_COST = 50;

function computeAverages(interview: {
  questions: Array<{ score?: number; confidence?: number; communication?: number; correctness?: number }>;
}) {
  const total = interview.questions.length || 1;
  let scoreSum = 0;
  let confSum = 0;
  let commSum = 0;
  let corrSum = 0;

  for (const q of interview.questions) {
    scoreSum += q.score || 0;
    confSum += q.confidence || 0;
    commSum += q.communication || 0;
    corrSum += q.correctness || 0;
  }

  return {
    finalScore: Number((scoreSum / total).toFixed(1)),
    confidence: Number((confSum / total).toFixed(1)),
    communication: Number((commSum / total).toFixed(1)),
    correctness: Number((corrSum / total).toFixed(1)),
  };
}

interviewRouter.post(
  '/resume',
  requireAuth,
  upload.single('resume'),
  async (req: AuthenticatedRequest, res) => {
    try {
      let resumeText = '';

      if (req.file) {
        const uint8Array = new Uint8Array(req.file.buffer);
        const pdf = await pdfjsLib.getDocument({
          data: uint8Array,
          standardFontDataUrl: PDFJS_STANDARD_FONTS_URL,
          cMapUrl: PDFJS_CMAP_URL,
          cMapPacked: true,
          useSystemFonts: true,
        }).promise;
        for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
          const page = await pdf.getPage(pageNum);
          const content = await page.getTextContent();
          const pageText = content.items
            .map((item) => ('str' in item ? item.str : ''))
            .join(' ');
          resumeText += `${pageText}\n`;
        }
        resumeText = resumeText.replace(/\s+/g, ' ').trim();
      } else if (typeof req.body?.resumeText === 'string' && req.body.resumeText.trim()) {
        resumeText = req.body.resumeText.trim();
      } else {
        res.status(400).json({ message: 'Please upload a PDF resume or paste resume text.' });
        return;
      }

      if (resumeText.length < 20) {
        res.status(400).json({
          message: 'Could not extract readable text from that PDF. Try pasting your resume summary instead.',
        });
        return;
      }

      const insights = await extractResumeInsights(resumeText);
      res.status(200).json({
        ...insights,
        resumeText,
      });
    } catch (error) {
      console.error('[Resume Analysis Error]', error);
      const status = error instanceof AiServiceError ? error.statusCode : 500;
      res.status(status).json({
        message: error instanceof Error ? error.message : 'Failed to analyze resume.',
      });
    }
  }
);

interviewRouter.post('/generate-questions', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const role = String(req.body?.role ?? '').trim();
    const experience = String(req.body?.experience ?? '').trim();
    const rawMode = String(req.body?.mode ?? 'Technical').trim();
    const mode: InterviewMode =
      rawMode === 'HR' || rawMode === 'Behavioral' ? rawMode : 'Technical';
    const resumeText = typeof req.body?.resumeText === 'string' ? req.body.resumeText.trim() : '';
    const projects = Array.isArray(req.body?.projects) ? req.body.projects.map(String) : [];
    const skills = Array.isArray(req.body?.skills) ? req.body.skills.map(String) : [];

    if (!role || !experience) {
      res.status(400).json({ message: 'Target role and experience level are required.' });
      return;
    }

    const user = req.userId ? db.findUserById(req.userId) : undefined;
    if (!user) {
      res.status(404).json({ message: 'User account not found.' });
      return;
    }

    if (user.credits < INTERVIEW_COST) {
      res.status(400).json({
        message: `You need ${INTERVIEW_COST} credits to start an interview (current balance: ${user.credits}). Visit Plans & Credits to claim a free bonus.`,
      });
      return;
    }

    const questions = await generateInterviewQuestions({
      role,
      experience,
      mode,
      resumeText,
      projects,
      skills,
    });

    const updatedUser = db.updateUser(user._id, {
      credits: user.credits - INTERVIEW_COST,
    });

    const interview = db.createInterview({
      userId: user._id,
      role,
      experience,
      mode,
      resumeText,
      projects,
      skills,
      questions,
      finalScore: 0,
      status: 'Incompleted',
    });

    res.status(200).json({
      interviewId: interview._id,
      creditsLeft: updatedUser?.credits ?? user.credits - INTERVIEW_COST,
      userName: user.name,
      role: interview.role,
      experience: interview.experience,
      mode: interview.mode,
      questions: interview.questions,
    });
  } catch (error) {
    console.error('[Generate Questions Error]', error);
    const status = error instanceof AiServiceError ? error.statusCode : 500;
    res.status(status).json({
      message: error instanceof Error ? error.message : 'Failed to generate interview questions.',
    });
  }
});

interviewRouter.post('/submit-answer', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const interviewId = String(req.body?.interviewId ?? '');
    const questionIndex = Number(req.body?.questionIndex);
    const answer = typeof req.body?.answer === 'string' ? req.body.answer.trim() : '';
    const timeTaken = Number(req.body?.timeTaken ?? 0);

    const interview = db.findInterviewById(interviewId);
    if (!interview || interview.userId !== req.userId) {
      res.status(404).json({ message: 'Interview session not found.' });
      return;
    }

    const question = interview.questions[questionIndex];
    if (!question) {
      res.status(400).json({ message: 'Invalid question index.' });
      return;
    }

    if (!answer) {
      question.answer = '';
      question.score = 0;
      question.confidence = 0;
      question.communication = 0;
      question.correctness = 0;
      question.timeTaken = timeTaken;
      question.feedback = 'No answer was submitted for this question.';
      question.strength = 'No response recorded.';
      question.improvementTip = 'Attempt at least a brief structured outline even when unsure.';
      db.updateInterview(interview._id, { questions: interview.questions });

      res.status(200).json({
        feedback: question.feedback,
        confidence: 0,
        communication: 0,
        correctness: 0,
        score: 0,
        strength: question.strength,
        improvementTip: question.improvementTip,
        idealAnswerSummary: question.idealAnswerSummary || '',
        followUpPrompt: '',
      });
      return;
    }

    const overTime = timeTaken > question.timeLimit + 2;
    const evaluation = await evaluateCandidateAnswer({
      role: interview.role,
      experience: interview.experience,
      mode: interview.mode,
      question: question.question,
      expectedKeyPoints: question.expectedKeyPoints,
      answer,
      overTime,
    });

    question.answer = answer;
    question.timeTaken = timeTaken;
    question.confidence = evaluation.confidence;
    question.communication = evaluation.communication;
    question.correctness = evaluation.correctness;
    question.score = evaluation.finalScore;
    question.feedback = evaluation.feedback;
    question.strength = evaluation.strength;
    question.improvementTip = evaluation.improvementTip;
    question.idealAnswerSummary = evaluation.idealAnswerSummary;
    question.followUpPrompt = evaluation.followUpPrompt;

    db.updateInterview(interview._id, { questions: interview.questions });

    res.status(200).json({
      feedback: evaluation.feedback,
      confidence: evaluation.confidence,
      communication: evaluation.communication,
      correctness: evaluation.correctness,
      score: evaluation.finalScore,
      strength: evaluation.strength,
      improvementTip: evaluation.improvementTip,
      idealAnswerSummary: evaluation.idealAnswerSummary,
      followUpPrompt: evaluation.followUpPrompt,
    });
  } catch (error) {
    console.error('[Submit Answer Error]', error);
    const status = error instanceof AiServiceError ? error.statusCode : 500;
    res.status(status).json({
      message: error instanceof Error ? error.message : 'Failed to evaluate answer.',
    });
  }
});

interviewRouter.post('/finish', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const interviewId = String(req.body?.interviewId ?? '');
    const interview = db.findInterviewById(interviewId);
    if (!interview || interview.userId !== req.userId) {
      res.status(404).json({ message: 'Interview session not found.' });
      return;
    }

    const averages = computeAverages(interview);
    let overallAdvice = interview.overallAdvice || '';
    try {
      overallAdvice = await generateOverallCoachingSummary({
        role: interview.role,
        experience: interview.experience,
        mode: interview.mode,
        finalScore: averages.finalScore,
        questions: interview.questions,
      });
    } catch {
      overallAdvice =
        averages.finalScore >= 7
          ? 'Strong interview performance with clear reasoning. Keep refining edge-case depth and measurable impact.'
          : 'Focus on structuring responses clearly with concrete examples and walking through trade-offs step by step.';
    }

    const updated = db.updateInterview(interview._id, {
      finalScore: averages.finalScore,
      overallAdvice,
      status: 'completed',
    });

    res.status(200).json({
      _id: interview._id,
      role: interview.role,
      experience: interview.experience,
      mode: interview.mode,
      status: updated?.status ?? 'completed',
      createdAt: interview.createdAt,
      finalScore: averages.finalScore,
      confidence: averages.confidence,
      communication: averages.communication,
      correctness: averages.correctness,
      overallAdvice,
      questionWiseScore: interview.questions,
    });
  } catch (error) {
    console.error('[Finish Interview Error]', error);
    res.status(500).json({
      message: error instanceof Error ? error.message : 'Failed to finalize interview.',
    });
  }
});

interviewRouter.get('/get-interview', requireAuth, (req: AuthenticatedRequest, res) => {
  const interviews = req.userId ? db.findInterviewsByUserId(req.userId) : [];
  res.status(200).json(
    interviews.map((item) => ({
      _id: item._id,
      role: item.role,
      experience: item.experience,
      mode: item.mode,
      finalScore: item.finalScore,
      status: item.status,
      questionCount: item.questions.length,
      answeredCount: item.questions.filter((q) => Boolean(q.answer || q.feedback)).length,
      createdAt: item.createdAt,
    }))
  );
});

interviewRouter.get('/session/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const interview = db.findInterviewById(req.params.id);
  if (!interview || interview.userId !== req.userId) {
    res.status(404).json({ message: 'Interview session not found.' });
    return;
  }
  const user = db.findUserById(interview.userId);
  res.status(200).json({
    interviewId: interview._id,
    userName: user?.name || 'Candidate',
    role: interview.role,
    experience: interview.experience,
    mode: interview.mode,
    questions: interview.questions,
    status: interview.status,
  });
});

interviewRouter.get('/report/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const interview = db.findInterviewById(req.params.id);
  if (!interview || interview.userId !== req.userId) {
    res.status(404).json({ message: 'Interview report not found.' });
    return;
  }

  const averages = computeAverages(interview);
  res.status(200).json({
    _id: interview._id,
    role: interview.role,
    experience: interview.experience,
    mode: interview.mode,
    status: interview.status,
    createdAt: interview.createdAt,
    finalScore: interview.finalScore || averages.finalScore,
    confidence: averages.confidence,
    communication: averages.communication,
    correctness: averages.correctness,
    overallAdvice: interview.overallAdvice || '',
    questionWiseScore: interview.questions,
  });
});

interviewRouter.delete('/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  if (!req.userId) {
    res.status(401).json({ message: 'Unauthorized.' });
    return;
  }
  const removed = db.deleteInterview(req.params.id, req.userId);
  if (!removed) {
    res.status(404).json({ message: 'Interview not found.' });
    return;
  }
  res.status(200).json({ message: 'Interview deleted.' });
});

export default interviewRouter;
