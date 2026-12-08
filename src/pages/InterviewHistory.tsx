import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Plus, Search, Trash2 } from 'lucide-react';
import Navbar from '../components/Navbar';
import { useAuth } from '../context/AuthContext';
import { api, extractApiError } from '../lib/api';
import type { InterviewSummaryItem } from '../types';

export default function InterviewHistory() {
  const { userData, loadingAuth } = useAuth();
  const navigate = useNavigate();

  const [interviews, setInterviews] = useState<InterviewSummaryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [modeFilter, setModeFilter] = useState<'All' | 'Technical' | 'HR' | 'Behavioral'>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | 'completed' | 'Incompleted'>('All');

  useEffect(() => {
    if (loadingAuth) return;
    if (!userData) {
      setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);
    api
      .get<InterviewSummaryItem[]>('/api/interview/get-interview')
      .then((res) => {
        if (active) setInterviews(res.data);
      })
      .catch((err) => {
        if (active) setError(extractApiError(err, 'Failed to load interview history.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [userData, loadingAuth]);

  const handleDelete = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    try {
      await api.delete(`/api/interview/${id}`);
      setInterviews((prev) => prev.filter((item) => item._id !== id));
    } catch (err) {
      setError(extractApiError(err, 'Could not delete interview.'));
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return interviews.filter((item) => {
      const matchesSearch =
        !q ||
        item.role.toLowerCase().includes(q) ||
        item.experience.toLowerCase().includes(q);
      const matchesMode = modeFilter === 'All' || item.mode === modeFilter;
      const matchesStatus = statusFilter === 'All' || item.status === statusFilter;
      return matchesSearch && matchesMode && matchesStatus;
    });
  }, [interviews, search, modeFilter, statusFilter]);

  const completedList = interviews.filter((i) => i.status === 'completed');
  const avgScore = completedList.length
    ? (completedList.reduce((acc, i) => acc + (i.finalScore || 0), 0) / completedList.length).toFixed(1)
    : '0.0';

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <Navbar />

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
          <div className="flex items-start gap-3">
            <button
              type="button"
              onClick={() => navigate('/')}
              aria-label="Back to home"
              className="mt-0.5 p-2.5 rounded-lg bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
                Interview History
              </h1>
              <p className="text-sm text-slate-500 mt-1">
                Review past performance reports or resume in-progress practice sessions.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => navigate('/interview')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            New Interview
          </button>
        </div>

        {!userData && !loadingAuth ? (
          <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-4">
            <p className="text-sm text-slate-600">Sign in to view your saved interview reports and history.</p>
            <button
              type="button"
              onClick={() => navigate('/auth')}
              className="px-5 py-2.5 rounded-lg bg-slate-900 text-white text-sm font-semibold"
            >
              Sign In
            </button>
          </div>
        ) : (
          <>
            {/* Summary Metrics Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <p className="text-xs text-slate-500">Total Sessions</p>
                <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 mt-1">
                  {interviews.length}
                </p>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <p className="text-xs text-slate-500">Completed Reports</p>
                <p className="font-mono tabular-nums text-2xl font-bold text-slate-900 mt-1">
                  {completedList.length}
                </p>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <p className="text-xs text-slate-500">Average Overall Score</p>
                <p className="font-mono tabular-nums text-2xl font-bold text-emerald-700 mt-1">
                  {avgScore}/10
                </p>
              </div>
            </div>

            {/* Search & Filters */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 mb-6 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search by role or experience..."
                  className="w-full pl-10 pr-4 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                  {(['All', 'Technical', 'HR', 'Behavioral'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setModeFilter(m)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                        modeFilter === m ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                  {[
                    { key: 'All', label: 'All' },
                    { key: 'completed', label: 'Completed' },
                    { key: 'Incompleted', label: 'In Progress' },
                  ].map((st) => (
                    <button
                      key={st.key}
                      type="button"
                      onClick={() => setStatusFilter(st.key as 'All' | 'completed' | 'Incompleted')}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                        statusFilter === st.key ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {error && (
              <div className="mb-6 px-4 py-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm">
                {error}
              </div>
            )}

            {loading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((n) => (
                  <div key={n} className="h-24 bg-white border border-slate-200 rounded-xl animate-pulse" />
                ))}
              </div>
            ) : filtered.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-4">
                <p className="text-sm text-slate-600">
                  {interviews.length === 0
                    ? 'You have not completed any mock interviews yet.'
                    : 'No interviews match the selected filters.'}
                </p>
                <button
                  type="button"
                  onClick={() => navigate('/interview')}
                  className="px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition-colors"
                >
                  Start First Interview
                </button>
              </div>
            ) : (
              <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200 overflow-hidden">
                {filtered.map((item) => {
                  const isCompleted = item.status === 'completed';
                  return (
                    <div
                      key={item._id}
                      onClick={() =>
                        navigate(isCompleted ? `/report/${item._id}` : `/interview?resume=${item._id}`)
                      }
                      className="p-5 hover:bg-slate-50 cursor-pointer transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div>
                        <h2 className="font-display text-base font-semibold text-slate-900">
                          {item.role}
                        </h2>
                        <p className="text-xs text-slate-500 mt-1">
                          {item.experience} · {item.mode} Mode ·{' '}
                          {new Date(item.createdAt).toLocaleDateString()} ·{' '}
                          <span className={isCompleted ? 'text-emerald-700 font-medium' : 'text-amber-700 font-medium'}>
                            {isCompleted ? 'Completed' : 'In Progress'}
                          </span>
                        </p>
                      </div>

                      <div className="flex items-center gap-5 shrink-0">
                        <div className="text-right">
                          <p className="font-mono tabular-nums text-lg font-bold text-slate-900">
                            {isCompleted ? `${Number(item.finalScore || 0).toFixed(1)}/10` : `${item.answeredCount}/${item.questionCount}`}
                          </p>
                          <p className="text-xs text-slate-400">
                            {isCompleted ? 'Overall Score' : 'Answered'}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate(isCompleted ? `/report/${item._id}` : `/interview?resume=${item._id}`);
                          }}
                          className="px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-800 whitespace-nowrap"
                        >
                          {isCompleted ? 'View Report' : 'Resume'}
                        </button>

                        <button
                          type="button"
                          onClick={(e) => handleDelete(e, item._id)}
                          aria-label={`Delete ${item.role} interview`}
                          className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
