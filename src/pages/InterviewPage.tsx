import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import Navbar from '../components/Navbar';
import Step1SetUp from '../components/Step1SetUp';
import Step2Interview from '../components/Step2Interview';
import Step3Report from '../components/Step3Report';
import { useAuth } from '../context/AuthContext';
import { api, extractApiError } from '../lib/api';
import type { InterviewReportData, InterviewSessionData } from '../types';

export default function InterviewPage() {
  const { userData, loadingAuth } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const resumeId = searchParams.get('resume');

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [sessionData, setSessionData] = useState<InterviewSessionData | null>(null);
  const [reportData, setReportData] = useState<InterviewReportData | null>(null);
  const [loadingResume, setLoadingResume] = useState(Boolean(resumeId));
  const [resumeError, setResumeError] = useState('');

  useEffect(() => {
    if (!resumeId || loadingAuth || !userData) return;

    let active = true;
    setLoadingResume(true);
    setResumeError('');

    api
      .get<InterviewSessionData>(`/api/interview/session/${resumeId}`)
      .then((res) => {
        if (!active) return;
        setSessionData(res.data);
        setStep(2);
      })
      .catch((err) => {
        if (!active) return;
        setResumeError(extractApiError(err, 'Could not resume that interview session.'));
      })
      .finally(() => {
        if (active) setLoadingResume(false);
      });

    return () => {
      active = false;
    };
  }, [resumeId, loadingAuth, userData]);

  if (loadingAuth || loadingResume) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col">
        <Navbar />
        <div className="flex-1 flex items-center justify-center">
          <p className="text-sm text-slate-500">Loading interview workspace...</p>
        </div>
      </div>
    );
  }

  if (!userData) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col">
        <Navbar />
        <div className="flex-1 flex items-center justify-center px-4">
          <div className="bg-white border border-slate-200 rounded-xl p-8 max-w-md w-full text-center space-y-4">
            <h1 className="font-display text-xl font-bold text-slate-900">Sign in to start practicing</h1>
            <p className="text-sm text-slate-600">
              Sign in or try the demo candidate account to generate AI interview questions and save your reports.
            </p>
            <button
              type="button"
              onClick={() => navigate('/auth')}
              className="w-full py-2.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition-colors"
            >
              Go to Sign In
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <Navbar />
      <main className="flex-1">
        {resumeError && (
          <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-6">
            <div className="px-4 py-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm">
              {resumeError}
            </div>
          </div>
        )}

        {step === 1 && (
          <Step1SetUp
            onStart={(data) => {
              setSessionData(data);
              setStep(2);
            }}
          />
        )}

        {step === 2 && sessionData && (
          <Step2Interview
            interviewData={sessionData}
            onFinish={(report) => {
              setReportData(report);
              setStep(3);
            }}
          />
        )}

        {step === 3 && reportData && <Step3Report report={reportData} />}
      </main>
    </div>
  );
}
