import React from 'react';
import { ContactUs } from './ContactUs';
import { BrandLogo } from './BrandLogo';
import heroClinicImg from '../assets/images/clinic_telehealth_studio_1795294982620.jpg';
import {
  Shield,
  Clock,
  ArrowRight,
  UserPlus,
  CheckCircle2,
  Heart,
  LogIn,
  Activity,
  Dumbbell,
  Stethoscope,
  Sparkles,
} from 'lucide-react';

interface LandingHeroProps {
  onFindPsychologist: () => void;
  onRegisterPsychologist: () => void;
  onRegisterPatient: () => void;
  onOpenLogin: () => void;
}

export const LandingHero: React.FC<LandingHeroProps> = ({
  onFindPsychologist,
  onRegisterPsychologist,
  onRegisterPatient,
  onOpenLogin,
}) => {
  return (
    <div className="space-y-16 py-6 sm:py-8">
      {/* 1. Hero Section Welcome Banner */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 sm:p-10 md:p-12 shadow-xs overflow-hidden transition-colors duration-200">
          {/* Left Text Column */}
          <div className="lg:col-span-7 flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <div className="inline-flex flex-wrap items-center gap-x-2 gap-y-1 max-w-full px-3 py-1.5 bg-teal-50/80 dark:bg-teal-950/60 border border-teal-200/80 dark:border-teal-800/80 rounded-2xl sm:rounded-full text-xs font-semibold text-teal-900 dark:text-teal-300 shadow-xs">
                <Activity className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
                <span>Boas-vindas à Digital Fisio</span>
                <span aria-hidden="true" className="text-teal-300 dark:text-teal-700">·</span>
                <span className="text-slate-600 dark:text-slate-400 font-normal">
                  13 Especialidades em Reabilitação, Movimento & Saúde
                </span>
              </div>

              <h1 className="text-3xl sm:text-4xl lg:text-[2.75rem] font-bold tracking-tight text-slate-900 dark:text-white leading-[1.12] text-balance">
                Reabilitação física, movimento funcional, terapias integrativas e performance{' '}
                <span className="bg-gradient-to-r from-teal-700 via-emerald-600 to-sky-600 dark:from-teal-400 dark:via-emerald-400 dark:to-sky-400 bg-clip-text text-transparent">
                  em um só lugar.
                </span>
              </h1>

              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
                Uma plataforma completa para conectar pacientes a{' '}
                <strong>fisioterapeutas, quiropraxistas, osteopatas, terapeutas ocupacionais, acupunturistas, massoterapeutas, podólogos e fonoaudiólogos</strong>
                , além de <strong>personal trainers, fisiologistas, nutricionistas, avaliadores físicos e instrutores de yoga</strong>.
              </p>
            </div>

            {/* Quick Action Options */}
            <div className="space-y-3 pt-2">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  onClick={onFindPsychologist}
                  className="flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 rounded-xl shadow-xs transition-colors cursor-pointer"
                >
                  <span>Explorar Especialistas</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <button
                  onClick={onRegisterPatient}
                  className="flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-teal-900 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/60 hover:bg-teal-100 dark:hover:bg-teal-900/60 border border-teal-200 dark:border-teal-800 rounded-xl transition-colors cursor-pointer"
                >
                  <Heart className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                  <span>Cadastrar como Paciente</span>
                </button>

                <button
                  onClick={onRegisterPsychologist}
                  className="flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition-colors cursor-pointer"
                >
                  <UserPlus className="w-4 h-4 text-slate-600 dark:text-slate-400" />
                  <span>Sou Profissional</span>
                </button>
              </div>

              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 pt-1">
                <span>Já possui cadastro?</span>
                <button
                  onClick={onOpenLogin}
                  className="font-semibold text-teal-700 dark:text-teal-400 hover:text-teal-800 dark:hover:text-teal-300 hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>Fazer login (acessar conta)</span>
                </button>
              </div>
            </div>

            {/* Trust points */}
            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-4 sm:gap-6 text-xs text-slate-600 dark:text-slate-400">
              <span className="flex items-center gap-1.5 font-medium">
                <Stethoscope className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
                Reabilitação & Terapias Clínicas
              </span>
              <span className="flex items-center gap-1.5 font-medium">
                <Dumbbell className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                Movimento, Nutrição & Yoga
              </span>
              <span className="flex items-center gap-1.5 font-medium">
                <Clock className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                Na Clínica & Home Care
              </span>
            </div>
          </div>

          {/* Right Image Column */}
          <div className="lg:col-span-5 relative min-h-[320px] lg:min-h-full rounded-2xl overflow-hidden border border-slate-100 dark:border-slate-800 shadow-xs">
            <img
              src={heroClinicImg}
              alt="Estúdio clínico integrado para fisioterapia, avaliação física e atendimento presencial"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />

            {/* Brand Logo Floating Badge */}
            <div className="absolute top-4 right-4 bg-slate-950/85 backdrop-blur-md border border-teal-500/40 rounded-2xl px-3 py-2 shadow-xl">
              <BrandLogo
                variant="chip"
                size="sm"
                subtitle="Saúde Física & Movimento"
                textDark={false}
                animated={false}
              />
            </div>

            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/25 to-transparent flex items-end p-6">
              <div className="text-white space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-teal-300">
                  <Shield className="w-4 h-4" />
                  <span>Ambiente Clínico Seguro, Ético e Confidencial</span>
                </div>
                <p className="text-base font-bold leading-snug">
                  Da recuperação da dor ao máximo rendimento do corpo
                </p>
                <p className="text-xs text-slate-300 leading-normal">
                  Prontuário criptografado, escalas de dor (EVA), diário de recuperação e agenda integrada.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Welcome Gateways: Duas Frentes Integradas de Cuidado */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <span className="text-xs font-bold text-teal-800 dark:text-teal-400 uppercase tracking-wider block mb-1">
            13 Segmentos Especializados
          </span>
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
            Escolha o cuidado ideal para o seu momento físico
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-2">
            Integramos profissionais de reabilitação clínica com especialistas em movimento, avaliação e nutrição.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8">
          {/* Card 1: Reabilitação & Terapias Clínicas */}
          <div className="bg-white dark:bg-slate-900 p-7 sm:p-8 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col justify-between hover:border-teal-300 dark:hover:border-teal-700 hover:shadow-md transition-all">
            <div className="space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-400 flex items-center justify-center">
                <Stethoscope className="w-6 h-6" />
              </div>
              <div>
                <span className="text-xs font-semibold text-teal-700 dark:text-teal-400 uppercase tracking-wider">
                  Reabilitação & Terapias Clínicas
                </span>
                <h3 className="text-xl font-bold text-slate-900 dark:text-white mt-0.5">
                  Fisioterapia, Terapias Manuais & Reabilitação Funcional
                </h3>
              </div>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Para tratar dor lombar ou cervical, lesões ortopédicas e esportivas, pós-operatórios, disfunções articulares, autonomia ocupacional, comunicação e saúde dos pés.
              </p>

              <div className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                <div className="flex items-start gap-2.5 text-slate-700 dark:text-slate-300">
                  <CheckCircle2 className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0 mt-0.5" />
                  <div>
                    <strong className="text-slate-900 dark:text-white">Fisioterapeutas (CREFITO), Quiropraxistas & Osteopatas:</strong> Ortopedia, esportiva, coluna, RPG, Pilates clínico e ajustes articulares.
                  </div>
                </div>
                <div className="flex items-start gap-2.5 text-slate-700 dark:text-slate-300">
                  <CheckCircle2 className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0 mt-0.5" />
                  <div>
                    <strong className="text-slate-900 dark:text-white">Terapeutas Ocupacionais (CREFITO-TO) & Fonoaudiólogos (CRFa):</strong> AVDs, ergonomia, reabilitação motora, voz, deglutição e DTM.
                  </div>
                </div>
                <div className="flex items-start gap-2.5 text-slate-700 dark:text-slate-300">
                  <CheckCircle2 className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0 mt-0.5" />
                  <div>
                    <strong className="text-slate-900 dark:text-white">Acupunturistas, Massoterapeutas & Podólogos:</strong> Analgesia, liberação miofascial, recovery muscular e biomecânica da pisada.
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-6 mt-6 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <button
                onClick={onFindPsychologist}
                className="flex items-center justify-center gap-2 py-3 px-5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 rounded-xl transition-colors shadow-xs cursor-pointer"
              >
                <span>Ver Especialistas em Reabilitação</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Card 2: Movimento, Nutrição & Performance */}
          <div className="bg-white dark:bg-slate-900 p-7 sm:p-8 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col justify-between hover:border-emerald-300 dark:hover:border-emerald-700 hover:shadow-md transition-all">
            <div className="space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center">
                <Dumbbell className="w-6 h-6" />
              </div>
              <div>
                <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider">
                  Movimento, Nutrição & Performance
                </span>
                <h3 className="text-xl font-bold text-slate-900 dark:text-white mt-0.5">
                  Treinamento Personalizado, Fisiologia, Nutrição & Yoga
                </h3>
              </div>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Ideal para transição segura após a alta fisioterapêutica, prevenção de lesões, ganho de força, ajuste nutricional, avaliação corporal e flexibilidade consciente.
              </p>

              <div className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                <div className="flex items-start gap-2.5 text-slate-700 dark:text-slate-300">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <div>
                    <strong className="text-slate-900 dark:text-white">Personal Trainers (CREF) & Fisiologistas:</strong> Treinamento de força, hipertrofia, controle de carga e saúde metabólica.
                  </div>
                </div>
                <div className="flex items-start gap-2.5 text-slate-700 dark:text-slate-300">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <div>
                    <strong className="text-slate-900 dark:text-white">Nutricionistas (CRN):</strong> Nutrição clínica, esportiva, modulação inflamatória e suporte à recuperação tecidual.
                  </div>
                </div>
                <div className="flex items-start gap-2.5 text-slate-700 dark:text-slate-300">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <div>
                    <strong className="text-slate-900 dark:text-white">Avaliadores Físicos & Instrutores de Yoga:</strong> Cineantropometria, análise postural, mobilidade articular e respiração restaurativa.
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-6 mt-6 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <button
                onClick={onFindPsychologist}
                className="flex items-center justify-center gap-2 py-3 px-5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 rounded-xl transition-colors shadow-xs cursor-pointer"
              >
                <span>Ver Movimento, Nutrição & Yoga</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Para Todos os Profissionais Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="bg-slate-900 text-white rounded-3xl p-6 sm:p-10 md:p-12 shadow-lg grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
          <div className="space-y-4">
            <span className="text-xs font-bold text-teal-400 uppercase tracking-wider block">
              Para Profissionais de Saúde & Movimento
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight leading-tight">
              Digitalize seu consultório, estúdio ou clínica multidisciplinar.
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              A Digital Fisio reúne agenda semanal e vagas sociais, atendimento presencial com mapa e QR Code de check-in, sala de teleconsultoria por vídeo, questionários com escala EVA e prontuário criptografado.
            </p>

            <div className="pt-2 flex flex-wrap items-center gap-3">
              <button
                onClick={onRegisterPsychologist}
                className="px-5 py-2.5 text-xs font-bold text-slate-950 bg-white hover:bg-slate-100 rounded-xl transition-colors shadow-xs cursor-pointer"
              >
                Cadastrar como Profissional
              </button>
              <button
                onClick={onOpenLogin}
                className="px-4 py-2.5 text-xs font-semibold text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-xl transition-colors cursor-pointer"
              >
                Já Tenho Cadastro
              </button>
            </div>
          </div>

          <div className="space-y-3 bg-slate-800/80 p-6 rounded-2xl border border-slate-700 text-xs text-slate-300">
            <div className="flex items-start gap-3">
              <Stethoscope className="w-5 h-5 text-teal-400 shrink-0 mt-0.5" />
              <div>
                <h4 className="text-sm font-semibold text-white">
                  Fisioterapeutas, Quiropraxistas & Osteopatas
                </h4>
                <p className="text-slate-400 mt-0.5">
                  Prontuário Eletrônico do Paciente (PEP) sigiloso conforme COFFITO nº 414/2012 e LGPD.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3 pt-3 border-t border-slate-700">
              <Sparkles className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <h4 className="text-sm font-semibold text-white">
                  T.O., Fonoaudiólogos, Acupunturistas, Massoterapeutas & Podólogos
                </h4>
                <p className="text-slate-400 mt-0.5">
                  Controle de evolução funcional, formulários personalizados e unidade clínica presencial.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3 pt-3 border-t border-slate-700">
              <Dumbbell className="w-5 h-5 text-teal-400 shrink-0 mt-0.5" />
              <div>
                <h4 className="text-sm font-semibold text-white">
                  Personal Trainers, Fisiologistas, Nutricionistas, Avaliadores & Yoga
                </h4>
                <p className="text-slate-400 mt-0.5">
                  Matching inteligente com alunos e pacientes, metas de recuperação e acompanhamento contínuo.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Seção Fale Conosco (Contact Us) */}
      <ContactUs
        id="fale-conosco"
        onNavigateHome={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
      />
    </div>
  );
};
