import React from 'react';
import {
  ArrowUpDown,
  Building2,
  Droplets,
  Flame,
  Gauge,
  ShieldCheck,
  Snowflake,
  Thermometer,
  Wind,
  Wrench,
  Zap,
} from 'lucide-react';

export interface SystemVisualMeta {
  icon: React.ComponentType<{ className?: string }>;
  badgeBgClass: string;
  iconColorClass: string;
  accentDotClass: string;
  shortCategory: string;
}

/**
 * Returns a consistent, calm icon + soft surface tint for any UK building services system.
 * Keeps visual cues intuitive across Asset Register, Home Overview, PPM Schedule, and Command Palette.
 */
export function getSystemVisualMeta(
  assetSystem?: string,
  assetDescription?: string
): SystemVisualMeta {
  const text = `${assetSystem || ''} ${assetDescription || ''}`.toLowerCase();

  if (/(fire|alarm|sprinkler|smoke|extinguisher|emergency light|bs 5839|bs 5266)/.test(text)) {
    return {
      icon: Flame,
      badgeBgClass: 'bg-rose-50 dark:bg-rose-950/50 border-rose-200/80 dark:border-rose-800/60',
      iconColorClass: 'text-rose-600 dark:text-rose-400',
      accentDotClass: 'bg-rose-500',
      shortCategory: 'Fire & Life Safety',
    };
  }

  if (/(water|legionella|l8|calorifier|cwst|tmv|plumbing|booster|tank|drain|hot water|dhw)/.test(text)) {
    return {
      icon: Droplets,
      badgeBgClass: 'bg-sky-50 dark:bg-sky-950/50 border-sky-200/80 dark:border-sky-800/60',
      iconColorClass: 'text-sky-600 dark:text-sky-400',
      accentDotClass: 'bg-sky-500',
      shortCategory: 'Water & L8',
    };
  }

  if (/(boiler|gas|heating|combustion|cp15|burner|radiator|lthw|flue|chp)/.test(text)) {
    return {
      icon: Thermometer,
      badgeBgClass: 'bg-orange-50 dark:bg-orange-950/50 border-orange-200/80 dark:border-orange-800/60',
      iconColorClass: 'text-orange-600 dark:text-orange-400',
      accentDotClass: 'bg-orange-500',
      shortCategory: 'Heating & Boilers',
    };
  }

  if (/(chiller|f-gas|fgas|cooling|refrigeration|split|vrf|vrv|ac |air con)/.test(text)) {
    return {
      icon: Snowflake,
      badgeBgClass: 'bg-cyan-50 dark:bg-cyan-950/50 border-cyan-200/80 dark:border-cyan-800/60',
      iconColorClass: 'text-cyan-600 dark:text-cyan-400',
      accentDotClass: 'bg-cyan-500',
      shortCategory: 'Cooling & F-Gas',
    };
  }

  if (/(ahu|hvac|ventilation|extract|fan|duct|air handling|fcu)/.test(text)) {
    return {
      icon: Wind,
      badgeBgClass: 'bg-indigo-50 dark:bg-indigo-950/50 border-indigo-200/80 dark:border-indigo-800/60',
      iconColorClass: 'text-indigo-600 dark:text-indigo-400',
      accentDotClass: 'bg-indigo-500',
      shortCategory: 'HVAC & Ventilation',
    };
  }

  if (/(electr|switchgear|eicr|distribution|db |lighting|ups|generator|pat |lv |hv |transformer)/.test(text)) {
    return {
      icon: Zap,
      badgeBgClass: 'bg-amber-50 dark:bg-amber-950/50 border-amber-200/80 dark:border-amber-800/60',
      iconColorClass: 'text-amber-600 dark:text-amber-400',
      accentDotClass: 'bg-amber-500',
      shortCategory: 'Electrical',
    };
  }

  if (/(lift|loler|elevator|escalator|hoist|platform|dumbwaiter)/.test(text)) {
    return {
      icon: ArrowUpDown,
      badgeBgClass: 'bg-violet-50 dark:bg-violet-950/50 border-violet-200/80 dark:border-violet-800/60',
      iconColorClass: 'text-violet-600 dark:text-violet-400',
      accentDotClass: 'bg-violet-500',
      shortCategory: 'Lifts & LOLER',
    };
  }

  if (/(security|cctv|access control|intercom|door|barrier|gate)/.test(text)) {
    return {
      icon: ShieldCheck,
      badgeBgClass: 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200/80 dark:border-emerald-800/60',
      iconColorClass: 'text-emerald-600 dark:text-emerald-400',
      accentDotClass: 'bg-emerald-500',
      shortCategory: 'Security & Access',
    };
  }

  if (/(bms|control|meter|pressure|gauge|sensor)/.test(text)) {
    return {
      icon: Gauge,
      badgeBgClass: 'bg-teal-50 dark:bg-teal-950/50 border-teal-200/80 dark:border-teal-800/60',
      iconColorClass: 'text-teal-600 dark:text-teal-400',
      accentDotClass: 'bg-teal-500',
      shortCategory: 'BMS & Controls',
    };
  }

  if (/(fabric|roof|eyebolt|fall|window|glazing|gutter|structural)/.test(text)) {
    return {
      icon: Building2,
      badgeBgClass: 'bg-slate-100 dark:bg-slate-800 border-slate-200/80 dark:border-slate-700',
      iconColorClass: 'text-slate-600 dark:text-slate-300',
      accentDotClass: 'bg-slate-500',
      shortCategory: 'Building Fabric',
    };
  }

  return {
    icon: Wrench,
    badgeBgClass: 'bg-slate-100 dark:bg-slate-800 border-slate-200/80 dark:border-slate-700',
    iconColorClass: 'text-slate-600 dark:text-slate-300',
    accentDotClass: 'bg-slate-400',
    shortCategory: 'Building Services',
  };
}

interface SystemIconAvatarProps {
  assetSystem?: string;
  assetDescription?: string;
  size?: 'xs' | 'sm' | 'md';
  title?: string;
}

export const SystemIconAvatar: React.FC<SystemIconAvatarProps> = ({
  assetSystem,
  assetDescription,
  size = 'sm',
  title,
}) => {
  const meta = getSystemVisualMeta(assetSystem, assetDescription);
  const Icon = meta.icon;
  const sizeClass =
    size === 'xs'
      ? 'w-5 h-5 rounded-md'
      : size === 'md'
      ? 'w-8 h-8 rounded-lg'
      : 'w-6 h-6 rounded-md';
  const iconClass =
    size === 'xs' ? 'w-3 h-3' : size === 'md' ? 'w-4 h-4' : 'w-3.5 h-3.5';

  return (
    <span
      className={`inline-flex items-center justify-center border shrink-0 ${sizeClass} ${meta.badgeBgClass}`}
      title={title || meta.shortCategory}
      aria-hidden="true"
    >
      <Icon className={`${iconClass} ${meta.iconColorClass}`} />
    </span>
  );
};
