import React, { useState, useRef, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { isProfessionalRole, User, UserRole, PROFESSIONAL_TYPES_CONFIG, resolveProfessionalType } from '../types';
import { clinicalFormStorage } from '../services/clinicalFormStorage';
import { BrandLogo } from './BrandLogo';
import { ThemeToggle } from './ThemeToggle';
import { GlobalSearchBar } from './GlobalSearchBar';
import { KnowledgeArticle } from '../data/knowledgeArticles';
import { 
  User as UserIcon, 
  LogOut, 
  Calendar, 
  Clock, 
  FileText, 
  LayoutDashboard,
  Search, 
  Shield, 
  ChevronDown, 
  LogIn, 
  UserPlus, 
  Heart, 
  Menu, 
  X,
  Sparkles,
  Smile,
  Building2,
  ExternalLink
} from 'lucide-react';

interface NavbarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  onOpenLogin: () => void;
  onOpenRegister: (role: UserRole) => void;
  onSelectArticle: (article: KnowledgeArticle) => void;
  onSelectProfessional: (professional: User) => void;
  onViewPublicProfile?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({ 
  activeTab, 
  setActiveTab, 
  onOpenLogin, 
  onOpenRegister,
  onSelectArticle,
  onSelectProfessional,
  onViewPublicProfile,
}) => {
  const { user, role, isAdmin, logout, firebaseUser } = useAuth();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [registerMenuOpen, setRegisterMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileSearchNonce, setMobileSearchNonce] = useState(0);

  const registerDropdownRef = useRef<HTMLDivElement>(null);
  const userDropdownRef = useRef<HTMLDivElement>(null);

  const isProf = isProfessionalRole(role);

  const [unreadFormsCount, setUnreadFormsCount] = useState<number>(() =>
    user ? clinicalFormStorage.getUnreadSubmissionsCount(user.id) : 0
  );

  useEffect(() => {
    if (!user) return;
    const unsub = clinicalFormStorage.subscribe(() => {
      setUnreadFormsCount(clinicalFormStorage.getUnreadSubmissionsCount(user.id));
    });
    return () => unsub();
  }, [user]);

  // Close dropdowns on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (registerDropdownRef.current && !registerDropdownRef.current.contains(e.target as Node)) {
        setRegisterMenuOpen(false);
      }
      if (userDropdownRef.current && !userDropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Lock body scroll & close mobile drawer on Escape
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [mobileMenuOpen]);

  const getProfessionalDisplayRole = () => {
    if (!user) return '';
    const pType = resolveProfessionalType(user.professionalType || user.role);
    const cfg = PROFESSIONAL_TYPES_CONFIG[pType];
    const reg = user.registrationNumber || user.crp;
    return reg ? `${cfg.label} · ${reg.split(' ')[0]}` : cfg.label;
  };

  return (
    <header className="sticky top-0 z-40 w-full max-w-full bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 transition-colors duration-200">
      <div className="max-w-7xl mx-auto w-full flex items-center justify-between gap-2 md:gap-4 px-3 sm:px-6 py-2 md:py-3.5">
        {/* Zone 1: Brand Wordmark */}
        <div 
          onClick={() => {
            setActiveTab(isProf ? 'agenda' : role === 'patient' ? 'catalog' : 'home');
            setMobileMenuOpen(false);
          }}
          className="flex items-center cursor-pointer whitespace-nowrap shrink-0 group min-w-0"
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              setActiveTab(isProf ? 'agenda' : role === 'patient' ? 'catalog' : 'home');
            }
          }}
        >
          <BrandLogo size="md" animated={true} />
        </div>

        {/* Zone 2: Navigation Links (Desktop) */}
        <nav className="hidden xl:flex items-center gap-2 2xl:gap-4 text-xs 2xl:text-[13px] font-medium text-slate-600 dark:text-slate-300 min-w-0 overflow-hidden">
          {user ? (
            isProf ? (
              <>
                <button
                  onClick={() => setActiveTab('dashboard')}
                  className={`flex items-center gap-1.5 hover:text-teal-700 dark:hover:text-teal-400 transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 ${
                    activeTab === 'dashboard' ? 'border-teal-700 dark:border-teal-400 text-teal-800 dark:text-teal-300 font-semibold' : 'border-transparent'
                  }`}
                >
                  <LayoutDashboard className="w-4 h-4 shrink-0" />
                  <span>Dashboard</span>
                </button>
                <button
                  onClick={() => setActiveTab('agenda')}
                  className={`flex items-center gap-1.5 hover:text-teal-700 dark:hover:text-teal-400 transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 ${
                    activeTab === 'agenda' ? 'border-teal-700 dark:border-teal-400 text-teal-800 dark:text-teal-300 font-semibold' : 'border-transparent'
                  }`}
                >
                  <Calendar className="w-4 h-4 shrink-0" />
                  <span>Minha Agenda</span>
                </button>
                <button
                  onClick={() => setActiveTab('matching')}
                  className={`flex items-center gap-1.5 hover:text-teal-700 dark:hover:text-teal-400 transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 ${
                    activeTab === 'matching' ? 'border-teal-700 dark:border-teal-400 text-teal-800 dark:text-teal-300 font-semibold' : 'border-transparent'
                  }`}
                >
                  <Sparkles className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
                  <span>Pacientes Sugeridos</span>
                </button>
                <button
                  onClick={() => setActiveTab('availability')}
                  className={`flex items-center gap-1.5 hover:text-teal-700 dark:hover:text-teal-400 transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 ${
                    activeTab === 'availability' ? 'border-teal-700 dark:border-teal-400 text-teal-800 dark:text-teal-300 font-semibold' : 'border-transparent'
                  }`}
                >
                  <Clock className="w-4 h-4 shrink-0" />
                  <span>Disponibilidade</span>
                </button>
                <button
                  onClick={() => setActiveTab('records')}
                  className={`flex items-center gap-1.5 hover:text-teal-700 dark:hover:text-teal-400 transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 ${
                    activeTab === 'records' ? 'border-teal-700 dark:border-teal-400 text-teal-800 dark:text-teal-300 font-semibold' : 'border-transparent'
                  }`}
                >
                  <FileText className="w-4 h-4 shrink-0" />
                  <span>Prontuários (PEP)</span>
                </button>
                <button
                  onClick={() => setActiveTab('forms')}
                  className={`flex items-center gap-1.5 hover:text-teal-700 dark:hover:text-teal-400 transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 ${
                    activeTab === 'forms' ? 'border-teal-700 dark:border-teal-400 text-teal-800 dark:text-teal-300 font-semibold' : 'border-transparent'
                  }`}
                >
                  <FileText className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
                  <span>Formulários</span>
                  {unreadFormsCount > 0 && (
                    <span className="px-1.5 py-0.2 bg-amber-400 text-slate-900 rounded-full text-[10px] font-black shrink-0">
                      {unreadFormsCount}
                    </span>
                  )}
                </button>
                <button
                  onClick={() => setActiveTab('profile')}
                  className={`flex items-center gap-1.5 hover:text-teal-700 dark:hover:text-teal-400 transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 ${
                    activeTab === 'profile' ? 'border-teal-700 dark:border-teal-400 text-teal-800 dark:text-teal-300 font-semibold' : 'border-transparent'
                  }`}
                >
                  <UserIcon className="w-4 h-4 shrink-0" />
                  <span>Meu Perfil</span>
                </button>
              </>
            ) : (
              <>
                <button
                  onClick={() => setActiveTab('catalog')}
                  className={`flex items-center gap-1.5 hover:text-teal-700 dark:hover:text-teal-400 transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 ${
                    activeTab === 'catalog' ? 'border-teal-700 dark:border-teal-400 text-teal-800 dark:text-teal-300 font-semibold' : 'border-transparent'
                  }`}
                >
                  <Search className="w-4 h-4 shrink-0" />
                  <span>Especialistas</span>
                </button>
                <button
                  onClick={() => setActiveTab('appointments')}
                  className={`flex items-center gap-1.5 hover:text-teal-700 dark:hover:text-teal-400 transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 ${
                    activeTab === 'appointments' ? 'border-teal-700 dark:border-teal-400 text-teal-800 dark:text-teal-300 font-semibold' : 'border-transparent'
                  }`}
                >
                  <Calendar className="w-4 h-4 shrink-0" />
                  <span>Consultas</span>
                </button>
                <button
                  onClick={() => setActiveTab('patient_forms')}
                  className={`flex items-center gap-1.5 hover:text-teal-700 dark:hover:text-teal-400 transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 ${
                    activeTab === 'patient_forms' ? 'border-teal-700 dark:border-teal-400 text-teal-800 dark:text-teal-300 font-semibold' : 'border-transparent'
                  }`}
                >
                  <FileText className="w-4 h-4 shrink-0" />
                  <span>Questionários</span>
                </button>
                <button
                  onClick={() => setActiveTab('patient_records')}
                  className={`flex items-center gap-1.5 hover:text-teal-700 dark:hover:text-teal-400 transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 ${
                    activeTab === 'patient_records' ? 'border-teal-700 dark:border-teal-400 text-teal-800 dark:text-teal-300 font-semibold' : 'border-transparent'
                  }`}
                >
                  <Shield className="w-4 h-4 shrink-0" />
                  <span>Orientações</span>
                </button>
                <button
                  onClick={() => setActiveTab('mood_tracker')}
                  className={`flex items-center gap-1.5 hover:text-teal-700 dark:hover:text-teal-400 transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 ${
                    activeTab === 'mood_tracker' ? 'border-teal-700 dark:border-teal-400 text-teal-800 dark:text-teal-300 font-semibold' : 'border-transparent'
                  }`}
                >
                  <Smile className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
                  <span>Diário de Recuperação</span>
                </button>
                <button
                  onClick={() => setActiveTab('profile')}
                  className={`flex items-center gap-1.5 hover:text-teal-700 dark:hover:text-teal-400 transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 ${
                    activeTab === 'profile' ? 'border-teal-700 dark:border-teal-400 text-teal-800 dark:text-teal-300 font-semibold' : 'border-transparent'
                  }`}
                >
                  <UserIcon className="w-4 h-4 shrink-0" />
                  <span>Meu Perfil</span>
                </button>
              </>
            )

          ) : (
            <>
              <button
                onClick={() => setActiveTab('home')}
                className={`hover:text-teal-700 dark:hover:text-teal-400 transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 ${
                  activeTab === 'home' ? 'border-teal-700 dark:border-teal-400 text-teal-800 dark:text-teal-300 font-semibold' : 'border-transparent'
                }`}
              >
                Início
              </button>
              <button
                onClick={() => setActiveTab('catalog')}
                className={`hover:text-teal-700 dark:hover:text-teal-400 transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 ${
                  activeTab === 'catalog' ? 'border-teal-700 dark:border-teal-400 text-teal-800 dark:text-teal-300 font-semibold' : 'border-transparent'
                }`}
              >
                Especialistas Disponíveis
              </button>
              <button
                onClick={() => setActiveTab('ethics')}
                className={`hover:text-teal-700 dark:hover:text-teal-400 transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 ${
                  activeTab === 'ethics' ? 'border-teal-700 dark:border-teal-400 text-teal-800 dark:text-teal-300 font-semibold' : 'border-transparent'
                }`}
              >
                Ética & Princípios
              </button>
              <button
                onClick={() => setActiveTab('contact')}
                className={`hover:text-teal-700 dark:hover:text-teal-400 transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 ${
                  activeTab === 'contact' ? 'border-teal-700 dark:border-teal-400 text-teal-800 dark:text-teal-300 font-semibold' : 'border-transparent'
                }`}
              >
                Fale Conosco
              </button>
            </>
          )}
        </nav>

        {/* Global Search Bar */}
        <GlobalSearchBar
          externalMobileOpenNonce={mobileSearchNonce}
          onNavigateTab={tab => {
            setActiveTab(tab);
            setMobileMenuOpen(false);
          }}
          onSelectArticle={article => {
            onSelectArticle(article);
            setMobileMenuOpen(false);
          }}
          onSelectProfessional={professional => {
            onSelectProfessional(professional);
            setMobileMenuOpen(false);
          }}
          onOpenLogin={() => {
            onOpenLogin();
            setMobileMenuOpen(false);
          }}
          onOpenRegister={r => {
            onOpenRegister(r);
            setMobileMenuOpen(false);
          }}
        />

        {/* Zone 3: Primary Action / User Profile */}
        <div className="flex items-center gap-2 md:gap-3 shrink-0">
          {/* Theme Toggle Button */}
          <ThemeToggle />

          {user ? (
            <div className="hidden md:block relative" ref={userDropdownRef}>
              <button
                onClick={() => setDropdownOpen(!dropdownOpen)}
                className="flex items-center gap-2.5 py-1.5 px-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors text-left"
              >
                {user.avatar ? (
                  <img
                    src={user.avatar}
                    alt={user.name}
                    referrerPolicy="no-referrer"
                    className="w-8 h-8 rounded-full object-cover border border-slate-200 dark:border-slate-700"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-teal-100 dark:bg-teal-950/80 text-teal-800 dark:text-teal-300 font-semibold flex items-center justify-center text-xs">
                    {user.name.charAt(0)}
                  </div>
                )}
                <div className="hidden sm:block text-left">
                  <div className="text-xs font-semibold text-slate-800 dark:text-slate-100 leading-tight">
                    {user.name.split(' ')[0]} {user.name.split(' ')[1] || ''}
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400 font-medium">
                    {isProf ? getProfessionalDisplayRole() : 'Paciente'}
                  </div>
                </div>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500" />
              </button>

              {dropdownOpen && (
                <div className="absolute right-0 mt-2 w-72 bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 py-2 z-50 animate-in fade-in slide-in-from-top-1 duration-150">
                  <div className="px-4 py-2 border-b border-slate-100 dark:border-slate-800">
                    <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">{user.name}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{user.email}</p>
                    <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                      <span className="text-[10px] uppercase font-bold tracking-wider text-teal-800 dark:text-teal-400">
                        {isProf ? getProfessionalDisplayRole() : 'Paciente'}
                      </span>
                      {firebaseUser && (
                        <span className="px-1.5 py-0.2 text-[9px] font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 rounded">
                          🔥 Firebase Auth
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Link direto para Meu Perfil */}
                  <div className="p-2 border-b border-slate-100 dark:border-slate-800">
                    <button
                      onClick={() => {
                        setActiveTab('profile');
                        setDropdownOpen(false);
                      }}
                      className={`w-full flex items-center justify-between px-3 py-2.5 text-xs font-bold rounded-xl transition-all ${
                        activeTab === 'profile'
                          ? 'bg-teal-700 text-white shadow-xs'
                          : 'text-slate-800 dark:text-slate-100 bg-teal-50/80 hover:bg-teal-100 dark:bg-teal-950/60 dark:hover:bg-teal-900/60 border border-teal-200/80 dark:border-teal-800/80'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                          activeTab === 'profile' ? 'bg-white/20 text-white' : 'bg-teal-600 text-white shadow-2xs'
                        }`}>
                          <UserIcon className="w-4 h-4" />
                        </div>
                        <div className="text-left">
                          <span className="block leading-tight">Meu Perfil</span>
                          <span className={`text-[10px] font-normal block ${
                            activeTab === 'profile' ? 'text-teal-100' : 'text-slate-500 dark:text-slate-400'
                          }`}>
                            Ver e editar dados
                          </span>
                        </div>
                      </div>
                      <span className={`text-[11px] font-semibold ${
                        activeTab === 'profile' ? 'text-white' : 'text-teal-700 dark:text-teal-400'
                      }`}>
                        Acessar →
                      </span>
                    </button>

                    {isProf && onViewPublicProfile && (
                      <button
                        onClick={() => {
                          onViewPublicProfile();
                          setDropdownOpen(false);
                        }}
                        className="w-full flex items-center justify-between px-3 py-2 text-xs font-semibold rounded-xl transition-all mt-1 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <div className="flex items-center gap-2.5">
                          <div className="w-6 h-6 rounded-lg flex items-center justify-center shrink-0 bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-300">
                            <ExternalLink className="w-3.5 h-3.5" />
                          </div>
                          <span>Minha Página Pública</span>
                        </div>
                        <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                          Abrir →
                        </span>
                      </button>
                    )}

                    {isProf && (
                      <button
                        onClick={() => {
                          setActiveTab('clinic-unit');
                          setDropdownOpen(false);
                        }}
                        className={`w-full flex items-center justify-between px-3 py-2 text-xs font-semibold rounded-xl transition-all mt-1 ${
                          activeTab === 'clinic-unit'
                            ? 'bg-teal-700 text-white shadow-xs'
                            : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <div className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${
                            activeTab === 'clinic-unit' ? 'bg-white/20 text-white' : 'bg-teal-100 dark:bg-teal-900/60 text-teal-800 dark:text-teal-300'
                          }`}>
                            <Building2 className="w-3.5 h-3.5" />
                          </div>
                          <span>Unidade Clínica</span>
                        </div>
                        {user.clinicUnitId && (
                          <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                            Vinculada
                          </span>
                        )}
                      </button>
                    )}

                    {isAdmin && (
                      <button
                        onClick={() => {
                          setActiveTab('admin');
                          setDropdownOpen(false);
                        }}
                        className={`w-full flex items-center justify-between px-3 py-2 text-xs font-semibold rounded-xl transition-all mt-1 ${
                          activeTab === 'admin'
                            ? 'bg-teal-700 text-white shadow-xs'
                            : 'text-slate-800 dark:text-slate-200 bg-slate-100/80 dark:bg-slate-800/70 hover:bg-teal-50 dark:hover:bg-teal-950/50'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <div className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${
                            activeTab === 'admin' ? 'bg-white/20 text-white' : 'bg-teal-100 dark:bg-teal-900/60 text-teal-800 dark:text-teal-300'
                          }`}>
                            <Shield className="w-3.5 h-3.5" />
                          </div>
                          <span>Console Administrativa (/admin)</span>
                        </div>
                      </button>
                    )}
                  </div>

                  <button
                    onClick={async () => {
                      await logout();
                      setActiveTab('home');
                      setDropdownOpen(false);
                    }}
                    className="w-full flex items-center gap-2 px-4 py-2 text-xs text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Encerrar Sessão
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="hidden md:flex items-center gap-2">
              {/* Botão: Fazer login (acessar) */}
              <button
                onClick={onOpenLogin}
                className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 rounded-xl shadow-2xs transition-colors whitespace-nowrap"
                title="Acessar com sua conta existente"
              >
                <LogIn className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
                <span>Fazer Login</span>
              </button>

              {/* Botão: Se cadastrar */}
              <div className="relative" ref={registerDropdownRef}>
                <button
                  onClick={() => setRegisterMenuOpen(!registerMenuOpen)}
                  className="flex items-center gap-1.5 px-3 sm:px-3.5 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 rounded-xl shadow-xs transition-colors whitespace-nowrap"
                  aria-expanded={registerMenuOpen}
                  aria-haspopup="true"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Se Cadastrar</span>
                  <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-150 ${registerMenuOpen ? 'rotate-180' : ''}`} />
                </button>

                {registerMenuOpen && (
                  <div className="absolute right-0 mt-2 w-72 sm:w-80 bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 py-2 z-50 animate-in fade-in slide-in-from-top-1 duration-150">
                    <div className="px-4 py-1.5 border-b border-slate-100 dark:border-slate-800">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                        Como você deseja se cadastrar?
                      </p>
                    </div>

                    <button
                      onClick={() => {
                        setRegisterMenuOpen(false);
                        onOpenRegister('patient');
                      }}
                      className="w-full text-left px-4 py-3 hover:bg-teal-50 dark:hover:bg-slate-800 transition-colors flex items-start gap-3 group"
                    >
                      <div className="w-9 h-9 rounded-xl bg-teal-100 dark:bg-teal-950/80 text-teal-800 dark:text-teal-300 flex items-center justify-center shrink-0 mt-0.5 group-hover:bg-teal-700 group-hover:text-white transition-colors">
                        <Heart className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-teal-800 dark:group-hover:text-teal-400">
                            Como Paciente
                          </span>
                          <span className="text-[9px] font-semibold text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 px-1.5 py-0.2 rounded-full">
                            Acolhimento
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                          Buscar fisioterapia, reabilitação clínica, nutrição ou treinamento físico.
                        </p>
                      </div>
                    </button>

                    <button
                      onClick={() => {
                        setRegisterMenuOpen(false);
                        onOpenRegister('physiotherapist');
                      }}
                      className="w-full text-left px-4 py-3 hover:bg-emerald-50 dark:hover:bg-slate-800 transition-colors flex items-start gap-3 group border-t border-slate-100 dark:border-slate-800"
                    >
                      <div className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 flex items-center justify-center shrink-0 mt-0.5 group-hover:bg-emerald-700 group-hover:text-white transition-colors">
                        <Shield className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-emerald-800 dark:group-hover:text-emerald-400">
                            Como Profissional
                          </span>
                          <span className="text-[9px] font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 px-1.5 py-0.2 rounded-full">
                            13 Especialidades
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                          Fisioterapeutas, Quiropraxistas, Osteopatas, T.O., Acupunturistas, Massoterapeutas, Podólogos, Fonoaudiólogos, Personal, Fisiologistas, Nutrição, Avaliadores e Yoga.
                        </p>
                      </div>
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Mobile Menu Toggle Button */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="xl:hidden w-11 h-11 md:w-10 md:h-10 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white bg-slate-100/90 dark:bg-slate-800 hover:bg-slate-200/80 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-xl transition-colors shrink-0 cursor-pointer"
            aria-label={mobileMenuOpen ? 'Fechar menu de navegação' : 'Abrir menu de navegação'}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Side Drawer Overlay */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 xl:hidden flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="Menu de navegação"
        >
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs animate-in fade-in duration-150"
            onClick={() => setMobileMenuOpen(false)}
          />

          {/* Slide-over Lateral Drawer */}
          <aside className="relative z-10 w-[min(86vw,360px)] h-dvh bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col animate-in slide-in-from-right duration-200">
            {/* Drawer Header */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 dark:border-slate-800 shrink-0">
              <BrandLogo size="sm" subtitle={false} animated={false} />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Fechar menu lateral"
                className="w-11 h-11 flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Drawer Scrollable Content */}
            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-5">
              {/* Busca Rápida Verticalizada */}
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setMobileSearchNonce(n => n + 1);
                }}
                className="w-full min-h-[44px] flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-left text-xs font-medium text-slate-500 dark:text-slate-400 hover:border-teal-400 dark:hover:border-teal-500 transition-colors cursor-pointer"
              >
                <Search className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
                <span className="truncate">Buscar profissionais, artigos ou painel...</span>
              </button>

              {/* Logged-in User Card inside Drawer */}
              {user && (
                <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/80 flex items-center gap-3">
                  {user.avatar ? (
                    <img
                      src={user.avatar}
                      alt={user.name}
                      referrerPolicy="no-referrer"
                      className="w-10 h-10 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-teal-100 dark:bg-teal-950/80 text-teal-800 dark:text-teal-300 font-bold flex items-center justify-center text-sm shrink-0">
                      {user.name.charAt(0)}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-slate-900 dark:text-white truncate">{user.name}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{user.email}</p>
                    <span className="inline-block mt-0.5 text-[10px] font-bold uppercase tracking-wider text-teal-700 dark:text-teal-400">
                      {isProf ? getProfessionalDisplayRole() : 'Paciente'}
                    </span>
                  </div>
                </div>
              )}

              {/* Navigation Links (Vertical) */}
              <div className="space-y-1">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 px-3 pb-1">
                  Navegação
                </p>
            {user ? (
              isProf ? (
                <>
                  <button
                    onClick={() => {
                      setActiveTab('dashboard');
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2.5 min-h-[44px] text-sm rounded-xl font-medium transition-colors flex items-center gap-2 ${
                      activeTab === 'dashboard' ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 font-semibold' : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <LayoutDashboard className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
                    <span>Dashboard</span>
                  </button>
                  <button
                    onClick={() => {
                      setActiveTab('agenda');
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2.5 min-h-[44px] text-sm rounded-xl font-medium transition-colors flex items-center gap-2 ${
                      activeTab === 'agenda' ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 font-semibold' : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Calendar className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
                    <span>Minha Agenda</span>
                  </button>
                  <button
                    onClick={() => {
                      setActiveTab('matching');
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2.5 min-h-[44px] text-sm rounded-xl font-medium transition-colors flex items-center gap-2 ${
                      activeTab === 'matching' ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 font-semibold' : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Sparkles className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
                    <span>Pacientes Sugeridos</span>
                  </button>
                  <button
                    onClick={() => {
                      setActiveTab('availability');
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2.5 min-h-[44px] text-sm rounded-xl font-medium transition-colors flex items-center gap-2 ${
                      activeTab === 'availability' ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 font-semibold' : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Clock className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
                    <span>Disponibilidade</span>
                  </button>
                  <button
                    onClick={() => {
                      setActiveTab('records');
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2.5 min-h-[44px] text-sm rounded-xl font-medium transition-colors flex items-center gap-2 ${
                      activeTab === 'records' ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 font-semibold' : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <FileText className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
                    <span>Prontuários & Registros</span>
                  </button>
                  <button
                    onClick={() => {
                      setActiveTab('forms');
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2.5 min-h-[44px] text-sm rounded-xl font-medium transition-colors flex items-center justify-between gap-2 ${
                      activeTab === 'forms' ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 font-semibold' : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <FileText className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
                      <span>Formulários Clínicos</span>
                    </span>
                    {unreadFormsCount > 0 && (
                      <span className="px-1.5 py-0.2 bg-amber-400 text-slate-900 rounded-full text-[10px] font-black">
                        {unreadFormsCount}
                      </span>
                    )}
                  </button>
                  <button
                    onClick={() => {
                      setActiveTab('profile');
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2.5 min-h-[44px] text-sm rounded-xl font-medium transition-colors flex items-center gap-2 ${
                      activeTab === 'profile' ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 font-semibold' : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <UserIcon className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                    <span>Meu Perfil</span>
                  </button>
                  {onViewPublicProfile && (
                    <button
                      onClick={() => {
                        onViewPublicProfile();
                        setMobileMenuOpen(false);
                      }}
                      className="w-full text-left px-3 py-2.5 min-h-[44px] text-sm rounded-xl font-medium transition-colors flex items-center gap-2 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                    >
                      <ExternalLink className="w-4 h-4 shrink-0" />
                      <span>Minha Página Pública</span>
                    </button>
                  )}
                  <button
                    onClick={() => {
                      setActiveTab('clinic-unit');
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2.5 min-h-[44px] text-sm rounded-xl font-medium transition-colors flex items-center gap-2 ${
                      activeTab === 'clinic-unit' ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 font-semibold' : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Building2 className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                    <span>Unidade Clínica</span>
                  </button>
                </>
              ) : (
                <>
                  <button
                    onClick={() => {
                      setActiveTab('catalog');
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2.5 min-h-[44px] text-sm rounded-xl font-medium transition-colors ${
                      activeTab === 'catalog' ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 font-semibold' : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    Encontrar Especialistas
                  </button>
                  <button
                    onClick={() => {
                      setActiveTab('appointments');
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2.5 min-h-[44px] text-sm rounded-xl font-medium transition-colors ${
                      activeTab === 'appointments' ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 font-semibold' : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    Minhas Consultas
                  </button>
                  <button
                    onClick={() => {
                      setActiveTab('mood_tracker');
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2.5 min-h-[44px] text-sm rounded-xl font-medium transition-colors flex items-center gap-2 ${
                      activeTab === 'mood_tracker' ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 font-semibold' : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Smile className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                    <span>Diário de Recuperação</span>
                  </button>
                  <button
                    onClick={() => {
                      setActiveTab('patient_forms');
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2.5 min-h-[44px] text-sm rounded-xl font-medium transition-colors ${
                      activeTab === 'patient_forms' ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 font-semibold' : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    Meus Questionários
                  </button>
                  <button
                    onClick={() => {
                      setActiveTab('patient_records');
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2.5 min-h-[44px] text-sm rounded-xl font-medium transition-colors ${
                      activeTab === 'patient_records' ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 font-semibold' : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    Orientações de Cuidado
                  </button>
                  <button
                    onClick={() => {
                      setActiveTab('profile');
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2.5 min-h-[44px] text-sm rounded-xl font-medium transition-colors flex items-center gap-2 ${
                      activeTab === 'profile' ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 font-semibold' : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <UserIcon className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                    <span>Meu Perfil</span>
                  </button>
                </>
              )
            ) : (
              <>
                <button
                  onClick={() => {
                    setActiveTab('home');
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full text-left px-3 py-2.5 min-h-[44px] text-sm rounded-xl font-medium transition-colors ${
                    activeTab === 'home' ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 font-semibold' : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  Início
                </button>
                <button
                  onClick={() => {
                    setActiveTab('catalog');
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full text-left px-3 py-2.5 min-h-[44px] text-sm rounded-xl font-medium transition-colors ${
                    activeTab === 'catalog' ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 font-semibold' : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  Especialistas Disponíveis
                </button>
                <button
                  onClick={() => {
                    setActiveTab('ethics');
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full text-left px-3 py-2.5 min-h-[44px] text-sm rounded-xl font-medium transition-colors ${
                    activeTab === 'ethics' ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 font-semibold' : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  Ética, Sigilo & Princípios
                </button>
                <button
                  onClick={() => {
                    setActiveTab('contact');
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full text-left px-3 py-2.5 min-h-[44px] text-sm rounded-xl font-medium transition-colors ${
                    activeTab === 'contact' ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 font-semibold' : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  Fale Conosco
                </button>
              </>
            )}
            {user && isAdmin && (
              <button
                onClick={() => {
                  setActiveTab('admin');
                  setMobileMenuOpen(false);
                }}
                className={`w-full text-left px-3 py-2.5 min-h-[44px] text-sm rounded-xl font-semibold transition-colors flex items-center gap-2 mt-1 ${
                  activeTab === 'admin'
                    ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                    : 'text-amber-700 dark:text-amber-400 hover:bg-amber-50/70 dark:hover:bg-amber-950/40'
                }`}
              >
                <Shield className="w-4 h-4 shrink-0" />
                <span>Console Administrativa (/admin)</span>
              </button>
            )}
          </div>

          {/* Theme Switcher Row inside Drawer */}
          <div className="flex items-center justify-between px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200/80 dark:border-slate-700/80">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Aparência
            </span>
            <ThemeToggle showLabel={true} />
          </div>

          {!user ? (
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 px-1">
                Acesso & Cadastro
              </p>
              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenLogin();
                }}
                className="w-full min-h-[44px] flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-xl transition-colors"
              >
                <LogIn className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                <span>Entrar / Fazer Login</span>
              </button>
              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenRegister('patient');
                }}
                className="w-full min-h-[44px] flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-xl transition-colors shadow-xs"
              >
                <Heart className="w-4 h-4" />
                <span>Cadastrar como Paciente</span>
              </button>
              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenRegister('physiotherapist');
                }}
                className="w-full min-h-[44px] flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-semibold text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 border border-emerald-200 dark:border-emerald-800 rounded-xl transition-colors"
              >
                <Shield className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                <span>Cadastrar como Profissional</span>
              </button>
            </div>
          ) : (
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                onClick={async () => {
                  await logout();
                  setActiveTab('home');
                  setMobileMenuOpen(false);
                }}
                className="w-full min-h-[44px] flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-semibold text-red-600 dark:text-red-400 bg-red-50/70 dark:bg-red-950/30 hover:bg-red-100 dark:hover:bg-red-950/60 border border-red-200/80 dark:border-red-900/60 rounded-xl transition-colors"
              >
                <LogOut className="w-4 h-4" />
                <span>Encerrar Sessão</span>
              </button>
            </div>
          )}
            </div>
          </aside>
        </div>
      )}
    </header>
  );
};
