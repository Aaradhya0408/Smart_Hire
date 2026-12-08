import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import { ArrowRight, BarChart3, Clock, FileText, Mic, Bot } from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import AuthModal from '../components/AuthModal';
import { useAuth } from '../context/AuthContext';

import hrImg from '../assets/HR.png';
import techImg from '../assets/tech.png';
import confidenceImg from '../assets/confi.png';
import creditImg from '../assets/credit.png';
import evalImg from '../assets/ai-ans.png';
import resumeImg from '../assets/resume.png';
import pdfImg from '../assets/pdf.png';
import analyticsImg from '../assets/history.png';

export default function Home() {
  const { userData } = useAuth();
  const [showAuth, setShowAuth] = useState(false);
  const navigate = useNavigate();

  const handleProtectedAction = (path: string) => {
    if (!userData) {
      setShowAuth(true);
      return;
    }
    navigate(path);
  };

  const steps = [
    {
      num: '01.',
      icon: <Bot className="w-5 h-5 text-emerald-700" />,
      title: 'Role & Resume Setup',
      desc: 'Select your target role, experience level, and optionally upload a PDF resume so questions adapt to your real projects.',
    },
    {
      num: '02.',
      icon: <Mic className="w-5 h-5 text-emerald-700" />,
      title: 'Timed Voice Interview',
      desc: 'Answer progressive Easy, Medium, and Hard questions by voice or text with an AI interviewer avatar and live countdown.',
    },
    {
      num: '03.',
      icon: <BarChart3 className="w-5 h-5 text-emerald-700" />,
      title: 'Rubric Analytics & PDF',
      desc: 'Review scores across Confidence, Communication, and Correctness, inspect ideal answer guides, and export a PDF report.',
    },
  ];

  const capabilities = [
    {
      image: evalImg,
      icon: <Bot className="w-5 h-5" />,
      title: 'Structured Answer Evaluation',
      desc: 'Every response is scored across confidence, communication clarity, and technical correctness with specific improvement tips.',
    },
    {
      image: resumeImg,
      icon: <FileText className="w-5 h-5" />,
      title: 'PDF Resume Parsing',
      desc: 'Upload your resume to automatically extract skills, projects, and experience so the interviewer probes your actual work.',
    },
    {
      image: pdfImg,
      icon: <Clock className="w-5 h-5" />,
      title: 'Downloadable PDF Reports',
      desc: 'Export complete interview transcripts, question-level breakdowns, and coaching advice for offline review.',
    },
    {
      image: analyticsImg,
      icon: <BarChart3 className="w-5 h-5" />,
      title: 'Progress & History Tracking',
      desc: 'Compare scores across past sessions, resume incomplete interviews, and track improvement across roles over time.',
    },
  ];

  const modes = [
    {
      img: techImg,
      title: 'Technical Mode',
      desc: 'System architecture, debugging workflows, trade-offs, and implementation depth tailored to your stack.',
    },
    {
      img: hrImg,
      title: 'HR & Behavioral Mode',
      desc: 'Structured storytelling, conflict resolution, ownership, and leadership scenarios scored against real rubrics.',
    },
    {
      img: confidenceImg,
      title: 'Voice & Pacing Simulation',
      desc: 'Spoken interviewer delivery with browser speech recognition and per-question timers that mirror live rounds.',
    },
    {
      img: creditImg,
      title: 'Flexible Practice Credits',
      desc: 'Start with 100 free credits on signup and claim free practice refills anytime on the Plans page.',
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col text-slate-900">
      <Navbar />

      <main className="flex-1">
        {/* Hero Section */}
        <section className="max-w-6xl mx-auto px-6 pt-16 pb-20">
          <div className="max-w-3xl mx-auto text-center">
            <p className="text-xs font-medium tracking-wide text-emerald-700 mb-4">
              Adaptive Mock Interviews · Voice & Text · Instant Rubric Reports
            </p>
            <motion.h1
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35 }}
              className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-slate-900 leading-[1.1] [text-wrap:balance]"
            >
              Practice interviews with realistic AI feedback
            </motion.h1>
            <p className="text-slate-600 mt-6 text-base sm:text-lg leading-relaxed max-w-2xl mx-auto">
              Run role-specific technical and HR mock interviews tailored to your resume, answer under real time limits, and get actionable coaching after every question.
            </p>

            <div className="flex flex-wrap items-center justify-center gap-4 mt-9">
              <button
                type="button"
                onClick={() => handleProtectedAction('/interview')}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition-colors whitespace-nowrap"
              >
                Start Mock Interview
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => handleProtectedAction('/history')}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-sm font-semibold transition-colors whitespace-nowrap"
              >
                View Interview History
              </button>
            </div>
          </div>

          {/* 3-Step Workflow Strip */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-16">
            {steps.map((item) => (
              <div
                key={item.num}
                className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <span className="font-mono text-sm font-semibold text-emerald-700">
                      {item.num}
                    </span>
                    <div className="w-9 h-9 rounded-lg bg-emerald-50 flex items-center justify-center">
                      {item.icon}
                    </div>
                  </div>
                  <h2 className="font-display text-lg font-semibold text-slate-900">
                    {item.title}
                  </h2>
                  <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Capabilities Section */}
        <section className="border-t border-slate-200 bg-white py-20">
          <div className="max-w-6xl mx-auto px-6">
            <div className="max-w-2xl mb-12">
              <h2 className="font-display text-3xl font-bold text-slate-900">
                Built for focused interview preparation
              </h2>
              <p className="text-slate-600 mt-3 text-base">
                Everything you need from resume parsing to post-interview diagnostics in one workflow.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {capabilities.map((item) => (
                <div
                  key={item.title}
                  className="bg-slate-50/70 border border-slate-200 rounded-xl p-6 flex flex-col sm:flex-row items-center gap-6"
                >
                  <div className="w-full sm:w-40 h-32 shrink-0 bg-white border border-slate-200 rounded-lg flex items-center justify-center p-3">
                    <img
                      src={item.image}
                      alt={item.title}
                      referrerPolicy="no-referrer"
                      className="max-h-full max-w-full object-contain"
                    />
                  </div>
                  <div>
                    <h3 className="font-display text-lg font-semibold text-slate-900">
                      {item.title}
                    </h3>
                    <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                      {item.desc}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Interview Modes Section */}
        <section className="border-t border-slate-200 bg-slate-50 py-20">
          <div className="max-w-6xl mx-auto px-6">
            <div className="max-w-2xl mb-12">
              <h2 className="font-display text-3xl font-bold text-slate-900">
                Multiple interview modes
              </h2>
              <p className="text-slate-600 mt-3 text-base">
                Switch seamlessly between technical deep dives, behavioral interviews, and voice practice.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {modes.map((mode) => (
                <div
                  key={mode.title}
                  className="bg-white border border-slate-200 rounded-xl p-6 flex items-center justify-between gap-6"
                >
                  <div>
                    <h3 className="font-display text-lg font-semibold text-slate-900">
                      {mode.title}
                    </h3>
                    <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                      {mode.desc}
                    </p>
                  </div>
                  <div className="w-24 h-24 shrink-0 flex items-center justify-center">
                    <img
                      src={mode.img}
                      alt={mode.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      {showAuth && <AuthModal onClose={() => setShowAuth(false)} />}
      <Footer />
    </div>
  );
}
