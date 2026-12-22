import React from 'react';

interface SmartMatchScoreProps {
  score: number;
  label?: string;
}

export const SmartMatchScore: React.FC<SmartMatchScoreProps> = ({
  score,
  label = 'match',
}) => {
  return (
    <div className="inline-flex items-baseline gap-1 text-sm font-bold text-[#1B7A43] tabular-nums">
      <span>{score}%</span>
      <span className="text-xs font-medium text-[#686B78]">{label}</span>
    </div>
  );
};
