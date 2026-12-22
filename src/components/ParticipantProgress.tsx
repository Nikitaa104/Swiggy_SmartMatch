import React from 'react';
import { Users } from 'lucide-react';

interface ParticipantProgressProps {
  current: number;
  required: number;
  compact?: boolean;
}

export const ParticipantProgress: React.FC<ParticipantProgressProps> = ({
  current,
  required,
  compact = false,
}) => {
  const ratio = Math.min(1, required > 0 ? current / required : 0);
  const isComplete = current >= required;
  const remaining = Math.max(0, required - current);

  return (
    <div className="w-full">
      <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
        <span className="inline-flex items-center gap-1.5 font-semibold text-[#282C3F] tabular-nums">
          <Users className="h-3.5 w-3.5 text-[#686B78]" />
          {current}/{required} students joined
        </span>
        {!compact && (
          <span
            className={`font-medium ${
              isComplete ? 'text-[#1B7A43]' : 'text-[#C25A06]'
            }`}
          >
            {isComplete
              ? 'Squad complete'
              : remaining === 1
              ? '1 more needed'
              : `${remaining} more needed`}
          </span>
        )}
      </div>

      <div className="h-2 w-full overflow-hidden rounded-full bg-[#E9E9EB]">
        <div
          className={`h-full origin-left rounded-full transition-transform duration-300 ease-out ${
            isComplete ? 'bg-[#48C479]' : 'bg-[#FC8019]'
          }`}
          style={{ transform: `scaleX(${ratio})` }}
          role="progressbar"
          aria-valuenow={current}
          aria-valuemin={0}
          aria-valuemax={required}
        />
      </div>
    </div>
  );
};
