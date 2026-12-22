import React from 'react';
import { Search, X } from 'lucide-react';

interface SearchBarProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  onSubmit?: () => void;
  className?: string;
}

export const SearchBar: React.FC<SearchBarProps> = ({
  value,
  onChange,
  placeholder = 'Search restaurants, dishes or cravings...',
  onSubmit,
  className = '',
}) => {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit?.();
      }}
      className={`relative flex items-center ${className}`}
      role="search"
    >
      <Search className="pointer-events-none absolute left-3.5 h-4 w-4 text-[#686B78]" />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-xl border border-[#E9E9EB] bg-white py-3 pr-10 pl-10 text-sm text-[#282C3F] placeholder-[#686B78] transition-colors focus:border-[#FC8019] focus:outline-none"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="Clear search"
          className="absolute right-2.5 flex h-7 w-7 items-center justify-center rounded-md text-[#686B78] transition-colors hover:bg-[#F7F7F7] hover:text-[#282C3F]"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </form>
  );
};
