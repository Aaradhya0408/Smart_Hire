import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, Mic, MicOff, SkipForward, Volume2, VolumeX } from 'lucide-react';
import maleVideo from '../assets/videos/male-ai.mp4';
import femaleVideo from '../assets/videos/female-ai.mp4';
import Timer from './Timer';
import { api, extractApiError } from '../lib/api';
import type { InterviewReportData, InterviewSessionData } from '../types';

interface Step2InterviewProps {
  interviewData: InterviewSessionData;
  onFinish: (report: InterviewReportData) => void;
}

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

interface AnswerEvaluationState {
  feedback: string;
  confidence: number;
  communication: number;
  correctness: number;
  score: number;
  strength?: string;
  improvementTip?: string;
  idealAnswerSummary?: string;
  followUpPrompt?: string;
}

export default function Step2Interview({ interviewData, onFinish }: Step2InterviewProps) {
  const { interviewId, questions, userName, role, mode } = interviewData;

  const firstUnanswered = questions.findIndex((q) => !q.feedback && !q.answer);
  const initialIndex = firstUnanswered >= 0 ? firstUnanswered : 0;

  const [isIntroPhase, setIsIntroPhase] = useState(firstUnanswered <= 0);
  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const [voiceGender, setVoiceGender] = useState<'female' | 'male'>('female');
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [isAIPlaying, setIsAIPlaying] = useState(false);
  const [subtitle, setSubtitle] = useState('');

  const [isMicOn, setIsMicOn] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(false);
  const [answer, setAnswer] = useState('');
  const [evaluation, setEvaluation] = useState<AnswerEvaluationState | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isFinishing, setIsFinishing] = useState(false);
  const [error, setError] = useState('');

  const currentQuestion = questions[currentIndex];
  const [timeLeft, setTimeLeft] = useState(currentQuestion?.timeLimit || 60);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const selectedVoiceRef = useRef<SpeechSynthesisVoice | null>(null);
  const cancelledRef = useRef(false);

  const videoSource = voiceGender === 'male' ? maleVideo : femaleVideo;

  // Load browser speech synthesis voices safely without blocking interview flow
  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;

    const pickVoice = () => {
      const voices = window.speechSynthesis.getVoices();
      if (!voices.length) return;
      if (voiceGender === 'male') {
        selectedVoiceRef.current =
          voices.find((v) => /david|mark|daniel|google uk english male|male/i.test(v.name)) ||
          voices[0];
      } else {
        selectedVoiceRef.current =
          voices.find((v) => /zira|samantha|victoria|google us english|female/i.test(v.name)) ||
          voices[0];
      }
    };

    pickVoice();
    window.speechSynthesis.onvoiceschanged = pickVoice;
    return () => {
      window.speechSynthesis.onvoiceschanged = null;
    };
  }, [voiceGender]);

  // Set up browser SpeechRecognition if available
  useEffect(() => {
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      setSpeechSupported(false);
      return;
    }

    setSpeechSupported(true);
    const recognition = new SpeechRec();
    recognition.lang = 'en-US';
    recognition.continuous = true;
    recognition.interimResults = false;
    recognition.onresult = (event) => {
      const last = event.results[event.results.length - 1];
      const transcript = last?.[0]?.transcript?.trim();
      if (transcript) {
        setAnswer((prev) => (prev ? `${prev} ${transcript}` : transcript));
      }
    };
    recognition.onerror = () => {
      setIsMicOn(false);
    };
    recognitionRef.current = recognition;

    return () => {
      try {
        recognition.abort();
      } catch {
        // Ignore cleanup errors
      }
    };
  }, []);

  const stopMic = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors
      }
    }
    setIsMicOn(false);
  }, []);

  const startMic = useCallback(() => {
    if (!recognitionRef.current || isAIPlaying) return;
    try {
      recognitionRef.current.start();
      setIsMicOn(true);
    } catch {
      setIsMicOn(false);
    }
  }, [isAIPlaying]);

  const toggleMic = () => {
    if (isMicOn) {
      stopMic();
    } else {
      startMic();
    }
  };

  const speakText = useCallback(
    (text: string): Promise<void> => {
      return new Promise((resolve) => {
        if (cancelledRef.current) {
          resolve();
          return;
        }
        setSubtitle(text);

        if (!voiceEnabled || typeof window === 'undefined' || !('speechSynthesis' in window)) {
          const fallbackTimer = setTimeout(() => {
            setSubtitle('');
            resolve();
          }, 900);
          return () => clearTimeout(fallbackTimer);
        }

        try {
          window.speechSynthesis.cancel();
          const utterance = new SpeechSynthesisUtterance(text);
          if (selectedVoiceRef.current) {
            utterance.voice = selectedVoiceRef.current;
          }
          utterance.rate = 0.96;
          utterance.pitch = 1.02;

          let settled = false;
          const finishSpeech = () => {
            if (settled) return;
            settled = true;
            if (videoRef.current) {
              videoRef.current.pause();
              videoRef.current.currentTime = 0;
            }
            setIsAIPlaying(false);
            setSubtitle('');
            resolve();
          };

          // Safety guard if browser TTS hangs without firing onend
          const safetyTimeout = setTimeout(finishSpeech, Math.max(4000, text.length * 95));

          utterance.onstart = () => {
            setIsAIPlaying(true);
            videoRef.current?.play().catch(() => {});
          };
          utterance.onend = () => {
            clearTimeout(safetyTimeout);
            finishSpeech();
          };
          utterance.onerror = () => {
            clearTimeout(safetyTimeout);
            finishSpeech();
          };

          window.speechSynthesis.speak(utterance);
        } catch {
          setSubtitle('');
          setIsAIPlaying(false);
          resolve();
        }
      });
    },
    [voiceEnabled]
  );

  // Run intro or speak current question when phase/index changes
  useEffect(() => {
    cancelledRef.current = false;

    const runPhase = async () => {
      if (isIntroPhase) {
        await speakText(
          `Welcome ${userName}. Today we will run a ${mode} interview for the ${role} role.`
        );
        if (!cancelledRef.current) {
          setIsIntroPhase(false);
        }
      } else if (currentQuestion) {
        await speakText(currentQuestion.question);
      }
    };

    runPhase();

    return () => {
      cancelledRef.current = true;
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      if (videoRef.current) {
        videoRef.current.pause();
      }
      setIsAIPlaying(false);
    };
  }, [isIntroPhase, currentIndex, currentQuestion, mode, role, userName, speakText]);

  // Reset countdown timer whenever question starts
  useEffect(() => {
    if (!isIntroPhase && currentQuestion) {
      setTimeLeft(currentQuestion.timeLimit || 60);
    }
  }, [isIntroPhase, currentIndex, currentQuestion]);

  // Tick timer
  useEffect(() => {
    if (isIntroPhase || !currentQuestion || evaluation || isSubmitting) return;

    const interval = setInterval(() => {
      setTimeLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);

    return () => clearInterval(interval);
  }, [isIntroPhase, currentQuestion, evaluation, isSubmitting]);

  const handleSubmitAnswer = useCallback(async () => {
    if (isSubmitting || !currentQuestion || evaluation) return;
    stopMic();
    setError('');
    setIsSubmitting(true);

    try {
      const res = await api.post<AnswerEvaluationState>('/api/interview/submit-answer', {
        interviewId,
        questionIndex: currentIndex,
        answer,
        timeTaken: (currentQuestion.timeLimit || 60) - timeLeft,
      });

      setEvaluation(res.data);
      if (voiceEnabled && res.data.feedback) {
        speakText(res.data.feedback);
      }
    } catch (err) {
      setError(extractApiError(err, 'Could not submit answer. Please try again.'));
    } finally {
      setIsSubmitting(false);
    }
  }, [answer, currentIndex, currentQuestion, evaluation, interviewId, isSubmitting, speakText, stopMic, timeLeft, voiceEnabled]);

  // Auto-submit when countdown hits 0
  useEffect(() => {
    if (!isIntroPhase && currentQuestion && timeLeft === 0 && !evaluation && !isSubmitting) {
      handleSubmitAnswer();
    }
  }, [timeLeft, isIntroPhase, currentQuestion, evaluation, isSubmitting, handleSubmitAnswer]);

  const handleFinishInterview = async () => {
    stopMic();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsFinishing(true);
    setError('');

    try {
      const res = await api.post<InterviewReportData>('/api/interview/finish', {
        interviewId,
      });
      onFinish(res.data);
    } catch (err) {
      setError(extractApiError(err, 'Failed to finalize interview report.'));
      setIsFinishing(false);
    }
  };

  const handleNext = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setAnswer('');
    setEvaluation(null);
    setError('');

    if (currentIndex + 1 >= questions.length) {
      handleFinishInterview();
      return;
    }
    setCurrentIndex((prev) => prev + 1);
  };

  const skipIntro = () => {
    cancelledRef.current = true;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsAIPlaying(false);
    setSubtitle('');
    setIsIntroPhase(false);
  };

  const wordCount = answer.trim() ? answer.trim().split(/\s+/).length : 0;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-h-[620px]">
        {/* Left: AI Interviewer Video & Session Telemetry */}
        <div className="lg:col-span-4 bg-slate-50 border-b lg:border-b-0 lg:border-r border-slate-200 p-6 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1 p-0.5 bg-slate-200/80 rounded-lg">
                <button
                  type="button"
                  onClick={() => setVoiceGender('female')}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                    voiceGender === 'female' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
                  }`}
                >
                  Female AI
                </button>
                <button
                  type="button"
                  onClick={() => setVoiceGender('male')}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                    voiceGender === 'male' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
                  }`}
                >
                  Male AI
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  if (voiceEnabled && 'speechSynthesis' in window) {
                    window.speechSynthesis.cancel();
                  }
                  setVoiceEnabled((prev) => !prev);
                }}
                aria-label={voiceEnabled ? 'Mute AI voice' : 'Unmute AI voice'}
                className="p-2 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 transition-colors"
              >
                {voiceEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              </button>
            </div>

            <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-900 aspect-4/3">
              <video
                src={videoSource}
                key={videoSource}
                ref={videoRef}
                muted
                loop
                playsInline
                preload="auto"
                className="w-full h-full object-cover"
              />
            </div>

            {subtitle && (
              <div className="bg-white border border-slate-200 rounded-lg p-3.5 text-xs text-slate-700 leading-relaxed">
                {subtitle}
              </div>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>{mode} · {role}</span>
              <span className="font-semibold text-emerald-700">
                {isAIPlaying ? 'Speaking' : isIntroPhase ? 'Intro' : 'Listening'}
              </span>
            </div>

            <div className="flex justify-center py-1">
              <Timer timeLeft={timeLeft} totalTime={currentQuestion?.timeLimit || 60} />
            </div>

            <div className="grid grid-cols-2 gap-4 pt-3 border-t border-slate-100 text-center">
              <div>
                <p className="font-mono tabular-nums text-xl font-bold text-slate-900">
                  {currentIndex + 1} / {questions.length}
                </p>
                <p className="text-xs text-slate-500">Question</p>
              </div>
              <div>
                <p className="text-sm font-semibold capitalize text-emerald-700 mt-1">
                  {currentQuestion?.difficulty || 'medium'}
                </p>
                <p className="text-xs text-slate-500">Difficulty</p>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Question, Answer Input & Live Evaluation */}
        <div className="lg:col-span-8 p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div>
            <div className="flex items-center justify-between gap-4 mb-5">
              <div>
                <p className="text-xs font-medium text-slate-500">
                  {isIntroPhase
                    ? 'Briefing'
                    : `Question ${currentIndex + 1} of ${questions.length} · ${currentQuestion?.focusArea || mode}`}
                </p>
                <h2 className="font-display text-xl font-bold text-slate-900 mt-0.5">
                  AI Smart Interview
                </h2>
              </div>

              <button
                type="button"
                onClick={handleFinishInterview}
                disabled={isFinishing}
                className="px-3.5 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-colors whitespace-nowrap"
              >
                {isFinishing ? 'Finishing...' : 'End Early'}
              </button>
            </div>

            {isIntroPhase ? (
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-8 text-center space-y-4 my-8">
                <h3 className="font-display text-lg font-semibold text-slate-900">
                  Preparing Question 1
                </h3>
                <p className="text-sm text-slate-600 max-w-md mx-auto">
                  Your interviewer is introducing the session. You can begin immediately whenever you are ready.
                </p>
                <button
                  type="button"
                  onClick={skipIntro}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition-colors"
                >
                  <SkipForward className="w-4 h-4" />
                  Start Question 1 Now
                </button>
              </div>
            ) : (
              <>
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 mb-5">
                  <p className="text-base sm:text-lg font-semibold text-slate-900 leading-relaxed">
                    {currentQuestion?.question}
                  </p>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label htmlFor="candidate-answer" className="text-xs font-medium text-slate-700">
                      Your Answer
                    </label>
                    <span className="font-mono tabular-nums text-xs text-slate-400">
                      {wordCount} words
                    </span>
                  </div>
                  <textarea
                    id="candidate-answer"
                    rows={7}
                    disabled={Boolean(evaluation) || isSubmitting}
                    value={answer}
                    onChange={(e) => setAnswer(e.target.value)}
                    placeholder={
                      speechSupported
                        ? 'Type your answer here or click the microphone button to dictate...'
                        : 'Type your structured answer here...'
                    }
                    className="w-full p-4 text-sm text-slate-900 bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-600 disabled:bg-slate-50 resize-y min-h-[160px]"
                  />
                </div>
              </>
            )}
          </div>

          {error && (
            <div
              role="alert"
              className="px-4 py-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm"
            >
              {error}
            </div>
          )}

          {!isIntroPhase && !evaluation && (
            <div className="flex items-center gap-3 pt-2">
              {speechSupported && (
                <button
                  type="button"
                  onClick={toggleMic}
                  aria-label={isMicOn ? 'Stop voice dictation' : 'Start voice dictation'}
                  className={`px-4 py-3 rounded-lg border text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap ${
                    isMicOn
                      ? 'bg-rose-50 border-rose-300 text-rose-700'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {isMicOn ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                  {isMicOn ? 'Stop Mic' : 'Dictate'}
                </button>
              )}

              <button
                type="button"
                onClick={handleSubmitAnswer}
                disabled={isSubmitting}
                className="flex-1 py-3 px-5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-400 text-white text-sm font-semibold transition-colors"
              >
                {isSubmitting ? 'Evaluating Answer...' : 'Submit Answer'}
              </button>
            </div>
          )}

          {evaluation && (
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4 pb-3 border-b border-slate-200">
                <div>
                  <p className="text-xs font-semibold text-emerald-700">Answer Evaluation</p>
                  <p className="text-sm font-medium text-slate-900 mt-0.5">{evaluation.feedback}</p>
                </div>
                <div className="font-mono tabular-nums text-lg font-bold text-slate-900">
                  {evaluation.score}/10
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="bg-white border border-slate-200 rounded-lg py-2.5 px-3">
                  <p className="font-mono tabular-nums text-base font-bold text-slate-900">
                    {evaluation.confidence}/10
                  </p>
                  <p className="text-xs text-slate-500">Confidence</p>
                </div>
                <div className="bg-white border border-slate-200 rounded-lg py-2.5 px-3">
                  <p className="font-mono tabular-nums text-base font-bold text-slate-900">
                    {evaluation.communication}/10
                  </p>
                  <p className="text-xs text-slate-500">Communication</p>
                </div>
                <div className="bg-white border border-slate-200 rounded-lg py-2.5 px-3">
                  <p className="font-mono tabular-nums text-base font-bold text-slate-900">
                    {evaluation.correctness}/10
                  </p>
                  <p className="text-xs text-slate-500">Correctness</p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="bg-white border border-slate-200 rounded-lg p-3">
                  <p className="font-semibold text-emerald-700 mb-1">What worked</p>
                  <p className="text-slate-600 leading-relaxed">{evaluation.strength}</p>
                </div>
                <div className="bg-white border border-slate-200 rounded-lg p-3">
                  <p className="font-semibold text-amber-700 mb-1">To improve</p>
                  <p className="text-slate-600 leading-relaxed">{evaluation.improvementTip}</p>
                </div>
              </div>

              {evaluation.followUpPrompt && (
                <p className="text-xs text-slate-600">
                  <strong className="text-slate-800">Likely follow-up:</strong> {evaluation.followUpPrompt}
                </p>
              )}

              <button
                type="button"
                onClick={handleNext}
                disabled={isFinishing}
                className="w-full py-3 px-5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
              >
                {currentIndex + 1 >= questions.length
                  ? isFinishing
                    ? 'Generating Final Report...'
                    : 'Finish & View Analytics Report'
                  : 'Next Question'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
