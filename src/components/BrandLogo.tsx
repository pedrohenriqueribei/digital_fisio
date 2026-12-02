import React from 'react';
import fisioLogoLight from '../assets/images/digital_fisio_logo_1796220669336.jpg';
import fisioLogoDark from '../assets/images/digital_fisio_icon_1796220669484.jpg';

export interface BrandLogoProps {
  /**
   * 'glow': adaptive kinetic & nutrition emblem badge for light and dark surfaces
   * 'chip': deep midnight slate pill badge with luminous emerald/teal/sky emblem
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
  xs: { box: 'w-7 h-7 rounded-lg', text: 'text-base', sub: 'text-[9px]' },
  sm: { box: 'w-9 h-9 rounded-xl', text: 'text-lg', sub: 'text-[10px]' },
  md: { box: 'w-11 h-11 rounded-xl', text: 'text-xl', sub: 'text-[11px]' },
  lg: { box: 'w-12 h-12 rounded-2xl', text: 'text-2xl', sub: 'text-xs' },
  xl: { box: 'w-16 h-16 rounded-2xl', text: 'text-3xl', sub: 'text-sm' },
  '2xl': { box: 'w-24 h-24 rounded-3xl', text: 'text-4xl', sub: 'text-base' },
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

  const defaultSubtitleText = 'Reabilitação Física, Movimento & Nutrição';
  const subtitleText = typeof subtitle === 'string' ? subtitle : subtitle ? defaultSubtitleText : null;
  const isChip = variant === 'chip';

  return (
    <div className={`inline-flex items-center gap-3 select-none ${className}`}>
      {/* Digital Fisio Rehabilitation & Nutrition Emblem */}
      <div
        className={`relative shrink-0 p-[1.5px] shadow-sm transition-all duration-300 ${
          currentSize.box
        } ${
          isChip
            ? 'bg-gradient-to-tr from-emerald-400 via-teal-400 to-sky-400 ring-1 ring-teal-400/40 shadow-teal-500/20'
            : 'bg-gradient-to-tr from-emerald-500 via-teal-500 to-sky-500 shadow-teal-200/60 dark:shadow-teal-950/50 ring-1 ring-teal-500/25'
        } ${animated ? 'hover:scale-105 hover:shadow-md' : ''} ${badgeClassName}`}
      >
        <div
          className={`w-full h-full rounded-[inherit] overflow-hidden flex items-center justify-center ${
            isChip ? 'bg-[#101c33]' : 'bg-white dark:bg-[#101c33]'
          }`}
        >
          {isChip || !textDark ? (
            <img
              src={fisioLogoDark}
              alt="Digital Fisio - Reabilitação Física e Nutrição"
              referrerPolicy="no-referrer"
              className={`w-full h-full object-cover scale-115 transition-transform duration-300 ${
                animated ? 'group-hover:scale-125' : ''
              }`}
            />
          ) : (
            <>
              <img
                src={fisioLogoLight}
                alt="Digital Fisio - Reabilitação Física e Nutrição"
                referrerPolicy="no-referrer"
                className={`w-full h-full object-cover scale-125 dark:hidden transition-transform duration-300 ${
                  animated ? 'group-hover:scale-135' : ''
                }`}
              />
              <img
                src={fisioLogoDark}
                alt="Digital Fisio - Reabilitação Física e Nutrição"
                referrerPolicy="no-referrer"
                className={`hidden dark:block w-full h-full object-cover scale-115 transition-transform duration-300 ${
                  animated ? 'group-hover:scale-125' : ''
                }`}
              />
            </>
          )}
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
            <span className="bg-gradient-to-r from-teal-600 via-emerald-600 to-sky-600 dark:from-teal-400 dark:via-emerald-400 dark:to-sky-400 bg-clip-text text-transparent font-extrabold">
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
