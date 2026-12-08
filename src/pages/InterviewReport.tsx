import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import Navbar from '../components/Navbar';
import Step3Report from '../components/Step3Report';
import { api, extractApiError } from '../lib/api';
import type { InterviewReportData } from '../types';

export default function InterviewReport() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [report, setReport] = useState<InterviewReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!id) return;
    let active = true;
    setLoading(true);
    setError('');

    api
      .get<InterviewReportData>(`/api/interview/report/${id}`)
      .then((res) => {
        if (active) setReport(res.data);
      })
      .catch((err) => {
        if (active) setError(extractApiError(err, 'Failed to load interview report.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id]);

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <Navbar />
      <main className="flex-1">
        {loading ? (
          <div className="max-w-6xl mx-auto px-6 py-20 text-center">
            <p className="text-sm text-slate-500">Loading interview performance report...</p>
          </div>
        ) : error || !report ? (
          <div className="max-w-md mx-auto px-6 py-20 text-center space-y-4">
            <p className="text-sm text-rose-600">{error || 'Interview report not found.'}</p>
            <button
              type="button"
              onClick={() => navigate('/history')}
              className="px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-medium"
            >
              Back to History
            </button>
          </div>
        ) : (
          <Step3Report report={report} />
        )}
      </main>
    </div>
  );
}
