import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, MapPin } from 'lucide-react';
import { useSmartMatch } from '../context/SmartMatchContext';

interface CampusSelectorProps {
  compact?: boolean;
}

export const CampusSelector: React.FC<CampusSelectorProps> = ({ compact = false }) => {
  const { campuses, selectedCampus, setCampusById } = useSmartMatch();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  return (
    <div ref={containerRef} className="relative inline-block text-left">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className={`inline-flex items-center gap-2 rounded-lg border border-[#E9E9EB] bg-white transition-colors hover:border-[#FC8019]/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FC8019] ${
          compact ? 'px-3 py-2 text-xs sm:text-sm' : 'px-3.5 py-2.5 text-sm'
        }`}
        aria-expanded={open}
        aria-haspopup="listbox"
      >
        <MapPin className="h-4 w-4 shrink-0 text-[#FC8019]" />
        <span className="max-w-[200px] truncate font-semibold text-[#282C3F] sm:max-w-none">
          {selectedCampus.label}
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-[#686B78] transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          className="animate-fade-in absolute left-0 z-30 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-[#E9E9EB] bg-white p-2 shadow-lg"
        >
          <p className="px-3 py-2 text-xs font-semibold text-[#686B78]">
            Select campus delivery zone
          </p>
          <div className="space-y-1">
            {campuses.map((campus) => {
              const isSelected = campus.id === selectedCampus.id;
              return (
                <button
                  key={campus.id}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => {
                    setCampusById(campus.id);
                    setOpen(false);
                  }}
                  className={`flex w-full items-start justify-between rounded-lg px-3 py-2.5 text-left transition-colors ${
                    isSelected
                      ? 'bg-[#FC8019]/10 text-[#282C3F]'
                      : 'hover:bg-[#F7F7F7] text-[#3D4152]'
                  }`}
                >
                  <div>
                    <div className="text-sm font-semibold text-[#282C3F]">
                      {campus.label}
                    </div>
                    <div className="mt-0.5 text-xs text-[#686B78]">
                      {campus.gateNote}
                    </div>
                    <div className="mt-1 text-xs font-medium text-[#1B7A43] tabular-nums">
                      {campus.activeDropsCount} drops live · {campus.activeStudentsCount} students ordering
                    </div>
                  </div>
                  {isSelected && (
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#FC8019]" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
