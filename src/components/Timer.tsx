import React from 'react';
import { buildStyles, CircularProgressbar } from 'react-circular-progressbar';
import 'react-circular-progressbar/dist/styles.css';

interface TimerProps {
  timeLeft: number;
  totalTime: number;
}

export default function Timer({ timeLeft, totalTime }: TimerProps) {
  const safeTotal = totalTime > 0 ? totalTime : 60;
  const percentage = Math.max(0, Math.min(100, (timeLeft / safeTotal) * 100));
  const isLow = timeLeft <= 15;

  return (
    <div className="w-20 h-20 font-mono tabular-nums">
      <CircularProgressbar
        value={percentage}
        text={`${timeLeft}s`}
        styles={buildStyles({
          textSize: '24px',
          pathColor: isLow ? '#dc2626' : '#059669',
          textColor: isLow ? '#dc2626' : '#0f172a',
          trailColor: '#e2e8f0',
        })}
      />
    </div>
  );
}
