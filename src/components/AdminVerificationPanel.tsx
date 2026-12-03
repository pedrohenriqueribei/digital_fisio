import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { storage } from '../services/storage';
import { User, PROFESSIONAL_TYPES_CONFIG, resolveProfessionalType } from '../types';
import {
  ShieldCheck,
  CheckCircle2,
  XCircle,
  Clock,
  RefreshCw,
  FileCheck,
  Building2,
  AlertCircle,
  ArrowLeft,
} from 'lucide-react';

interface AdminVerificationPanelProps {
  onBack?: () => void;
}

export const AdminVerificationPanel: React.FC<AdminVerificationPanelProps> = ({ onBack }) => {
  const { user, isAdmin } = useAuth();
  const [pendingUsers, setPendingUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const loadPending = async () => {
    setLoading(true);
    try {
      const list = await storage.fetchPendingProfessionalsForAdmin();
      setPendingUsers(list.filter(u => Boolean(u.requestedRole)));
    } catch {
      setFeedback({
        type: 'error',
        message: 'Não foi possível carregar as solicitações pendentes.',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isAdmin) {
      loadPending();
    } else {
      setLoading(false);
    }
  }, [isAdmin]);

  if (!user || !isAdmin) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-12 text-center space-y-3">
        <AlertCircle className="w-10 h-10 text-amber-500 mx-auto" />
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">Acesso Restrito à Administração</h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Esta área é exclusiva para verificação e homologação de credenciais profissionais.
        </p>
      </div>
    );
  }

  const handleApprove = async (target: User) => {
    setActionLoadingId(target.id);
    setFeedback(null);
    try {
      await storage.approveProfessionalVerification(target, user.id);
      setPendingUsers(prev => prev.filter(u => u.id !== target.id));
      setFeedback({
        type: 'success',
        message: `${target.name} foi homologado(a) e publicado(a) no catálogo público.`,
      });
    } catch {
      setFeedback({
        type: 'error',
        message: 'Erro ao aprovar profissional. Verifique as permissões de administrador.',
      });
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleReject = async (target: User) => {
    setActionLoadingId(target.id);
    setFeedback(null);
    try {
      await storage.rejectProfessionalVerification(
        target,
        user.id,
        rejectionReason || 'Documentação ou registro profissional não validado.'
      );
      setPendingUsers(prev => prev.filter(u => u.id !== target.id));
      setRejectingId(null);
      setRejectionReason('');
      setFeedback({
        type: 'success',
        message: `Solicitação de ${target.name} recusada e usuário mantido como paciente.`,
      });
    } catch {
      setFeedback({
        type: 'error',
        message: 'Erro ao recusar solicitação.',
      });
    } finally {
      setActionLoadingId(null);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
        <div className="flex items-start gap-3">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Voltar"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}
          <div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-teal-700 dark:text-teal-400" />
              <h1 className="text-xl font-bold text-slate-900 dark:text-white">
                Verificação & Homologação Profissional
              </h1>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Aprove ou recuse registros profissionais (CREFITO, CREF, CRN, CRFa e certificações) antes de liberar acesso ao PEP e catálogo público.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={loadPending}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition-colors"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Atualizar Fila</span>
        </button>
      </div>

      {feedback && (
        <div
          className={`p-4 rounded-2xl border text-xs font-semibold flex items-center gap-2 ${
            feedback.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
              : 'bg-rose-50 dark:bg-rose-950/60 border-rose-200 dark:border-rose-800 text-rose-900 dark:text-rose-200'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {loading ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-10 text-center text-xs text-slate-500">
          Carregando solicitações pendentes...
        </div>
      ) : pendingUsers.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-10 text-center space-y-2">
          <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Nenhuma verificação pendente no momento
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Todas as solicitações de atuação profissional foram analisadas.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {pendingUsers.map(item => {
            const reqType = resolveProfessionalType(item.requestedRole || item.professionalType);
            const typeCfg = PROFESSIONAL_TYPES_CONFIG[reqType];
            const isBusy = actionLoadingId === item.id;

            return (
              <div
                key={item.id}
                className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs space-y-4"
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-bold text-slate-900 dark:text-white">{item.name}</span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 dark:bg-amber-950/70 text-amber-900 dark:text-amber-300 border border-amber-200 dark:border-amber-800 inline-flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        Pendente · {typeCfg.label}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {item.email} {item.phone ? `· ${item.phone}` : ''}
                    </p>
                    <div className="flex flex-wrap items-center gap-3 text-xs pt-1 text-slate-700 dark:text-slate-300">
                      {(item.crp || item.registrationNumber) && (
                        <span className="inline-flex items-center gap-1 font-mono bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded">
                          <FileCheck className="w-3.5 h-3.5 text-teal-600" />
                          {item.crp || item.registrationNumber}
                        </span>
                      )}
                      {item.ministryOrChurch && (
                        <span className="inline-flex items-center gap-1 bg-amber-50 dark:bg-amber-950/40 px-2 py-0.5 rounded">
                          <Building2 className="w-3.5 h-3.5 text-amber-600" />
                          {item.ministryOrChurch}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleApprove(item)}
                      className="px-4 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 rounded-xl transition-colors flex items-center gap-1.5"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Aprovar Acesso</span>
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => setRejectingId(rejectingId === item.id ? null : item.id)}
                      className="px-4 py-2 text-xs font-bold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/50 border border-rose-200 dark:border-rose-800 rounded-xl transition-colors flex items-center gap-1.5"
                    >
                      <XCircle className="w-4 h-4" />
                      <span>Recusar</span>
                    </button>
                  </div>
                </div>

                {rejectingId === item.id && (
                  <div className="p-3 bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 rounded-xl flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={rejectionReason}
                      onChange={e => setRejectionReason(e.target.value)}
                      placeholder="Motivo da recusa (ex: registro CREFITO/CREF/CRN não localizado)..."
                      className="flex-1 px-3 py-2 text-xs bg-white dark:bg-slate-800 border border-rose-200 dark:border-rose-700 rounded-lg text-slate-900 dark:text-white"
                    />
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleReject(item)}
                      className="px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-lg"
                    >
                      Confirmar Recusa
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
