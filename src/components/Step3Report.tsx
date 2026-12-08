import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Download, RotateCcw } from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { buildStyles, CircularProgressbar } from 'react-circular-progressbar';
import 'react-circular-progressbar/dist/styles.css';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { InterviewReportData } from '../types';

interface Step3ReportProps {
  report: InterviewReportData;
}

export default function Step3Report({ report }: Step3ReportProps) {
  const navigate = useNavigate();

  const finalScore = Number((report.finalScore ?? 0).toFixed(1));
  const confidence = Number((report.confidence ?? 0).toFixed(1));
  const communication = Number((report.communication ?? 0).toFixed(1));
  const correctness = Number((report.correctness ?? 0).toFixed(1));
  const questions = report.questionWiseScore ?? [];

  const percentage = Math.max(0, Math.min(100, (finalScore / 10) * 100));

  let performanceText = 'Needs structured practice';
  let shortTagline = 'Focus on clear frameworks and concrete technical examples.';
  if (finalScore >= 8) {
    performanceText = 'Strong hiring signal';
    shortTagline = 'Clear, well-structured responses with solid depth across questions.';
  } else if (finalScore >= 6) {
    performanceText = 'Solid baseline performance';
    shortTagline = 'Good foundation; sharpen edge cases and measurable outcomes.';
  }

  const skills = [
    { label: 'Confidence', value: confidence },
    { label: 'Communication', value: communication },
    { label: 'Correctness', value: correctness },
  ];

  const chartData = questions.map((q, index) => ({
    name: `Q${index + 1}`,
    score: q.score || 0,
  }));

  const downloadPDF = () => {
    const doc = new jsPDF('p', 'mm', 'a4');
    const pageWidth = doc.internal.pageSize.getWidth();
    const margin = 16;
    const contentWidth = pageWidth - margin * 2;
    let y = 20;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(18);
    doc.setTextColor(5, 150, 105);
    doc.text('InterviewIQ.AI Performance Report', pageWidth / 2, y, { align: 'center' });
    y += 7;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(71, 85, 105);
    const metaLine = [
      report.role || 'Mock Interview',
      report.experience || '',
      report.mode ? `${report.mode} Mode` : '',
      report.createdAt ? new Date(report.createdAt).toLocaleDateString() : new Date().toLocaleDateString(),
    ]
      .filter(Boolean)
      .join('  |  ');
    doc.text(metaLine, pageWidth / 2, y, { align: 'center' });
    y += 10;

    doc.setFillColor(240, 253, 244);
    doc.roundedRect(margin, y, contentWidth, 18, 3, 3, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(15, 23, 42);
    doc.text(
      `Overall: ${finalScore}/10   |   Confidence: ${confidence}/10   |   Communication: ${communication}/10   |   Correctness: ${correctness}/10`,
      pageWidth / 2,
      y + 11,
      { align: 'center' }
    );
    y += 26;

    const advice = report.overallAdvice || shortTagline;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('Coaching Summary', margin, y);
    y += 5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    const splitAdvice = doc.splitTextToSize(advice, contentWidth);
    doc.text(splitAdvice, margin, y);
    y += splitAdvice.length * 5 + 8;

    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      head: [['#', 'Question', 'Score', 'Feedback']],
      body: questions.map((q, i) => [
        `${i + 1}`,
        q.question || '',
        `${q.score ?? 0}/10`,
        q.feedback || 'No feedback recorded.',
      ]),
      styles: { fontSize: 9, cellPadding: 4, valign: 'top' },
      headStyles: { fillColor: [5, 150, 105], textColor: 255 },
      columnStyles: {
        0: { cellWidth: 10, halign: 'center' },
        1: { cellWidth: 65 },
        2: { cellWidth: 18, halign: 'center' },
        3: { cellWidth: 'auto' },
      },
      alternateRowStyles: { fillColor: [248, 250, 252] },
    });

    doc.save('InterviewIQ_Performance_Report.pdf');
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div className="flex items-start gap-3">
          <button
            type="button"
            onClick={() => navigate('/history')}
            aria-label="Back to interview history"
            className="mt-0.5 p-2.5 rounded-lg bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
              Interview Performance Report
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              {[report.role, report.experience, report.mode ? `${report.mode} Mode` : '']
                .filter(Boolean)
                .join(' · ') || 'Structured evaluation across all interview questions'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/interview')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-sm font-medium transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-4 h-4" />
            New Practice
          </button>
          <button
            type="button"
            onClick={downloadPDF}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition-colors whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            Download PDF
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Overall & Skills */}
        <div className="lg:col-span-4 space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 text-center">
            <p className="text-xs font-medium text-slate-500 mb-4">Overall Score</p>
            <div className="w-28 h-28 mx-auto font-mono tabular-nums">
              <CircularProgressbar
                value={percentage}
                text={`${finalScore}/10`}
                styles={buildStyles({
                  textSize: '18px',
                  pathColor: '#059669',
                  textColor: '#0f172a',
                  trailColor: '#e2e8f0',
                })}
              />
            </div>
            <p className="font-display text-base font-semibold text-slate-900 mt-4">
              {performanceText}
            </p>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">{shortTagline}</p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <h2 className="font-display text-base font-semibold text-slate-900 mb-5">
              Skill Breakdown
            </h2>
            <div className="space-y-4">
              {skills.map((skill) => (
                <div key={skill.label}>
                  <div className="flex items-center justify-between text-sm mb-1.5">
                    <span className="text-slate-700">{skill.label}</span>
                    <span className="font-mono tabular-nums font-semibold text-emerald-700">
                      {skill.value}/10
                    </span>
                  </div>
                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-emerald-600 rounded-full"
                      style={{ width: `${Math.min(100, skill.value * 10)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {report.overallAdvice && (
            <div className="bg-white border border-slate-200 rounded-xl p-6">
              <h2 className="font-display text-base font-semibold text-slate-900 mb-2">
                Coaching Summary
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">{report.overallAdvice}</p>
            </div>
          )}
        </div>

        {/* Right Column: Chart & Question Breakdown */}
        <div className="lg:col-span-8 space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <h2 className="font-display text-base font-semibold text-slate-900 mb-4">
              Score Progression Across Questions
            </h2>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#64748b' }} />
                  <YAxis domain={[0, 10]} tick={{ fontSize: 12, fill: '#64748b' }} />
                  <Tooltip />
                  <Area
                    type="monotone"
                    dataKey="score"
                    stroke="#059669"
                    fill="#d1fae5"
                    strokeWidth={2.5}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <h2 className="font-display text-base font-semibold text-slate-900 mb-5">
              Question-by-Question Review
            </h2>
            <div className="divide-y divide-slate-200">
              {questions.map((q, index) => (
                <div key={index} className="py-5 first:pt-0 last:pb-0 space-y-3">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-xs text-slate-500">
                        Question {index + 1} · <span className="capitalize">{q.difficulty || 'medium'}</span>
                        {q.focusArea ? ` · ${q.focusArea}` : ''}
                      </p>
                      <h3 className="text-sm sm:text-base font-semibold text-slate-900 mt-1">
                        {q.question}
                      </h3>
                    </div>
                    <span className="font-mono tabular-nums text-sm font-bold text-emerald-700 shrink-0">
                      {q.score ?? 0}/10
                    </span>
                  </div>

                  {q.answer && (
                    <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5">
                      <p className="text-xs font-medium text-slate-500 mb-1">Your Response</p>
                      <p className="text-sm text-slate-700 leading-relaxed">{q.answer}</p>
                    </div>
                  )}

                  <div className="bg-emerald-50/70 border border-emerald-200 rounded-lg p-3.5 space-y-1.5">
                    <p className="text-xs font-semibold text-emerald-800">Interviewer Feedback</p>
                    <p className="text-sm text-slate-800 leading-relaxed">
                      {q.feedback || 'No feedback available for this question.'}
                    </p>
                    {q.improvementTip && (
                      <p className="text-xs text-slate-600 pt-1">
                        <strong className="text-slate-800">Next step:</strong> {q.improvementTip}
                      </p>
                    )}
                    {q.idealAnswerSummary && (
                      <p className="text-xs text-slate-600">
                        <strong className="text-slate-800">Strong answer covers:</strong> {q.idealAnswerSummary}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
