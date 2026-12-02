import React from 'react';
import { Activity } from 'lucide-react';

export interface BrandLogoProps {
  /**
   * 'glow': vibrant teal-to-sky kinetic badge for light and dark surfaces
   * 'chip': dark slate pill badge with luminous teal/emerald accent
   */
  variant?: 'glow' | 'chip';
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  showText?: boolean;
  subtitle?: string | boolean;
  textDark?: boolean;
  className?: string;
  badgeClassName?: string;
  animated?: boolean;
}

const sizeMap = {
  xs: { box: 'w-6 h-6 rounded-lg', icon: 'w-3.5 h-3.5', text: 'text-base', sub: 'text-[9px]' },
  sm: { box: 'w-8 h-8 rounded-xl', icon: 'w-4 h-4', text: 'text-lg', sub: 'text-[10px]' },
  md: { box: 'w-10 h-10 rounded-xl', icon: 'w-5 h-5', text: 'text-xl', sub: 'text-[11px]' },
  lg: { box: 'w-13 h-13 rounded-2xl', icon: 'w-7 h-7', text: 'text-2xl', sub: 'text-xs' },
  xl: { box: 'w-16 h-16 rounded-2xl', icon: 'w-8 h-8', text: 'text-3xl', sub: 'text-sm' },
  '2xl': { box: 'w-24 h-24 rounded-3xl', icon: 'w-12 h-12', text: 'text-4xl', sub: 'text-base' },
};

export const BrandLogo: React.FC<BrandLogoProps> = ({
  variant = 'glow',
  size = 'md',
  showText = true,
  subtitle = true,
  textDark = true,
  className = '',
  badgeClassName = '',
  animated = false,
}) => {
  const currentSize = sizeMap[size] || sizeMap.md;

  const defaultSubtitleText = 'Fisioterapia, Reabilitação & Movimento';
  const subtitleText = typeof subtitle === 'string' ? subtitle : subtitle ? defaultSubtitleText : null;

  return (
    <div className={`inline-flex items-center gap-3 select-none ${className}`}>
      {/* Digital Fisio Kinetic Pulse Badge */}
      <div
        className={`relative shrink-0 p-[1.5px] shadow-sm transition-all duration-300 ${
          currentSize.box
        } ${
          variant === 'chip'
            ? 'bg-gradient-to-tr from-teal-400 via-sky-400 to-emerald-400 ring-1 ring-teal-400/40 shadow-teal-500/20'
            : 'bg-gradient-to-tr from-teal-500 via-sky-500 to-emerald-500 shadow-sky-200/60 dark:shadow-teal-950/50 ring-1 ring-teal-500/20'
        } ${animated ? 'hover:scale-105 hover:shadow-md' : ''} ${badgeClassName}`}
      >
        <div
          className={`w-full h-full rounded-[inherit] flex items-center justify-center ${
            variant === 'chip'
              ? 'bg-slate-950 text-teal-300'
              : 'bg-gradient-to-br from-teal-600 via-sky-700 to-emerald-700 text-white'
          }`}
        >
          <Activity
            className={`${currentSize.icon} transition-transform duration-300 ${
              animated ? 'group-hover:scale-110' : ''
            }`}
            strokeWidth={2.4}
            aria-hidden="true"
          />
        </div>

        {/* Live care indicator dot */}
        <span className="absolute -top-0.5 -right-0.5 flex h-2 w-2">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-teal-400 opacity-75"></span>
          <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
        </span>
      </div>

      {/* Typography / Wordmark */}
      {showText && (
        <div className="leading-tight">
          <div className={`font-bold tracking-tight ${currentSize.text} flex items-center gap-1`}>
            <span className={textDark ? 'text-slate-900 dark:text-white' : 'text-white'}>Digital</span>
            <span className="bg-gradient-to-r from-teal-600 via-sky-600 to-emerald-600 dark:from-teal-400 dark:via-sky-400 dark:to-emerald-400 bg-clip-text text-transparent font-extrabold">
              Fisio
            </span>
          </div>

          {subtitleText && (
            <p
              className={`font-medium tracking-normal mt-0.5 ${currentSize.sub} hidden md:block ${
                textDark ? 'text-slate-500 dark:text-slate-400' : 'text-slate-300'
              }`}
            >
              {subtitleText}
            </p>
          )}
        </div>
      )}
    </div>
  );
};
