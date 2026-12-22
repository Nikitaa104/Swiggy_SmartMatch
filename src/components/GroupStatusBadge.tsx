import React from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Compass,
  Flame,
  Radio,
} from 'lucide-react';
import { DropStatus } from '../types/smartmatch';

interface GroupStatusBadgeProps {
  status: DropStatus;
}

const STATUS_CONFIG: Record<
  DropStatus,
  {
    icon: React.FC<{ className?: string }>;
    textColor: string;
    bgColor: string;
    borderColor: string;
  }
> = {
  'Matching Live': {
    icon: Radio,
    textColor: 'text-[#282C3F]',
    bgColor: 'bg-[#F7F7F7]',
    borderColor: 'border-[#E9E9EB]',
  },
  'Almost There': {
    icon: Flame,
    textColor: 'text-[#C25A06]',
    bgColor: 'bg-[#FC8019]/10',
    borderColor: 'border-[#FC8019]/30',
  },
  'Group Confirmed': {
    icon: CheckCircle2,
    textColor: 'text-[#1B7A43]',
    bgColor: 'bg-[#48C479]/12',
    borderColor: 'border-[#48C479]/35',
  },
  'Matching Failed': {
    icon: AlertCircle,
    textColor: 'text-[#B81F2F]',
    bgColor: 'bg-[#E43B4B]/10',
    borderColor: 'border-[#E43B4B]/30',
  },
  'Finding Alternatives': {
    icon: Compass,
    textColor: 'text-[#3D4152]',
    bgColor: 'bg-[#F7F7F7]',
    borderColor: 'border-[#D4D5D9]',
  },
};

export const GroupStatusBadge: React.FC<GroupStatusBadgeProps> = ({ status }) => {
  const cfg = STATUS_CONFIG[status];
  const Icon = cfg.icon;

  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border px-2 py-1 text-xs font-semibold ${cfg.bgColor} ${cfg.borderColor} ${cfg.textColor}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" />
      <span>{status}</span>
    </span>
  );
};
