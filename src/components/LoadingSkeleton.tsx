import React from 'react';

interface LoadingSkeletonProps {
  count?: number;
  variant?: 'card' | 'drop';
}

export const LoadingSkeleton: React.FC<LoadingSkeletonProps> = ({
  count = 3,
  variant = 'card',
}) => {
  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="overflow-hidden rounded-xl border border-[#E9E9EB] bg-white"
          aria-hidden="true"
        >
          <div className="aspect-[16/10] w-full animate-pulse bg-[#F1F1F3]" />
          <div className="space-y-3 p-4">
            <div className="h-4 w-2/3 animate-pulse rounded bg-[#F1F1F3]" />
            <div className="h-3 w-1/2 animate-pulse rounded bg-[#F1F1F3]" />
            {variant === 'drop' && (
              <>
                <div className="h-2 w-full animate-pulse rounded bg-[#F1F1F3]" />
                <div className="h-9 w-full animate-pulse rounded-lg bg-[#F1F1F3]" />
              </>
            )}
          </div>
        </div>
      ))}
    </div>
  );
};
