import React, { useState, useEffect } from 'react';
import { storage } from '../services/storage';
import {
  Appointment,
  MedicalRecord,
  PROFESSIONAL_TYPES_CONFIG,
  resolveProfessionalType,
} from '../types';
import { maskPhone, formatDateBR } from '../utils/maskUtils';
import { X, Shield, Save, FileText, Clock, User as UserIcon, CheckCircle2, Printer } from 'lucide-react';

interface MedicalRecordModalProps {
  isOpen: boolean;
  onClose: () => void;
  appointment: Appointment;
  onOpenFullRecord?: (patientId: string) => void;
}

export const MedicalRecordModal: React.FC<MedicalRecordModalProps> = ({
  isOpen,
  onClose,
  appointment,
  onOpenFullRecord,
}) => {
  const [record, setRecord] = useState<MedicalRecord | null>(null);
  const [chiefComplaint, setChiefComplaint] = useState('');
  const [clinicalEvolution, setClinicalEvolution] = useState('');
  const [privateNotes, setPrivateNotes] = useState('');
  const [recommendations, setRecommendations] = useState('');
  const [savedSuccess, setSavedSuccess] = useState(false);

  const profType = resolveProfessionalType(appointment.professionalType);
  const profLabel = PROFESSIONAL_TYPES_CONFIG[profType]?.label || 'Especialista';

  const [pastRecords, setPastRecords] = useState<MedicalRecord[]>([]);

  useEffect(() => {
    if (!isOpen) return;

    const existing = storage.getRecordByAppointment(appointment.id);
    if (existing) {
      setRecord(existing);
      setChiefComplaint(existing.chiefComplaint);
      setClinicalEvolution(existing.clinicalEvolution);
      setPrivateNotes(existing.privateNotes);
      setRecommendations(existing.recommendations || '');
    } else {
      setChiefComplaint(appointment.notesFromPatient || '');
      setClinicalEvolution('');
      setPrivateNotes('');
      setRecommendations('');
    }

    const allRecords = storage.getMedicalRecords(appointment.psychologistId, appointment.patientId);
    setPastRecords(allRecords.filter(r => r.appointmentId !== appointment.id));
    setSavedSuccess(false);
  }, [isOpen, appointment]);

  if (!isOpen) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();

    const saved = storage.saveMedicalRecord({
      id: record?.id,
      appointmentId: appointment.id,
      patientId: appointment.patientId,
      patientName: appointment.patientName,
      psychologistId: appointment.psychologistId,
      professionalType: appointment.professionalType,
      careCategory: appointment.careCategory,
      sessionDate: appointment.date,
      chiefComplaint,
      clinicalEvolution,
      privateNotes,
      recommendations,
    });

    setRecord(saved);
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 3000);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs p-3 sm:p-4 flex items-start sm:items-center justify-center">
      <div className="relative w-full max-w-3xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden my-auto max-h-[calc(100dvh-2rem)] flex flex-col">
        {/* Top Header */}
        <div className="shrink-0 flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50/90 backdrop-blur-xs z-10">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center bg-teal-100 text-teal-800">
              <Shield className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2 flex-wrap">
                Prontuário Eletrônico do Paciente (PEP)
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded border bg-teal-50 text-teal-800 border-teal-200">
                  Sigilo Clínico & LGPD
                </span>
              </h3>
              <p className="text-xs text-slate-500">
                Registro de avaliação funcional, evolução e condutas ({profLabel}) exclusivo ao profissional responsável.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors shrink-0"
            title="Fechar"
            aria-label="Fechar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="overflow-y-auto flex-1 overscroll-contain">
          {/* Patient & Appointment Quick Meta */}
          <div className="px-6 py-3 bg-teal-50/40 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4 text-xs">
            <div className="flex items-center gap-2">
              <UserIcon className="w-4 h-4 text-slate-400" />
              <span className="font-bold text-slate-900">{appointment.patientName}</span>
              <span className="text-slate-400">·</span>
              <span className="text-slate-600">{appointment.patientEmail}</span>
              {appointment.patientPhone && (
                <>
                  <span className="text-slate-400">·</span>
                  <span className="text-slate-600 font-mono">{maskPhone(appointment.patientPhone)}</span>
                </>
              )}
            </div>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2 text-slate-600 tabular-nums">
                <Clock className="w-3.5 h-3.5 text-slate-400" />
                <span>Sessão: {formatDateBR(appointment.date)} às {appointment.time}</span>
              </div>
              {onOpenFullRecord && (
                <button
                  type="button"
                  onClick={() => onOpenFullRecord(appointment.patientId)}
                  className="flex items-center gap-1.5 px-3 py-1 text-xs font-bold text-teal-800 bg-teal-100 hover:bg-teal-200 border border-teal-300 rounded-lg transition-colors"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Prontuário Completo (PEP)</span>
                </button>
              )}
            </div>
          </div>

          {/* Content Form */}
          <form onSubmit={handleSave} className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
            {savedSuccess && (
              <div className="flex items-center gap-2 p-3 text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                <span>Registro de prontuário e evolução clínica salvos com sucesso!</span>
              </div>
            )}

            {/* Queixa Principal / Dor / Objetivo */}
            <div>
              <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-1.5">
                1. Queixa Principal, Região de Dor (EVA) e Objetivos
              </label>
              <textarea
                rows={2}
                value={chiefComplaint}
                onChange={e => setChiefComplaint(e.target.value)}
                placeholder="Descreva a queixa cinético-funcional, intensidade da dor (EVA 0-10), histórico de lesão ou objetivos físicos/nutricionais..."
                className="w-full p-3 text-xs border border-slate-300 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-teal-600"
              />
            </div>

            {/* Evolução Clínica / Conduta */}
            <div>
              <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-1.5">
                2. Evolução Clínica, Avaliação Funcional e Conduta Aplicada
              </label>
              <textarea
                rows={4}
                value={clinicalEvolution}
                onChange={e => setClinicalEvolution(e.target.value)}
                placeholder="Registre testes aplicados, amplitude de movimento, técnicas manuais, carga de treino, resposta do paciente ou ajustes de plano..."
                className="w-full p-3 text-xs border border-slate-300 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-teal-600 font-sans leading-relaxed"
              />
            </div>

            {/* Anotações Confidenciais */}
            <div>
              <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-1.5 flex items-center justify-between">
                <span>3. Anotações Confidenciais do Profissional</span>
                <span className="text-[10px] text-amber-700 font-normal">
                  Visível apenas para você (nunca compartilhado)
                </span>
              </label>
              <textarea
                rows={3}
                value={privateNotes}
                onChange={e => setPrivateNotes(e.target.value)}
                placeholder="Observações particulares, contraindicações ou pontos de atenção para a próxima sessão..."
                className="w-full p-3 text-xs border border-amber-200 bg-amber-50/30 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-amber-500 font-sans"
              />
            </div>

            {/* Recomendações e Exercícios Domiciliares */}
            <div>
              <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-1.5">
                4. Orientações, Exercícios e Recomendações Domiciliares
              </label>
              <textarea
                rows={2}
                value={recommendations}
                onChange={e => setRecommendations(e.target.value)}
                placeholder="Séries de cinesioterapia, alongamentos, crioterapia/termoterapia, ajustes ergonômicos ou orientações alimentares..."
                className="w-full p-3 text-xs border border-slate-300 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-teal-600"
              />
            </div>

            {/* Histórico Anterior deste Paciente */}
            {pastRecords.length > 0 && (
              <div className="pt-4 border-t border-slate-200">
                <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-slate-500" />
                  Histórico de Sessões Anteriores ({pastRecords.length})
                </h4>
                <div className="space-y-2">
                  {pastRecords.map(pr => (
                    <div key={pr.id} className="p-3 rounded-lg border border-slate-200 bg-slate-50 text-xs">
                      <div className="flex items-center justify-between font-semibold text-slate-700 mb-1">
                        <span>Sessão em {formatDateBR(pr.sessionDate)}</span>
                        <span className="text-[10px] text-slate-400">
                          Atualizado em {formatDateBR(pr.updatedAt)}
                        </span>
                      </div>
                      <p className="text-slate-600 line-clamp-2">{pr.clinicalEvolution}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Bottom Actions */}
            <div className="flex items-center justify-between pt-4 border-t border-slate-200">
              <button
                type="button"
                onClick={handlePrint}
                className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
              >
                <Printer className="w-3.5 h-3.5" />
                Imprimir Ficha
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 transition-colors"
                >
                  Fechar
                </button>
                <button
                  type="submit"
                  className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg shadow-xs transition-colors"
                >
                  <Save className="w-3.5 h-3.5" />
                  Salvar Prontuário
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
