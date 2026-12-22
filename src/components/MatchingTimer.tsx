import React from 'react';
import { Clock } from 'lucide-react';

interface MatchingTimerProps {
  remainingSeconds: number;
  size?: 'sm' | 'lg';
  showLabel?: boolean;
}

export function formatTimeRemaining(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const MatchingTimer: React.FC<MatchingTimerProps> = ({
  remainingSeconds,
  size = 'sm',
  showLabel = true,
}) => {
  const isExpired = remainingSeconds <= 0;
  const isUrgent = remainingSeconds > 0 && remainingSeconds <= 60;

  const textColor = isExpired
    ? 'text-[#B81F2F]'
    : isUrgent
    ? 'text-[#C25A06]'
    : 'text-[#282C3F]';

  if (size === 'lg') {
    return (
      <div className="flex items-center gap-2.5">
        <div
          className={`flex h-10 w-10 items-center justify-center rounded-lg border ${
            isExpired
              ? 'border-[#E43B4B]/30 bg-[#E43B4B]/10 text-[#B81F2F]'
              : isUrgent
              ? 'border-[#FC8019]/40 bg-[#FC8019]/10 text-[#C25A06]'
              : 'border-[#E9E9EB] bg-[#F7F7F7] text-[#282C3F]'
          }`}
        >
          <Clock className="h-5 w-5" />
        </div>
        <div>
          <div className={`font-['Plus_Jakarta_Sans'] text-2xl font-bold tabular-nums leading-none ${textColor}`}>
            {formatTimeRemaining(remainingSeconds)}
          </div>
          {showLabel && (
            <div className="mt-1 text-xs text-[#686B78]">
              {isExpired ? 'Matching window ended' : 'remaining to lock squad'}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <span className={`inline-flex items-center gap-1 text-xs font-semibold tabular-nums ${textColor}`}>
      <Clock className="h-3.5 w-3.5 shrink-0" />
      <span>
        {isExpired ? 'Ended' : `${formatTimeRemaining(remainingSeconds)} left`}
      </span>
    </span>
  );
};
