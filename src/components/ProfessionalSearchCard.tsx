import React from 'react';
import {
  User,
  ProfessionalType,
  PROFESSIONAL_TYPES_CONFIG,
  resolveProfessionalType,
  resolveCareCategory,
  isProfessionalAcceptingPatients,
} from '../types';
import { storage } from '../services/storage';
import { calculateMatchScore } from '../services/matchingEngine';
import {
  Activity,
  Stethoscope,
  HeartPulse,
  Sparkles,
  Dumbbell,
  Apple,
  ClipboardCheck,
  Flame,
  Building2,
  HeartHandshake,
  PauseCircle,
  Footprints,
  Mic,
  Accessibility,
} from 'lucide-react';

interface ProfessionalSearchCardProps {
  professional: User;
  patientUser?: User | null;
  onBook?: (professional: User) => void;
  onViewProfile?: (professional: User) => void;
  isPreview?: boolean;
  onPreviewBookingClick?: () => void;
}

export const getProfessionalBadgeInfo = (prof: User) => {
  const pType: ProfessionalType = resolveProfessionalType(prof.professionalType || prof.role);
  const cfg = PROFESSIONAL_TYPES_CONFIG[pType];
  const category = resolveCareCategory(pType);

  switch (pType) {
    case 'physiotherapist':
      return {
        label: `${cfg.label} · ${cfg.credentialShort}`,
        bg: 'bg-teal-50 dark:bg-teal-950/60',
        text: 'text-teal-900 dark:text-teal-300',
        border: 'border-teal-200 dark:border-teal-800',
        icon: <Activity className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />,
      };
    case 'chiropractor':
    case 'osteopath':
      return {
        label: `${cfg.label} · ${cfg.shortDesc}`,
        bg: 'bg-teal-50 dark:bg-teal-950/60',
        text: 'text-teal-900 dark:text-teal-300',
        border: 'border-teal-200 dark:border-teal-800',
        icon: <Stethoscope className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />,
      };
    case 'occupational_therapist':
      return {
        label: `${cfg.label} · ${cfg.credentialShort}`,
        bg: 'bg-teal-50 dark:bg-teal-950/60',
        text: 'text-teal-900 dark:text-teal-300',
        border: 'border-teal-200 dark:border-teal-800',
        icon: <Accessibility className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />,
      };
    case 'massage_therapist':
    case 'acupuncturist':
      return {
        label: `${cfg.label} · ${cfg.shortDesc}`,
        bg: 'bg-teal-50 dark:bg-teal-950/60',
        text: 'text-teal-900 dark:text-teal-300',
        border: 'border-teal-200 dark:border-teal-800',
        icon: <Sparkles className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />,
      };
    case 'podiatrist':
      return {
        label: `${cfg.label} · ${cfg.shortDesc}`,
        bg: 'bg-teal-50 dark:bg-teal-950/60',
        text: 'text-teal-900 dark:text-teal-300',
        border: 'border-teal-200 dark:border-teal-800',
        icon: <Footprints className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />,
      };
    case 'speech_therapist':
      return {
        label: `${cfg.label} · ${cfg.credentialShort}`,
        bg: 'bg-teal-50 dark:bg-teal-950/60',
        text: 'text-teal-900 dark:text-teal-300',
        border: 'border-teal-200 dark:border-teal-800',
        icon: <Mic className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />,
      };
    case 'personal_trainer':
      return {
        label: `${cfg.label} · ${cfg.credentialShort}`,
        bg: 'bg-emerald-50 dark:bg-emerald-950/60',
        text: 'text-emerald-900 dark:text-emerald-300',
        border: 'border-emerald-200 dark:border-emerald-800',
        icon: <Dumbbell className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />,
      };
    case 'physiologist':
      return {
        label: `${cfg.label} · ${cfg.shortDesc}`,
        bg: 'bg-emerald-50 dark:bg-emerald-950/60',
        text: 'text-emerald-900 dark:text-emerald-300',
        border: 'border-emerald-200 dark:border-emerald-800',
        icon: <HeartPulse className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />,
      };
    case 'nutritionist':
      return {
        label: `${cfg.label} · ${cfg.credentialShort}`,
        bg: 'bg-emerald-50 dark:bg-emerald-950/60',
        text: 'text-emerald-900 dark:text-emerald-300',
        border: 'border-emerald-200 dark:border-emerald-800',
        icon: <Apple className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />,
      };
    case 'physical_evaluator':
      return {
        label: `${cfg.label} · ${cfg.shortDesc}`,
        bg: 'bg-emerald-50 dark:bg-emerald-950/60',
        text: 'text-emerald-900 dark:text-emerald-300',
        border: 'border-emerald-200 dark:border-emerald-800',
        icon: <ClipboardCheck className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />,
      };
    case 'yoga_instructor':
      return {
        label: `${cfg.label} · ${cfg.shortDesc}`,
        bg: 'bg-emerald-50 dark:bg-emerald-950/60',
        text: 'text-emerald-900 dark:text-emerald-300',
        border: 'border-emerald-200 dark:border-emerald-800',
        icon: <Flame className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />,
      };
    default:
      return {
        label: `${cfg.label} · ${category === 'wellness' ? 'Movimento & Nutrição' : 'Reabilitação'}`,
        bg: 'bg-teal-50 dark:bg-teal-950/60',
        text: 'text-teal-900 dark:text-teal-300',
        border: 'border-teal-200 dark:border-teal-800',
        icon: <Activity className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />,
      };
  }
};

export const ProfessionalSearchCard: React.FC<ProfessionalSearchCardProps> = ({
  professional,
  patientUser,
  onBook,
  onViewProfile,
  isPreview = false,
  onPreviewBookingClick,
}) => {
  const [avatarFailed, setAvatarFailed] = React.useState(false);
  const badge = getProfessionalBadgeInfo(professional);
  const isAccepting = isProfessionalAcceptingPatients(professional);
  const pType = resolveProfessionalType(professional.professionalType || professional.role);
  const cfg = PROFESSIONAL_TYPES_CONFIG[pType];
  const careCategory = professional.careCategory || resolveCareCategory(pType);

  const hasSocialSlots = storage
    .getAvailabilitySlots(professional.id)
    .some(s => s.isSocial && s.isActive);

  const handleOpenProfile = () => {
    if (!isPreview && onViewProfile) {
      onViewProfile(professional);
    }
  };

  const credential = professional.registrationNumber || professional.crp;

  return (
    <div
      data-testid={isPreview ? 'preview-profile-card' : `professional-card-${professional.id}`}
      className={`group rounded-2xl border overflow-hidden shadow-xs transition-all flex flex-col justify-between ${
        isAccepting
          ? 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 hover:shadow-md'
          : 'bg-slate-50/60 dark:bg-slate-900/70 border-slate-200/80 dark:border-slate-800/80 opacity-90'
      }`}
    >
      <div>
        {/* Editorial Top Portrait Stage */}
        <div
          onClick={handleOpenProfile}
          className={`relative h-64 w-full overflow-hidden bg-slate-100 dark:bg-slate-800 border-b border-slate-200/80 dark:border-slate-800 ${
            !isPreview && onViewProfile ? 'cursor-pointer' : ''
          }`}
        >
          {professional.avatar && !avatarFailed ? (
            <img
              src={professional.avatar}
              alt={professional.name}
              referrerPolicy="no-referrer"
              onError={() => setAvatarFailed(true)}
              className="w-full h-full object-cover object-top transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.03]"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-teal-100 via-slate-100 to-teal-100 dark:from-teal-950/80 dark:via-slate-900 dark:to-slate-800 text-teal-800 dark:text-teal-200 font-['Outfit',sans-serif] font-semibold flex items-center justify-center text-6xl">
              {professional.name.charAt(0)}
            </div>
          )}

          {/* Measured Contrast Scrim */}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/30 to-transparent" />

          {/* Top-right Availability Status */}
          <div
            data-testid={
              isPreview
                ? 'preview-availability-badge'
                : `availability-badge-${professional.id}`
            }
            className={`absolute top-3 right-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-bold backdrop-blur-md border transition-colors duration-300 ${
              isAccepting
                ? 'bg-slate-950/65 text-emerald-300 border-white/15'
                : 'bg-slate-950/75 text-amber-300 border-white/15'
            }`}
          >
            {isAccepting ? (
              <span>Aceitando novos pacientes</span>
            ) : (
              <>
                <PauseCircle className="w-3 h-3 text-amber-300 shrink-0" />
                <span>Indisponível no momento</span>
              </>
            )}
          </div>

          {/* Identity Overlay on Lower Scrim */}
          <div className="absolute inset-x-0 bottom-0 p-5 text-white space-y-1">
            {!isPreview && onViewProfile ? (
              <button
                type="button"
                onClick={e => {
                  e.stopPropagation();
                  onViewProfile(professional);
                }}
                className="text-left text-lg font-bold text-white hover:text-teal-200 leading-tight transition-colors cursor-pointer block"
              >
                {professional.name}
              </button>
            ) : (
              <h3 className="text-lg font-bold text-white leading-tight">
                {professional.name}
              </h3>
            )}

            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-200 font-medium">
              {credential && (
                <>
                  <span className="font-semibold text-teal-200">
                    {credential}
                  </span>
                  <span className="text-white/40">·</span>
                </>
              )}
              {professional.ministryOrChurch && (
                <>
                  <span className="inline-flex items-center gap-1 text-teal-200">
                    <Building2 className="w-3 h-3" />
                    {professional.ministryOrChurch}
                  </span>
                  <span className="text-white/40">·</span>
                </>
              )}
              <span>
                {professional.city ? `${professional.city}, ${professional.state}` : 'Atendimento Online e Presencial'}
              </span>
            </div>
          </div>
        </div>

        <div className="p-5 sm:p-6 space-y-3.5">
          {/* Professional Type, Matching Score & Social Care */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <div
              className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[10px] font-bold border ${badge.bg} ${badge.text} ${badge.border}`}
            >
              {badge.icon}
              <span>{badge.label}</span>
            </div>

            {!isPreview && patientUser && patientUser.patientProfile && (() => {
              const match = calculateMatchScore(professional, patientUser);
              return (
                <div
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                    match.score >= 85
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800'
                      : 'bg-teal-50 text-teal-800 border-teal-200 dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-800'
                  }`}
                  title={match.highlights.join(' · ')}
                >
                  <Sparkles className="w-3 h-3 text-teal-600 dark:text-teal-400" />
                  <span>{match.score}% Compatível</span>
                </div>
              );
            })()}

            {hasSocialSlots && (
              <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-50 text-emerald-900 border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800 shadow-2xs">
                <HeartHandshake className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                <span>Atendimento Social</span>
              </div>
            )}
          </div>

          {/* Bio */}
          <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-3 leading-relaxed">
            {professional.bio || 'Profissional dedicado à reabilitação física, movimento e cuidado personalizado.'}
          </p>

          {/* Tags de Experiência Clínica */}
          {professional.clinicalTags && professional.clinicalTags.length > 0 && (
            <div className="space-y-1 pt-1">
              <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                Foco Clínico & Especialidades:
              </span>
              <div className="flex flex-wrap gap-1">
                {professional.clinicalTags.map((tag, idx) => (
                  <span
                    key={idx}
                    className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-teal-50 dark:bg-teal-950/60 text-teal-900 dark:text-teal-300 border border-teal-200/80 dark:border-teal-800/80"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Approaches / Abordagens */}
          {professional.approaches && professional.approaches.length > 0 && (
            <div className="flex flex-wrap gap-1 pt-1">
              {professional.approaches
                .filter(a => !professional.clinicalTags?.includes(a))
                .map((app, idx) => (
                  <span
                    key={idx}
                    className={`text-[10px] font-medium px-2 py-0.5 rounded-md ${
                      careCategory === 'wellness'
                        ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-900 dark:text-teal-300 border border-teal-100 dark:border-teal-900'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {app}
                  </span>
                ))}
            </div>
          )}
        </div>
      </div>

      {/* Card Footer: Price, Public Profile Link & Booking Action */}
      <div className="p-4 bg-slate-50/70 dark:bg-slate-800/60 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 flex-wrap">
        <div>
          <span className="text-[10px] text-slate-400 dark:text-slate-500 uppercase font-semibold block">
            Sessão de {professional.sessionDuration ?? cfg.defaultDuration} min
          </span>
          <span className="text-sm font-bold text-slate-900 dark:text-white tabular-nums">
            R$ {(professional.hourlyRate ?? cfg.defaultRate).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {!isPreview && onViewProfile && (
            <button
              type="button"
              onClick={() => onViewProfile(professional)}
              className="px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors cursor-pointer"
            >
              Ver Perfil
            </button>
          )}

          <button
            type="button"
            disabled={!isAccepting}
            onClick={() => {
              if (!isAccepting) return;
              if (isPreview) {
                onPreviewBookingClick?.();
                return;
              }
              onBook?.(professional);
            }}
            title={
              !isAccepting
                ? 'Este profissional está temporariamente indisponível para novos pacientes'
                : isPreview
                ? 'Botão ilustrativo de agendamento exibido ao paciente'
                : undefined
            }
            className={`px-4 py-2 text-xs font-semibold rounded-lg shadow-xs transition-colors cursor-pointer ${
              !isAccepting
                ? 'bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400 cursor-not-allowed shadow-none'
                : careCategory === 'wellness'
                ? 'text-white bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500'
                : 'text-white bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500'
            }`}
          >
            {!isAccepting ? 'Indisponível' : 'Agendar Sessão'}
          </button>
        </div>
      </div>
    </div>
  );
};
