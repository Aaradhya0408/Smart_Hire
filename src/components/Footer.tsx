import React from 'react';
import { Link } from 'react-router-dom';

export default function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-white mt-auto">
      <div className="max-w-6xl mx-auto px-6 py-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
        <div>
          <p className="font-display text-base font-bold text-slate-900">InterviewIQ.AI</p>
          <p className="text-sm text-slate-500 mt-1 max-w-md">
            Structured mock interviews powered by adaptive questioning, speech synthesis, and detailed rubric feedback.
          </p>
        </div>

        <div className="flex items-center gap-6 text-sm text-slate-600">
          <Link to="/interview" className="hover:text-slate-900 transition-colors whitespace-nowrap">
            Practice
          </Link>
          <Link to="/history" className="hover:text-slate-900 transition-colors whitespace-nowrap">
            History
          </Link>
          <Link to="/pricing" className="hover:text-slate-900 transition-colors whitespace-nowrap">
            Plans
          </Link>
          <span className="text-slate-400 whitespace-nowrap">© {new Date().getFullYear()} InterviewIQ.AI</span>
        </div>
      </div>
    </footer>
  );
}
