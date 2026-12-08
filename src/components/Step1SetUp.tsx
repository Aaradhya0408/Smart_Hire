import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Briefcase,
  ChartLine,
  FileText,
  FileUp,
  Mic,
  UserCheck,
} from 'lucide-react';
import { api, extractApiError } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import type { InterviewMode, InterviewSessionData } from '../types';

interface Step1SetUpProps {
  onStart: (data: InterviewSessionData) => void;
}

const ROLE_PRESETS = [
  { label: 'Frontend Engineer', role: 'Senior Frontend Engineer', exp: '3 years' },
  { label: 'Full-Stack Developer', role: 'Full-Stack Software Engineer', exp: '2 years' },
  { label: 'Backend Engineer', role: 'Backend Systems Engineer', exp: '4 years' },
  { label: 'Data Scientist', role: 'Data Scientist', exp: '2 years' },
  { label: 'Product Manager', role: 'Technical Product Manager', exp: '3 years' },
];

export default function Step1SetUp({ onStart }: Step1SetUpProps) {
  const { userData, setUserData } = useAuth();

  const [role, setRole] = useState('');
  const [experience, setExperience] = useState('');
  const [mode, setMode] = useState<InterviewMode>('Technical');

  const [resumeMode, setResumeMode] = useState<'pdf' | 'text'>('pdf');
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [rawResumeInput, setRawResumeInput] = useState('');
  const [resumeText, setResumeText] = useState('');
  const [projects, setProjects] = useState<string[]>([]);
  const [skills, setSkills] = useState<string[]>([]);
  const [resumeSummary, setResumeSummary] = useState('');
  const [analysisDone, setAnalysisDone] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);

  const [starting, setStarting] = useState(false);
  const [error, setError] = useState('');

  const handleAnalyzeResume = async () => {
    setError('');
    if (resumeMode === 'pdf' && !resumeFile) {
      setError('Select a PDF resume file first.');
      return;
    }
    if (resumeMode === 'text' && rawResumeInput.trim().length < 20) {
      setError('Paste at least a short summary of your experience or projects.');
      return;
    }

    setAnalyzing(true);
    try {
      let res;
      if (resumeMode === 'pdf' && resumeFile) {
        const formData = new FormData();
        formData.append('resume', resumeFile);
        res = await api.post('/api/interview/resume', formData);
      } else {
        res = await api.post('/api/interview/resume', {
          resumeText: rawResumeInput.trim(),
        });
      }

      if (res.data.role && !role) setRole(res.data.role);
      if (res.data.experience && !experience) setExperience(res.data.experience);
      setProjects(Array.isArray(res.data.projects) ? res.data.projects : []);
      setSkills(Array.isArray(res.data.skills) ? res.data.skills : []);
      setResumeSummary(res.data.summary || '');
      setResumeText(res.data.resumeText || '');
      setAnalysisDone(true);
    } catch (err) {
      setError(extractApiError(err, 'Unable to analyze resume.'));
    } finally {
      setAnalyzing(false);
    }
  };

  const handleStartInterview = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!role.trim() || !experience.trim()) {
      setError('Please enter both target role and experience level.');
      return;
    }

    setStarting(true);
    try {
      const res = await api.post<InterviewSessionData>('/api/interview/generate-questions', {
        role: role.trim(),
        experience: experience.trim(),
        mode,
        resumeText,
        projects,
        skills,
      });

      if (userData && typeof res.data.creditsLeft === 'number') {
        setUserData({ ...userData, credits: res.data.creditsLeft });
      }
      onStart(res.data);
    } catch (err) {
      setError(extractApiError(err, 'Failed to generate interview questions.'));
    } finally {
      setStarting(false);
    }
  };

  const creditsRemaining = userData?.credits ?? 0;
  const hasEnoughCredits = creditsRemaining >= 50;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10">
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        {/* Left Context Column */}
        <div className="lg:col-span-5 bg-slate-50 border-b lg:border-b-0 lg:border-r border-slate-200 p-8 flex flex-col justify-between">
          <div>
            <p className="text-xs font-semibold text-emerald-700">Step 1 of 3 · Session Setup</p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 mt-2">
              Configure your mock interview
            </h1>
            <p className="text-sm text-slate-600 mt-3 leading-relaxed">
              Questions scale from foundational concepts to complex scenarios across 5 timed prompts tailored to your role and background.
            </p>

            <div className="mt-8 space-y-4">
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                  <UserCheck className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-900">Role & Resume Alignment</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Tailors prompts to your experience level and extracted projects.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                  <Mic className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-900">Voice & Text Simulation</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Dictate answers with speech recognition or type directly.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                  <ChartLine className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-900">Multi-Dimension Scoring</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Instant scores on Confidence, Communication, and Correctness.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-8 pt-6 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
            <span>Session cost: <strong className="font-mono tabular-nums text-slate-900">50 cr</strong></span>
            <span>
              Balance:{' '}
              <strong className={`font-mono tabular-nums ${hasEnoughCredits ? 'text-emerald-700' : 'text-rose-600'}`}>
                {creditsRemaining} cr
              </strong>
            </span>
          </div>
        </div>

        {/* Right Form Column */}
        <form onSubmit={handleStartInterview} className="lg:col-span-7 p-8 space-y-6">
          <div>
            <p className="text-xs font-medium text-slate-500 mb-2">Quick role presets</p>
            <div className="flex flex-wrap gap-2">
              {ROLE_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    setRole(preset.role);
                    setExperience(preset.exp);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                    role === preset.role
                      ? 'bg-emerald-50 border-emerald-600 text-emerald-800'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="setup-role" className="block text-xs font-medium text-slate-700 mb-1.5">
                Target Role
              </label>
              <div className="relative">
                <UserCheck className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  id="setup-role"
                  type="text"
                  required
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  placeholder="e.g. Frontend Engineer"
                  className="w-full pl-10 pr-3 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>
            </div>

            <div>
              <label htmlFor="setup-exp" className="block text-xs font-medium text-slate-700 mb-1.5">
                Experience Level
              </label>
              <div className="relative">
                <Briefcase className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  id="setup-exp"
                  type="text"
                  required
                  value={experience}
                  onChange={(e) => setExperience(e.target.value)}
                  placeholder="e.g. 2 years"
                  className="w-full pl-10 pr-3 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>
            </div>
          </div>

          <div>
            <span className="block text-xs font-medium text-slate-700 mb-1.5">
              Interview Mode
            </span>
            <div className="grid grid-cols-3 gap-2 p-1 bg-slate-100 rounded-lg">
              {(['Technical', 'HR', 'Behavioral'] as InterviewMode[]).map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setMode(option)}
                  className={`py-2 px-3 text-xs font-semibold rounded-md transition-colors ${
                    mode === option
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {option}
                </button>
              ))}
            </div>
          </div>

          {/* Resume Upload or Paste */}
          <div className="border border-slate-200 rounded-xl p-5 bg-slate-50/60">
            <div className="flex items-center justify-between gap-4 mb-3">
              <span className="text-xs font-semibold text-slate-800">
                Resume Context (Optional)
              </span>
              <div className="flex items-center gap-1 p-0.5 bg-slate-200/70 rounded-md">
                <button
                  type="button"
                  onClick={() => setResumeMode('pdf')}
                  className={`px-2.5 py-1 text-xs font-medium rounded ${
                    resumeMode === 'pdf' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
                  }`}
                >
                  Upload PDF
                </button>
                <button
                  type="button"
                  onClick={() => setResumeMode('text')}
                  className={`px-2.5 py-1 text-xs font-medium rounded ${
                    resumeMode === 'text' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
                  }`}
                >
                  Paste Text
                </button>
              </div>
            </div>

            {!analysisDone ? (
              resumeMode === 'pdf' ? (
                <div className="space-y-3">
                  <label
                    htmlFor="resume-file-input"
                    className="flex flex-col items-center justify-center border border-dashed border-slate-300 bg-white rounded-lg p-5 cursor-pointer hover:border-emerald-600 transition-colors text-center"
                  >
                    <FileUp className="w-6 h-6 text-emerald-600 mb-2" />
                    <span className="text-sm font-medium text-slate-700">
                      {resumeFile ? resumeFile.name : 'Choose PDF resume (max 5 MB)'}
                    </span>
                    <input
                      id="resume-file-input"
                      type="file"
                      accept="application/pdf"
                      className="hidden"
                      onChange={(e) => setResumeFile(e.target.files?.[0] || null)}
                    />
                  </label>

                  {resumeFile && (
                    <button
                      type="button"
                      onClick={handleAnalyzeResume}
                      disabled={analyzing}
                      className="w-full py-2 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 text-white text-xs font-semibold transition-colors"
                    >
                      {analyzing ? 'Extracting Resume Insights...' : 'Analyze PDF Resume'}
                    </button>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  <textarea
                    rows={3}
                    value={rawResumeInput}
                    onChange={(e) => setRawResumeInput(e.target.value)}
                    placeholder="Paste your skills, key projects, or summary..."
                    className="w-full p-3 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600 resize-none"
                  />
                  <button
                    type="button"
                    onClick={handleAnalyzeResume}
                    disabled={analyzing || rawResumeInput.trim().length < 20}
                    className="w-full py-2 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 text-white text-xs font-semibold transition-colors"
                  >
                    {analyzing ? 'Analyzing Summary...' : 'Extract Projects & Skills'}
                  </button>
                </div>
              )
            ) : (
              <div className="space-y-3 bg-white border border-slate-200 rounded-lg p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-emerald-700 flex items-center gap-1.5">
                    <FileText className="w-4 h-4" />
                    Resume Analyzed
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setAnalysisDone(false);
                      setResumeFile(null);
                      setProjects([]);
                      setSkills([]);
                      setResumeText('');
                      setResumeSummary('');
                    }}
                    className="text-xs text-slate-500 hover:text-slate-900 underline"
                  >
                    Replace
                  </button>
                </div>
                {resumeSummary && <p className="text-xs text-slate-600 leading-relaxed">{resumeSummary}</p>}
                {projects.length > 0 && (
                  <div>
                    <p className="text-xs font-medium text-slate-700">Detected Projects</p>
                    <p className="text-xs text-slate-600 mt-0.5">{projects.join(' · ')}</p>
                  </div>
                )}
                {skills.length > 0 && (
                  <div>
                    <p className="text-xs font-medium text-slate-700">Detected Skills</p>
                    <p className="text-xs text-slate-600 mt-0.5">{skills.join(' · ')}</p>
                  </div>
                )}
              </div>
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

          {!hasEnoughCredits && (
            <div className="px-4 py-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-sm flex items-center justify-between gap-4">
              <span>You need 50 credits to start a new session.</span>
              <Link
                to="/pricing"
                className="px-3 py-1.5 rounded-md bg-amber-600 text-white text-xs font-semibold whitespace-nowrap hover:bg-amber-700"
              >
                Refill Credits
              </Link>
            </div>
          )}

          <button
            type="submit"
            disabled={!role.trim() || !experience.trim() || starting || !hasEnoughCredits}
            className="w-full py-3 px-5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 disabled:text-slate-500 text-white text-sm font-semibold transition-colors"
          >
            {starting ? 'Generating Tailored Questions...' : 'Start Interview (50 Credits)'}
          </button>
        </form>
      </div>
    </div>
  );
}
