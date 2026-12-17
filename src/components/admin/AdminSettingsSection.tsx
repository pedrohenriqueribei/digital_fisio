import React, { useEffect, useState } from 'react';
import { Save, Loader2, ShieldAlert, Building, Sliders } from 'lucide-react';
import { PlatformSettings } from '../../types/admin';
import { adminService } from '../../services/adminService';

interface AdminSettingsSectionProps {
  settings: PlatformSettings;
  onSettingsSaved: (updated: PlatformSettings) => void;
  onNotify: (type: 'success' | 'error', message: string) => void;
}

export const AdminSettingsSection: React.FC<AdminSettingsSectionProps> = ({
  settings,
  onSettingsSaved,
  onNotify,
}) => {
  const [platformName, setPlatformName] = useState(settings.platformName);
  const [platformTagline, setPlatformTagline] = useState(settings.platformTagline);
  const [institutionalCnpj, setInstitutionalCnpj] = useState(settings.institutionalCnpj);
  const [dpoEmail, setDpoEmail] = useState(settings.dpoEmail);
  const [termsVersion, setTermsVersion] = useState(settings.termsVersion);
  const [privacyVersion, setPrivacyVersion] = useState(settings.privacyVersion);
  const [allowPatientRegistration, setAllowPatientRegistration] = useState(
    settings.allowPatientRegistration
  );
  const [allowProfessionalRegistration, setAllowProfessionalRegistration] = useState(
    settings.allowProfessionalRegistration
  );
  const [requireProfessionalApproval, setRequireProfessionalApproval] = useState(
    settings.requireProfessionalApproval
  );
  const [requireEmailVerification, setRequireEmailVerification] = useState(
    settings.requireEmailVerification
  );
  const [defaultSessionDuration, setDefaultSessionDuration] = useState(
    String(settings.defaultSessionDuration)
  );
  const [platformFeePercent, setPlatformFeePercent] = useState(
    String(settings.platformFeePercent)
  );
  const [maintenanceMode, setMaintenanceMode] = useState(settings.maintenanceMode);
  const [maintenanceMessage, setMaintenanceMessage] = useState(settings.maintenanceMessage);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setPlatformName(settings.platformName);
    setPlatformTagline(settings.platformTagline);
    setInstitutionalCnpj(settings.institutionalCnpj);
    setDpoEmail(settings.dpoEmail);
    setTermsVersion(settings.termsVersion);
    setPrivacyVersion(settings.privacyVersion);
    setAllowPatientRegistration(settings.allowPatientRegistration);
    setAllowProfessionalRegistration(settings.allowProfessionalRegistration);
    setRequireProfessionalApproval(settings.requireProfessionalApproval);
    setRequireEmailVerification(settings.requireEmailVerification);
    setDefaultSessionDuration(String(settings.defaultSessionDuration));
    setPlatformFeePercent(String(settings.platformFeePercent));
    setMaintenanceMode(settings.maintenanceMode);
    setMaintenanceMessage(settings.maintenanceMessage);
  }, [settings]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const updated = await adminService.saveSettings({
        platformName: platformName.trim() || 'Digital Fisio',
        platformTagline: platformTagline.trim(),
        institutionalCnpj: institutionalCnpj.trim(),
        dpoEmail: dpoEmail.trim(),
        termsVersion: termsVersion.trim() || '2026.1',
        privacyVersion: privacyVersion.trim() || '2026.1',
        allowPatientRegistration,
        allowProfessionalRegistration,
        requireProfessionalApproval,
        requireEmailVerification,
        defaultSessionDuration: Math.max(15, parseInt(defaultSessionDuration, 10) || 50),
        platformFeePercent: Math.max(0, Math.min(100, Number(platformFeePercent) || 0)),
        maintenanceMode,
        maintenanceMessage: maintenanceMessage.trim(),
      });
      onSettingsSaved(updated);
      onNotify('success', 'Configurações gerais salvas no banco MySQL.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Erro ao salvar configurações gerais.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* 1. Identidade & Conformidade Legal */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
        <div className="flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
          <Building className="w-4 h-4 text-teal-700 dark:text-teal-400" />
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Identidade Institucional & LGPD
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Dados públicos da plataforma, encarregado de dados (DPO) e versões contratuais
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Nome da Plataforma
            </label>
            <input
              type="text"
              required
              value={platformName}
              onChange={e => setPlatformName(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Subtítulo / Tagline
            </label>
            <input
              type="text"
              value={platformTagline}
              onChange={e => setPlatformTagline(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              CNPJ Institucional
            </label>
            <input
              type="text"
              value={institutionalCnpj}
              onChange={e => setInstitutionalCnpj(e.target.value)}
              placeholder="00.000.000/0001-00"
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              E-mail do DPO (Encarregado LGPD)
            </label>
            <input
              type="email"
              value={dpoEmail}
              onChange={e => setDpoEmail(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Versão dos Termos de Uso
            </label>
            <input
              type="text"
              value={termsVersion}
              onChange={e => setTermsVersion(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Versão da Política de Privacidade
            </label>
            <input
              type="text"
              value={privacyVersion}
              onChange={e => setPrivacyVersion(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
            />
          </div>
        </div>
      </div>

      {/* 2. Regras de Cadastro e Operação */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
        <div className="flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
          <Sliders className="w-4 h-4 text-teal-700 dark:text-teal-400" />
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Regras de Cadastro, Aprovação & Parâmetros Clínicos
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Políticas aplicadas automaticamente no fluxo de registro e criação de agendas
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <label className="flex items-start gap-3 p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40">
            <input
              type="checkbox"
              checked={allowPatientRegistration}
              onChange={e => setAllowPatientRegistration(e.target.checked)}
              className="mt-0.5 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
            />
            <div>
              <span className="text-xs font-semibold text-slate-900 dark:text-white block">
                Permitir cadastro aberto de pacientes
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Habilita a criação de novas contas de pacientes pelo site.
              </span>
            </div>
          </label>

          <label className="flex items-start gap-3 p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40">
            <input
              type="checkbox"
              checked={allowProfessionalRegistration}
              onChange={e => setAllowProfessionalRegistration(e.target.checked)}
              className="mt-0.5 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
            />
            <div>
              <span className="text-xs font-semibold text-slate-900 dark:text-white block">
                Permitir cadastro de novos profissionais
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Habilita solicitações de credenciamento de especialistas.
              </span>
            </div>
          </label>

          <label className="flex items-start gap-3 p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40">
            <input
              type="checkbox"
              checked={requireProfessionalApproval}
              onChange={e => setRequireProfessionalApproval(e.target.checked)}
              className="mt-0.5 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
            />
            <div>
              <span className="text-xs font-semibold text-slate-900 dark:text-white block">
                Exigir homologação manual de especialistas
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Novos profissionais entram como pendentes até aprovação nesta console.
              </span>
            </div>
          </label>

          <label className="flex items-start gap-3 p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40">
            <input
              type="checkbox"
              checked={requireEmailVerification}
              onChange={e => setRequireEmailVerification(e.target.checked)}
              className="mt-0.5 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
            />
            <div>
              <span className="text-xs font-semibold text-slate-900 dark:text-white block">
                Sinalizar verificação obrigatória de e-mail
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Exibe confirmação de e-mail antes de liberar atendimentos clínicos.
              </span>
            </div>
          </label>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Duração Padrão da Sessão (minutos)
            </label>
            <input
              type="number"
              min="15"
              max="180"
              value={defaultSessionDuration}
              onChange={e => setDefaultSessionDuration(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Taxa Operacional de Intermediação (%)
            </label>
            <input
              type="number"
              step="0.1"
              min="0"
              max="100"
              value={platformFeePercent}
              onChange={e => setPlatformFeePercent(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
            />
          </div>
        </div>
      </div>

      {/* 3. Modo de Manutenção */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between gap-4 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Modo de Manutenção Programada
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Exibe aviso institucional no topo do site público (a rota /admin permanece acessível)
              </p>
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer shrink-0">
            <input
              type="checkbox"
              checked={maintenanceMode}
              onChange={e => setMaintenanceMode(e.target.checked)}
              className="rounded border-slate-300 text-amber-600 focus:ring-amber-500"
            />
            <span>{maintenanceMode ? 'Ativo' : 'Desativado'}</span>
          </label>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
            Mensagem do Aviso de Manutenção
          </label>
          <textarea
            rows={2}
            value={maintenanceMessage}
            onChange={e => setMaintenanceMessage(e.target.value)}
            placeholder="Estamos realizando melhorias técnicas programadas. Alguns serviços podem apresentar instabilidade temporária."
            className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
          />
        </div>
      </div>

      {/* Save Action */}
      <div className="flex items-center justify-between gap-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-6 py-4">
        <span className="text-xs text-slate-500 dark:text-slate-400">
          Última atualização:{' '}
          <span className="font-mono tabular-nums">
            {new Date(settings.updatedAt).toLocaleString('pt-BR')}
          </span>
        </span>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          <span>Salvar Configurações Gerais</span>
        </button>
      </div>
    </form>
  );
};
