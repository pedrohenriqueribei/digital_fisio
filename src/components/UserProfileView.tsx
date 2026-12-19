import React, { useState, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { 
  User, 
  ProfessionalType, 
  CareCategory, 
  AgeGroup, 
  MaritalStatus,
  PROFESSIONAL_TYPES_ORDER,
  PROFESSIONAL_TYPES_CONFIG,
  resolveProfessionalType,
  resolveCareCategory,
  MAIN_APPROACH_OPTIONS,
  SUGGESTED_FORMATIONS_BY_TYPE,
  SUGGESTED_SPECIALIZATIONS_BY_TYPE,
  CLINICAL_EXPERIENCE_TAGS,
  ProfileGalleryPhoto,
  ProfessionalReference,
  InPersonLocation,
  ONLINE_CARE_TOOL_OPTIONS,
  isProfessionalRole,
  isProfessionalAcceptingPatients,
  MIN_ADVANCE_PRESET_HOURS,
  resolveMinAdvanceHours
} from '../types';
import {
  PROFESSIONAL_AFFINITY_TAGS,
  REASONS_FOR_CARE_LIST,
  AGE_GROUP_LABELS,
  MARITAL_STATUS_LABELS,
} from '../services/matchingEngine';
import {
  User as UserIcon,
  Mail,
  Phone,
  MapPin,
  Shield,
  CheckCircle2,
  Camera,
  Save,
  ArrowLeft,
  Briefcase,
  Heart,
  Sparkles,
  Plus,
  X,
  Check,
  Lock,
  BookOpen,
  Brain,
  Leaf,
  Compass,
  Video,
  DollarSign,
  Award,
  GraduationCap,
  ExternalLink,
  Calendar,
  AlertCircle,
  FolderOpen,
  Image as ImageIcon,
  Trash2,
  Building2,
  Globe,
  Quote,
  UserCheck,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Search,
  Activity,
  Home,
  Clock
} from 'lucide-react';
import { ClinicUnitModule } from './clinicUnit/ClinicUnitModule';
import { CameraCaptureModal } from './CameraCaptureModal';
import { processImageFile, processClinicPhotoFile } from '../utils/imageUtils';
import { maskPhone, maskCEP, fetchAddressByCEP } from '../utils/maskUtils';
import { PROFESSIONAL_GALLERY_PRESETS } from '../data/professionalGalleryPresets';
import { uploadMediaToStorage } from '../services/firebase';

const REASONS_FOR_CARE_OPTIONS = REASONS_FOR_CARE_LIST.map(r => r.label);

interface UserProfileViewProps {
  onBack: () => void;
  initialTab?: 'personal' | 'clinical' | 'clinicUnit' | 'publicProfile' | 'security';
  onViewPublicProfile?: (profId: string) => void;
}

export const UserProfileView: React.FC<UserProfileViewProps> = ({
  onBack,
  initialTab,
  onViewPublicProfile,
}) => {
  const { user, role, updateProfile, firebaseUser } = useAuth();

  if (!user) {
    return (
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-8 border border-slate-200 dark:border-slate-800 text-center max-w-lg mx-auto">
        <AlertCircle className="w-10 h-10 text-amber-500 mx-auto mb-3" />
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">Acesso Restrito</h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 mb-4">
          É necessário estar autenticado para acessar seus dados pessoais.
        </p>
        <button
          onClick={onBack}
          className="px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-xl"
        >
          Voltar ao Início
        </button>
      </div>
    );
  }

  const isProf = isProfessionalRole(role);

  // Tabs: 'personal' | 'clinical' | 'clinicUnit' | 'publicProfile' | 'security'
  const [activeTab, setActiveTab] = useState<
    'personal' | 'clinical' | 'clinicUnit' | 'publicProfile' | 'security'
  >(initialTab || 'personal');

  // Personal Fields
  const [name, setName] = useState(user.name || '');
  const [email] = useState(user.email || '');
  const [phone, setPhone] = useState(user.phone ? maskPhone(user.phone) : '');
  const [city, setCity] = useState(user.city || '');
  const [state, setState] = useState(user.state || '');
  const [avatar, setAvatar] = useState(user.avatar || '');
  const [customAvatarUrl, setCustomAvatarUrl] = useState('');
  const [showAvatarPicker, setShowAvatarPicker] = useState(false);
  const [isCameraModalOpen, setIsCameraModalOpen] = useState(false);
  const [cameraTarget, setCameraTarget] = useState<'avatar' | 'gallery'>('avatar');
  const [avatarFeedbackMsg, setAvatarFeedbackMsg] = useState<string | null>(null);
  const [avatarErrorMsg, setAvatarErrorMsg] = useState<string | null>(null);
  const [isProcessingImage, setIsProcessingImage] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const galleryFileInputRef = useRef<HTMLInputElement>(null);

  const handleOpenFilePicker = () => {
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    }
  };

  const normalizeGalleryList = (list: ProfileGalleryPhoto[]) =>
    list.slice(0, 9).map((p, idx) => ({
      ...p,
      order: idx,
      caption: p.caption?.trim() || undefined,
    }));

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsProcessingImage(true);
    setAvatarFeedbackMsg(null);
    setAvatarErrorMsg(null);
    const previousAvatar = avatar;
    try {
      const dataUrl = isProf
        ? await processClinicPhotoFile(file, 900, 0.86)
        : await processImageFile(file, 480, 0.88);
      const storageUrl = await uploadMediaToStorage(
        `users/${user.id}/avatar_${Date.now()}.jpg`,
        dataUrl
      );
      setAvatar(storageUrl);
      await updateProfile({ avatar: storageUrl });
      setAvatarFeedbackMsg('Foto de perfil salva com sucesso!');
      setTimeout(() => setAvatarFeedbackMsg(null), 4000);
    } catch (err: any) {
      setAvatar(previousAvatar);
      setAvatarErrorMsg(err?.message || 'Erro ao salvar a foto selecionada.');
    } finally {
      setIsProcessingImage(false);
      e.target.value = '';
    }
  };

  const handlePhotoCaptured = async (dataUrl: string) => {
    if (cameraTarget === 'gallery') {
      if (galleryPhotos.length >= 9) {
        setGalleryErrorMsg('Sua galeria já atingiu o limite máximo de 9 fotos.');
        return;
      }
      setIsProcessingGalleryImage(true);
      setGalleryErrorMsg(null);
      const previousGallery = galleryPhotos;
      try {
        const photoId = `gal_${Date.now()}`;
        const storageUrl = await uploadMediaToStorage(
          `users/${user.id}/gallery/${photoId}.jpg`,
          dataUrl
        );
        const nextPhoto: ProfileGalleryPhoto = {
          id: photoId,
          url: storageUrl,
          caption: `Ambiente do Consultório ${previousGallery.length + 1}`,
          category: 'consultorio',
          order: previousGallery.length,
        };
        const nextGallery = normalizeGalleryList([...previousGallery, nextPhoto]);
        setGalleryPhotos(nextGallery);
        if (isProf) {
          await updateProfile({ galleryPhotos: nextGallery });
        }
        setGalleryFeedbackMsg('Foto capturada e salva na galeria!');
        setTimeout(() => setGalleryFeedbackMsg(null), 4000);
      } catch (err: any) {
        setGalleryPhotos(previousGallery);
        setGalleryErrorMsg(err?.message || 'Erro ao salvar foto capturada.');
      } finally {
        setIsProcessingGalleryImage(false);
      }
      return;
    }

    setIsProcessingImage(true);
    setAvatarErrorMsg(null);
    setAvatarFeedbackMsg(null);
    const previousAvatar = avatar;
    try {
      const storageUrl = await uploadMediaToStorage(
        `users/${user.id}/avatar_${Date.now()}.jpg`,
        dataUrl
      );
      setAvatar(storageUrl);
      await updateProfile({ avatar: storageUrl });
      setAvatarFeedbackMsg('Foto tirada com a câmera e salva com sucesso!');
      setTimeout(() => setAvatarFeedbackMsg(null), 4000);
    } catch (err: any) {
      setAvatar(previousAvatar);
      setAvatarErrorMsg(err?.message || 'Erro ao salvar foto capturada.');
    } finally {
      setIsProcessingImage(false);
    }
  };

  const handleRemovePhoto = async () => {
    const previousAvatar = avatar;
    const previousCustomUrl = customAvatarUrl;
    setAvatar('');
    setCustomAvatarUrl('');
    setAvatarErrorMsg(null);
    setAvatarFeedbackMsg(null);
    try {
      await updateProfile({ avatar: '' });
      setAvatarFeedbackMsg('Foto removida. O avatar com inicial será exibido.');
      setTimeout(() => setAvatarFeedbackMsg(null), 4000);
    } catch (err: any) {
      setAvatar(previousAvatar);
      setCustomAvatarUrl(previousCustomUrl);
      setAvatarErrorMsg(err?.message || 'Erro ao remover a foto de perfil.');
    }
  };

  // Professional specific fields
  const initialProfType = resolveProfessionalType(user.professionalType || user.role);
  const [selectedType, setSelectedType] = useState<ProfessionalType>(initialProfType);
  const [registrationNumber, setRegistrationNumber] = useState(
    user.registrationNumber || user.crp || ''
  );
  const [ministryOrChurch, setMinistryOrChurch] = useState(user.ministryOrChurch || '');
  const [hourlyRate, setHourlyRate] = useState<number>(
    user.hourlyRate ?? PROFESSIONAL_TYPES_CONFIG[initialProfType].defaultRate
  );
  const [sessionDuration, setSessionDuration] = useState<number>(
    user.sessionDuration ?? PROFESSIONAL_TYPES_CONFIG[initialProfType].defaultDuration
  );
  const CUSTOM_APPROACH_VALUE = '__custom__';
  const availableApproaches = Array.from(
    new Set([
      ...(PROFESSIONAL_TYPES_CONFIG[selectedType]?.defaultApproaches || []),
      ...MAIN_APPROACH_OPTIONS,
    ])
  );

  const initialPrimaryApproach = user.approaches?.[0]?.trim() || '';
  const initialApproachInList = availableApproaches.includes(initialPrimaryApproach);

  const [bio, setBio] = useState(user.bio || '');
  const [primaryApproach, setPrimaryApproach] = useState<string>(() => {
    if (initialPrimaryApproach) {
      return initialApproachInList ? initialPrimaryApproach : CUSTOM_APPROACH_VALUE;
    }
    return PROFESSIONAL_TYPES_CONFIG[selectedType]?.defaultApproaches[0] || availableApproaches[0];
  });
  const [customApproach, setCustomApproach] = useState<string>(() =>
    initialPrimaryApproach && !initialApproachInList ? initialPrimaryApproach : ''
  );

  const handleSelectType = (nextType: ProfessionalType) => {
    setSelectedType(nextType);
    const nextConfig = PROFESSIONAL_TYPES_CONFIG[nextType];
    if (nextConfig) {
      setHourlyRate(nextConfig.defaultRate);
      setSessionDuration(nextConfig.defaultDuration);
      if (primaryApproach !== CUSTOM_APPROACH_VALUE) {
        setPrimaryApproach(nextConfig.defaultApproaches[0] || MAIN_APPROACH_OPTIONS[0]);
      }
    }
  };

  // Formations & Specializations for professionals
  const [formations, setFormations] = useState<string[]>(user.formations || []);
  const [customFormationInput, setCustomFormationInput] = useState('');
  const [specializations, setSpecializations] = useState<string[]>(user.specializations || []);
  const [customSpecializationInput, setCustomSpecializationInput] = useState('');
  const [clinicalTags, setClinicalTags] = useState<string[]>(user.clinicalTags || []);
  const [customClinicalTagInput, setCustomClinicalTagInput] = useState('');

  // Professional Matching Profile
  const [profAgeGroup, setProfAgeGroup] = useState<AgeGroup>(
    user.professionalProfile?.ageGroup || '36-50'
  );
  const [profApproximateAge, setProfApproximateAge] = useState<string>(
    user.professionalProfile?.approximateAge ? String(user.professionalProfile.approximateAge) : ''
  );
  const [profMaritalStatus, setProfMaritalStatus] = useState<MaritalStatus>(
    user.professionalProfile?.maritalStatus || 'married'
  );
  const [profHasChildren, setProfHasChildren] = useState<boolean>(
    user.professionalProfile?.hasChildren ?? true
  );
  const [profAffinityTags, setProfAffinityTags] = useState<string[]>(
    user.professionalProfile?.affinityTags || []
  );
  const [welcomeIntro, setWelcomeIntro] = useState(
    user.professionalProfile?.welcomeIntro || ''
  );

  // Patient Matching Profile fields
  const [patientAgeGroup, setPatientAgeGroup] = useState<AgeGroup>(
    user.patientProfile?.ageGroup || '26-35'
  );
  const [patientApproximateAge, setPatientApproximateAge] = useState<string>(
    user.patientProfile?.approximateAge ? String(user.patientProfile.approximateAge) : ''
  );
  const [patientMaritalStatus, setPatientMaritalStatus] = useState<MaritalStatus>(
    user.patientProfile?.maritalStatus || 'single'
  );
  const [patientHasChildren, setPatientHasChildren] = useState<boolean>(
    user.patientProfile?.hasChildren ?? false
  );
  const [childrenDetails, setChildrenDetails] = useState<string>(
    user.patientProfile?.childrenDetails || ''
  );
  const [reasonsForCare, setReasonsForCare] = useState<string[]>(
    user.patientProfile?.reasonsForCare || []
  );
  const [personalNote, setPersonalNote] = useState<string>(
    user.patientProfile?.personalNote || ''
  );
  const [preferredCareCategory, setPreferredCareCategory] = useState<CareCategory | 'both'>(
    user.patientProfile?.preferredCareCategory || 'rehabilitation'
  );
  const [preferredGender, setPreferredGender] = useState<'female' | 'male' | 'no_preference'>(
    user.patientProfile?.preferredGender || 'no_preference'
  );

  // Public Profile: 9-Photo Gallery, References, Online Tools, Custom In-Person Location
  const [galleryPhotos, setGalleryPhotos] = useState<ProfileGalleryPhoto[]>(
    user.galleryPhotos || []
  );
  const [galleryUrlInput, setGalleryUrlInput] = useState('');
  const [galleryUrlCaption, setGalleryUrlCaption] = useState('');
  const [galleryUrlCategory, setGalleryUrlCategory] =
    useState<NonNullable<ProfileGalleryPhoto['category']>>('consultorio');
  const [isProcessingGalleryImage, setIsProcessingGalleryImage] = useState(false);
  const [galleryFeedbackMsg, setGalleryFeedbackMsg] = useState<string | null>(null);
  const [galleryErrorMsg, setGalleryErrorMsg] = useState<string | null>(null);

  const [professionalReferences, setProfessionalReferences] = useState<ProfessionalReference[]>(
    user.professionalReferences || []
  );
  const [newRefName, setNewRefName] = useState('');
  const [newRefRole, setNewRefRole] = useState('');
  const [newRefInstitution, setNewRefInstitution] = useState('');
  const [newRefRelationship, setNewRefRelationship] = useState('Supervisão Clínica');
  const [newRefYear, setNewRefYear] = useState(String(new Date().getFullYear()));
  const [newRefQuote, setNewRefQuote] = useState('');
  const [refFormError, setRefFormError] = useState<string | null>(null);

  const [onlineTools, setOnlineTools] = useState<string[]>(() => {
    if (user.onlineTools && user.onlineTools.length > 0) {
      return user.onlineTools.filter(
        t => t !== 'native_webrtc' && t !== 'external_video' && t !== 'session_chat'
      );
    }
    return ['clinical_forms', 'mood_tracker', 'encrypted_pep', 'therapeutic_exercises'];
  });
  const [customOnlineTools, setCustomOnlineTools] = useState<string[]>(
    user.customOnlineTools || []
  );
  const [customOnlineToolInput, setCustomOnlineToolInput] = useState('');

  const [inPersonLocation, setInPersonLocation] = useState<InPersonLocation>(() => ({
    enabled: user.inPersonLocation?.enabled ?? false,
    placeName: user.inPersonLocation?.placeName || '',
    zipCode: user.inPersonLocation?.zipCode || '',
    street: user.inPersonLocation?.street || '',
    number: user.inPersonLocation?.number || '',
    complement: user.inPersonLocation?.complement || '',
    neighborhood: user.inPersonLocation?.neighborhood || '',
    city: user.inPersonLocation?.city || user.city || '',
    state: user.inPersonLocation?.state || user.state || '',
    accessibilityNotes: user.inPersonLocation?.accessibilityNotes || '',
    arrivalInstructions: user.inPersonLocation?.arrivalInstructions || '',
    coordinates: user.inPersonLocation?.coordinates,
  }));
  const [offersHomeCare, setOffersHomeCare] = useState<boolean>(user.offersHomeCare ?? false);
  const initialMinAdvance = resolveMinAdvanceHours(user.minAdvanceHours);
  const isInitialPreset = (MIN_ADVANCE_PRESET_HOURS as readonly number[]).includes(initialMinAdvance);
  const [minAdvanceHours, setMinAdvanceHours] = useState<number>(initialMinAdvance);
  const [isCustomMinAdvance, setIsCustomMinAdvance] = useState<boolean>(!isInitialPreset);
  const [customMinAdvanceInput, setCustomMinAdvanceInput] = useState<string>(
    !isInitialPreset ? String(initialMinAdvance) : ''
  );
  const [isFetchingCep, setIsFetchingCep] = useState(false);
  const [cepFeedback, setCepFeedback] = useState<string | null>(null);

  // UI status
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveLoading, setSaveLoading] = useState(false);

  const handleOpenGalleryFilePicker = () => {
    if (galleryFileInputRef.current) {
      galleryFileInputRef.current.value = '';
      galleryFileInputRef.current.click();
    }
  };

  const handleGalleryFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    const remainingSlots = 9 - galleryPhotos.length;
    if (remainingSlots <= 0) {
      setGalleryErrorMsg('Sua galeria já possui 9 fotos. Remova uma antes de enviar outra.');
      return;
    }

    setIsProcessingGalleryImage(true);
    setGalleryErrorMsg(null);
    setGalleryFeedbackMsg(null);
    const previousGallery = galleryPhotos;
    try {
      const selectedFiles = files.slice(0, remainingSlots);
      const added: ProfileGalleryPhoto[] = [];
      for (let i = 0; i < selectedFiles.length; i += 1) {
        const dataUrl = await processClinicPhotoFile(selectedFiles[i], 720, 0.72);
        const photoId = `gal_${Date.now()}_${i}`;
        const storageUrl = await uploadMediaToStorage(
          `users/${user.id}/gallery/${photoId}.jpg`,
          dataUrl
        );
        added.push({
          id: photoId,
          url: storageUrl,
          caption:
            selectedFiles[i].name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').slice(0, 60) ||
            `Foto do espaço ${previousGallery.length + i + 1}`,
          category: 'consultorio',
          order: previousGallery.length + i,
        });
      }
      const nextGallery = normalizeGalleryList([...previousGallery, ...added]);
      setGalleryPhotos(nextGallery);
      if (isProf) {
        await updateProfile({ galleryPhotos: nextGallery });
      }
      setGalleryFeedbackMsg(
        added.length === 1
          ? 'Foto adicionada e salva na galeria!'
          : `${added.length} fotos adicionadas e salvas na galeria!`
      );
      setTimeout(() => setGalleryFeedbackMsg(null), 4000);
    } catch (err: any) {
      setGalleryPhotos(previousGallery);
      setGalleryErrorMsg(err?.message || 'Erro ao salvar uma das fotos selecionadas.');
    } finally {
      setIsProcessingGalleryImage(false);
      e.target.value = '';
    }
  };

  const handleAddGalleryUrl = async () => {
    const trimmed = galleryUrlInput.trim();
    if (!trimmed) return;
    if (galleryPhotos.length >= 9) {
      setGalleryErrorMsg('Sua galeria já atingiu o limite máximo de 9 fotos.');
      return;
    }
    setGalleryErrorMsg(null);
    setGalleryFeedbackMsg(null);
    const previousGallery = galleryPhotos;
    const nextGallery = normalizeGalleryList([
      ...previousGallery,
      {
        id: `gal_${Date.now()}`,
        url: trimmed,
        caption: galleryUrlCaption.trim() || `Ambiente ${previousGallery.length + 1}`,
        category: galleryUrlCategory,
        order: previousGallery.length,
      },
    ]);
    setGalleryPhotos(nextGallery);
    try {
      if (isProf) {
        await updateProfile({ galleryPhotos: nextGallery });
      }
      setGalleryUrlInput('');
      setGalleryUrlCaption('');
      setGalleryFeedbackMsg('Foto por URL adicionada e salva na galeria!');
      setTimeout(() => setGalleryFeedbackMsg(null), 3500);
    } catch (err: any) {
      setGalleryPhotos(previousGallery);
      setGalleryErrorMsg(err?.message || 'Erro ao salvar foto por URL.');
    }
  };

  const handleFillGalleryWithPresets = async () => {
    setGalleryErrorMsg(null);
    setGalleryFeedbackMsg(null);
    const previousGallery = galleryPhotos;
    const existingUrls = new Set(previousGallery.map(p => p.url));
    const next = [...previousGallery];
    for (const preset of PROFESSIONAL_GALLERY_PRESETS) {
      if (next.length >= 9) break;
      if (!existingUrls.has(preset.url)) {
        existingUrls.add(preset.url);
        next.push({
          id: `gal_preset_${Date.now()}_${next.length}`,
          url: preset.url,
          caption: preset.caption,
          category: preset.category,
          order: next.length,
        });
      }
    }
    const nextGallery = normalizeGalleryList(next);
    setGalleryPhotos(nextGallery);
    try {
      if (isProf) {
        await updateProfile({ galleryPhotos: nextGallery });
      }
      setGalleryFeedbackMsg('Espaços modelo adicionados e salvos na sua galeria.');
      setTimeout(() => setGalleryFeedbackMsg(null), 3500);
    } catch (err: any) {
      setGalleryPhotos(previousGallery);
      setGalleryErrorMsg(err?.message || 'Erro ao salvar espaços modelo na galeria.');
    }
  };

  const handleUpdateGalleryPhoto = (
    id: string,
    patch: Partial<Pick<ProfileGalleryPhoto, 'caption' | 'category'>>
  ) => {
    setGalleryPhotos(prev => prev.map(p => (p.id === id ? { ...p, ...patch } : p)));
  };

  const handleMoveGalleryPhoto = async (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= galleryPhotos.length) return;
    const previousGallery = galleryPhotos;
    const next = [...previousGallery];
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item);
    const nextGallery = normalizeGalleryList(next);
    setGalleryPhotos(nextGallery);
    try {
      if (isProf) {
        await updateProfile({ galleryPhotos: nextGallery });
      }
    } catch (err: any) {
      setGalleryPhotos(previousGallery);
      setGalleryErrorMsg(err?.message || 'Erro ao reordenar fotos da galeria.');
    }
  };

  const handleDeleteGalleryPhoto = async (id: string) => {
    const previousGallery = galleryPhotos;
    const nextGallery = normalizeGalleryList(previousGallery.filter(p => p.id !== id));
    setGalleryPhotos(nextGallery);
    try {
      if (isProf) {
        await updateProfile({ galleryPhotos: nextGallery });
      }
    } catch (err: any) {
      setGalleryPhotos(previousGallery);
      setGalleryErrorMsg(err?.message || 'Erro ao remover foto da galeria.');
    }
  };

  const handleAddReference = () => {
    if (!newRefName.trim() || !newRefRole.trim()) {
      setRefFormError('Informe o nome e o cargo/título da referência profissional.');
      return;
    }
    setRefFormError(null);
    const created: ProfessionalReference = {
      id: `ref_${Date.now()}`,
      name: newRefName.trim(),
      roleOrTitle: newRefRole.trim(),
      institutionOrCrp: newRefInstitution.trim() || undefined,
      relationship: newRefRelationship.trim() || undefined,
      verifiedYear: newRefYear.trim() || undefined,
      quote: newRefQuote.trim() || undefined,
    };
    setProfessionalReferences(prev => [...prev, created]);
    setNewRefName('');
    setNewRefRole('');
    setNewRefInstitution('');
    setNewRefQuote('');
  };

  const handleRemoveReference = (id: string) => {
    setProfessionalReferences(prev => prev.filter(r => r.id !== id));
  };

  const handleToggleOnlineTool = (toolId: string) => {
    setOnlineTools(prev =>
      prev.includes(toolId) ? prev.filter(t => t !== toolId) : [...prev, toolId]
    );
  };

  const handleAddCustomOnlineTool = () => {
    const val = customOnlineToolInput.trim();
    if (!val) return;
    if (!customOnlineTools.includes(val)) {
      setCustomOnlineTools(prev => [...prev, val]);
    }
    setCustomOnlineToolInput('');
  };

  const handleLookupInPersonCep = async () => {
    const cep = inPersonLocation.zipCode || '';
    if (cep.replace(/\D/g, '').length !== 8) {
      setCepFeedback('Informe um CEP completo com 8 dígitos para buscar o endereço.');
      return;
    }
    setIsFetchingCep(true);
    setCepFeedback(null);
    const res = await fetchAddressByCEP(cep);
    setIsFetchingCep(false);
    if (!res) {
      setCepFeedback('CEP não localizado automaticamente. Preencha os campos manualmente.');
      return;
    }
    setInPersonLocation(prev => ({
      ...prev,
      street: res.street || prev.street,
      neighborhood: res.neighborhood || prev.neighborhood,
      city: res.city || prev.city,
      state: res.state || prev.state,
    }));
    setCepFeedback('Endereço preenchido via ViaCEP.');
  };

  const handleToggleTag = (list: string[], setList: (val: string[]) => void, tag: string) => {
    if (list.includes(tag)) {
      setList(list.filter(t => t !== tag));
    } else {
      setList([...list, tag]);
    }
  };

  const handleAddFormation = () => {
    if (customFormationInput.trim() && !formations.includes(customFormationInput.trim())) {
      setFormations([...formations, customFormationInput.trim()]);
      setCustomFormationInput('');
    }
  };

  const handleAddSpecialization = () => {
    if (customSpecializationInput.trim() && !specializations.includes(customSpecializationInput.trim())) {
      setSpecializations([...specializations, customSpecializationInput.trim()]);
      setCustomSpecializationInput('');
    }
  };

  const handleAddClinicalTag = () => {
    if (customClinicalTagInput.trim() && !clinicalTags.includes(customClinicalTagInput.trim())) {
      setClinicalTags([...clinicalTags, customClinicalTagInput.trim()]);
      setCustomClinicalTagInput('');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveLoading(true);
    setSaveSuccess(false);
    setSaveError(null);

    const resolvedPrimaryApproach =
      primaryApproach === CUSTOM_APPROACH_VALUE
        ? customApproach.trim()
        : primaryApproach.trim();

    if (isProf && !resolvedPrimaryApproach) {
      setSaveLoading(false);
      setSaveError('Informe a abordagem principal de atendimento antes de salvar.');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    const existingSecondaryApproaches = (user.approaches || [])
      .slice(1)
      .map(s => s.trim())
      .filter(Boolean);

    const updatedApproaches = resolvedPrimaryApproach
      ? Array.from(new Set([resolvedPrimaryApproach, ...existingSecondaryApproaches]))
      : user.approaches || [];

    const updatedData: Partial<User> = {
      name: name.trim(),
      phone: phone.trim(),
      city: city.trim(),
      state: state.trim().toUpperCase(),
      avatar: avatar.trim(),
    };

    if (isProf) {
      updatedData.professionalType = selectedType;
      updatedData.role = selectedType;
      updatedData.careCategory = resolveCareCategory(selectedType);
      updatedData.registrationNumber = registrationNumber.trim();
      updatedData.crp = registrationNumber.trim();
      updatedData.ministryOrChurch = ministryOrChurch.trim() || undefined;
      updatedData.hourlyRate = Number(hourlyRate);
      updatedData.sessionDuration = Number(sessionDuration);
      updatedData.bio = bio.trim();
      updatedData.approaches = updatedApproaches;
      updatedData.formations = formations;
      updatedData.specializations = specializations;
      updatedData.clinicalTags = clinicalTags;
      updatedData.galleryPhotos = normalizeGalleryList(galleryPhotos);
      updatedData.professionalReferences = professionalReferences;
      updatedData.onlineTools = onlineTools;
      updatedData.customOnlineTools = customOnlineTools;
      updatedData.inPersonLocation = {
        ...inPersonLocation,
        placeName: inPersonLocation.placeName?.trim() || undefined,
        zipCode: inPersonLocation.zipCode?.trim() || undefined,
        street: inPersonLocation.street?.trim() || undefined,
        number: inPersonLocation.number?.trim() || undefined,
        complement: inPersonLocation.complement?.trim() || undefined,
        neighborhood: inPersonLocation.neighborhood?.trim() || undefined,
        city: inPersonLocation.city?.trim() || undefined,
        state: inPersonLocation.state?.trim().toUpperCase() || undefined,
        accessibilityNotes: inPersonLocation.accessibilityNotes?.trim() || undefined,
        arrivalInstructions: inPersonLocation.arrivalInstructions?.trim() || undefined,
      };
      updatedData.offersHomeCare = offersHomeCare;

      let resolvedAdvance = resolveMinAdvanceHours(minAdvanceHours);
      if (isCustomMinAdvance) {
        const trimmedCustom = customMinAdvanceInput.trim();
        const parsedCustom = Number(trimmedCustom);
        if (
          trimmedCustom === '' ||
          !Number.isFinite(parsedCustom) ||
          parsedCustom < 0 ||
          parsedCustom > 720
        ) {
          setSaveLoading(false);
          setSaveError(
            'Informe um tempo personalizado válido em horas (entre 0 e 720) para a antecedência mínima de agendamento.'
          );
          window.scrollTo({ top: 0, behavior: 'smooth' });
          return;
        }
        resolvedAdvance = Math.floor(parsedCustom);
      }
      updatedData.minAdvanceHours = resolvedAdvance;

      const currentAccepting = isProfessionalAcceptingPatients(user);
      updatedData.isAcceptingNewPatients = currentAccepting;
      updatedData.professionalProfile = {
        ...user.professionalProfile,
        ageGroup: profAgeGroup,
        approximateAge: profApproximateAge ? Number(profApproximateAge) : undefined,
        maritalStatus: profMaritalStatus,
        hasChildren: profHasChildren,
        affinityTags: profAffinityTags,
        formations,
        specializations,
        acceptsNewMatchedPatients: currentAccepting,
        welcomeIntro: welcomeIntro.trim(),
        updatedAt: new Date().toISOString(),
      };
    } else {
      updatedData.patientProfile = {
        ageGroup: patientAgeGroup,
        approximateAge: patientApproximateAge ? Number(patientApproximateAge) : undefined,
        maritalStatus: patientMaritalStatus,
        hasChildren: patientHasChildren,
        childrenDetails: patientHasChildren ? childrenDetails.trim() : undefined,
        reasonsForCare,
        personalNote: personalNote.trim(),
        preferredCareCategory,
        preferredGender,
        completedAt: user.patientProfile?.completedAt || new Date().toISOString(),
      };
    }

    try {
      await updateProfile(updatedData);
      setSaveSuccess(true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      setTimeout(() => setSaveSuccess(false), 4500);
    } catch (err: any) {
      setSaveError(err?.message || 'Não foi possível salvar as alterações no servidor. Tente novamente.');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setSaveLoading(false);
    }
  };

  const getUserRoleLabel = () => {
    if (isProfessionalRole(user.role)) {
      return PROFESSIONAL_TYPES_CONFIG[resolveProfessionalType(user.professionalType || user.role)].label;
    }
    return 'Paciente';
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12">
      {/* Header bar with breadcrumbs and back button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shadow-2xs"
            title="Voltar"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
              <UserIcon className="w-6 h-6 text-teal-700 dark:text-teal-400" />
              <span>Meu Perfil</span>
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Gerencie seus dados pessoais, foto e preferências de acolhimento na plataforma.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
          {isProf && onViewPublicProfile && (
            <button
              type="button"
              onClick={() => onViewPublicProfile(user.id)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-teal-700 hover:bg-teal-800 rounded-xl transition-colors shadow-2xs"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>Ver Página Pública</span>
              <ExternalLink className="w-3 h-3 opacity-80" />
            </button>
          )}
          <button
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Voltar ao Painel</span>
          </button>
        </div>
      </div>

      {/* Error Banner */}
      {saveError && (
        <div className="p-4 bg-rose-50 dark:bg-rose-950/70 border border-rose-200 dark:border-rose-800 text-rose-900 dark:text-rose-200 text-xs sm:text-sm rounded-2xl flex items-center justify-between gap-3 shadow-xs animate-in fade-in duration-200">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-rose-100 dark:bg-rose-900 flex items-center justify-center shrink-0">
              <AlertCircle className="w-5 h-5 text-rose-600 dark:text-rose-400" />
            </div>
            <div>
              <p className="font-bold">Erro ao salvar alterações</p>
              <p className="text-xs text-rose-700 dark:text-rose-300">{saveError}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSaveError(null)}
            className="text-rose-500 hover:text-rose-700 dark:text-rose-400"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Success Banner */}
      {saveSuccess && (
        <div className="p-4 bg-emerald-50 dark:bg-emerald-950/70 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 text-xs sm:text-sm rounded-2xl flex items-center gap-3 shadow-xs animate-in fade-in duration-200">
          <div className="w-8 h-8 rounded-full bg-emerald-100 dark:bg-emerald-900 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div>
            <p className="font-bold">Informações salvas com sucesso!</p>
            <p className="text-xs text-emerald-700 dark:text-emerald-300">
              Seus dados pessoais e preferências foram atualizados e sincronizados em tempo real com segurança.
            </p>
          </div>
        </div>
      )}

      {/* Hidden file inputs for avatar & gallery upload */}
      <input
        type="file"
        ref={fileInputRef}
        accept="image/*"
        onChange={handleFileSelected}
        className="hidden"
      />
      <input
        type="file"
        ref={galleryFileInputRef}
        accept="image/*"
        multiple
        onChange={handleGalleryFilesSelected}
        className="hidden"
      />

      {/* Avatar Error Alert */}
      {avatarErrorMsg && (
        <div className="p-3.5 bg-rose-50 dark:bg-rose-950/70 border border-rose-200 dark:border-rose-800 text-rose-900 dark:text-rose-200 text-xs rounded-2xl flex items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
            <span className="font-semibold">{avatarErrorMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setAvatarErrorMsg(null)}
            className="text-rose-500 hover:text-rose-700 dark:text-rose-400"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Avatar Feedback Alert */}
      {avatarFeedbackMsg && (
        <div className="p-3.5 bg-teal-50 dark:bg-teal-950/70 border border-teal-200 dark:border-teal-800 text-teal-900 dark:text-teal-200 text-xs rounded-2xl flex items-center justify-between gap-3 shadow-xs animate-in fade-in duration-200">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
            <span className="font-semibold">{avatarFeedbackMsg}</span>
          </div>
          <button
            onClick={() => setAvatarFeedbackMsg(null)}
            className="text-teal-500 hover:text-teal-700 dark:text-teal-400"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* User Hero Identity Card */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-xs flex flex-col sm:flex-row items-center sm:items-start gap-6 transition-colors">
        {/* Avatar with quick change overlay & action buttons */}
        <div className="flex flex-col items-center sm:items-start gap-3 shrink-0">
          <div className="relative group">
            <div
              className={`${
                isProf
                  ? 'w-32 h-40 sm:w-40 sm:h-48 rounded-[1.35rem] p-1 bg-gradient-to-b from-slate-100 to-slate-50 dark:from-slate-800/90 dark:to-slate-900 border border-slate-200 dark:border-slate-700 shadow-md'
                  : 'w-28 h-28 sm:w-32 sm:h-32 rounded-2xl border-2 border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 shadow-md overflow-hidden'
              }`}
            >
              <div className="w-full h-full rounded-2xl overflow-hidden bg-slate-100 dark:bg-slate-800 relative">
                {avatar ? (
                  <img
                    src={avatar}
                    alt={user.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-top"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-tr from-slate-900 via-teal-900 to-teal-800 text-white flex items-center justify-center text-4xl font-['Outfit',sans-serif] font-bold">
                    {user.name.charAt(0)}
                  </div>
                )}
                {isProcessingImage && (
                  <div className="absolute inset-0 bg-slate-900/70 flex items-center justify-center text-white text-[11px] font-semibold gap-1.5">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Processando...</span>
                  </div>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsCameraModalOpen(true)}
              className="absolute -bottom-2 -right-2 p-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white shadow-md transition-transform hover:scale-105"
              title="Tirar foto com a câmera"
            >
              <Camera className="w-4 h-4" />
            </button>
          </div>

          {/* Quick photo buttons right by the avatar */}
          <div className="flex items-center gap-1.5 flex-wrap justify-center sm:justify-start">
            <button
              type="button"
              onClick={() => setIsCameraModalOpen(true)}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-lg bg-teal-50 dark:bg-teal-950/60 hover:bg-teal-100 dark:hover:bg-teal-900/60 text-teal-800 dark:text-teal-300 border border-teal-200 dark:border-teal-800 transition-colors"
              title="Tirar uma selfie com a câmera do dispositivo"
            >
              <Camera className="w-3 h-3 text-teal-600" />
              <span>Tirar Foto</span>
            </button>

            <button
              type="button"
              onClick={handleOpenFilePicker}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 transition-colors"
              title="Selecionar foto da galeria ou arquivos"
            >
              <FolderOpen className="w-3 h-3 text-slate-500" />
              <span>Galeria</span>
            </button>

            {avatar && (
              <button
                type="button"
                onClick={handleRemovePhoto}
                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                title="Remover foto personalizada"
              >
                <Trash2 className="w-3 h-3" />
                <span className="hidden xs:inline">Remover</span>
              </button>
            )}
          </div>
        </div>

        {/* User Identity Details */}
        <div className="flex-1 text-center sm:text-left space-y-2">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
                {name || user.name}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {email}
              </p>
            </div>
            <div className="flex items-center gap-1.5 justify-center sm:justify-start">
              <span className="px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-teal-100 dark:bg-teal-950/80 text-teal-800 dark:text-teal-300 border border-teal-200 dark:border-teal-800">
                {getUserRoleLabel()}
              </span>
              {firebaseUser && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 flex items-center gap-1">
                  🔥 Autenticado
                </span>
              )}
            </div>
          </div>

          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl line-clamp-2">
            {isProf
              ? bio || 'Adicione uma biografia profissional para apresentar suas especialidades e abordagem aos pacientes.'
              : personalNote || 'Mantenha seus dados e interesses de atendimento atualizados para um melhor suporte e acolhimento.'}
          </p>

          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-4 text-xs text-slate-500 dark:text-slate-400 pt-1">
            <span className="flex items-center gap-1">
              <Phone className="w-3.5 h-3.5 text-slate-400" />
              {phone ? maskPhone(phone) : 'Telefone não informado'}
            </span>
            <span className="flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-slate-400" />
              {city && state ? `${city}, ${state}` : 'Localidade não informada'}
            </span>
            <span className="flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-slate-400" />
              Cadastrado em {new Date(user.joinedAt).toLocaleDateString('pt-BR')}
            </span>
          </div>

          <div className="pt-2 flex items-center justify-center sm:justify-start gap-2">
            <button
              type="button"
              onClick={() => setShowAvatarPicker(!showAvatarPicker)}
              className="text-xs font-semibold text-teal-700 dark:text-teal-400 hover:text-teal-800 dark:hover:text-teal-300 inline-flex items-center gap-1 transition-colors"
            >
              <span>{showAvatarPicker ? 'Ocultar opções de foto' : 'Mais opções de foto (Galeria de avatares ou URL)'}</span>
              <span>{showAvatarPicker ? '↑' : '↓'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Avatar Picker Dropdown Card if toggled */}
      {showAvatarPicker && (
        <div className="bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800 rounded-3xl p-5 space-y-5 animate-in fade-in duration-150">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Camera className="w-4 h-4 text-teal-700 dark:text-teal-400" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-teal-900 dark:text-teal-200">
                Opções de Foto de Perfil
              </h3>
            </div>
            <button
              onClick={() => setShowAvatarPicker(false)}
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-lg"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Primary Action Cards: Camera & Gallery */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setIsCameraModalOpen(true)}
              className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-teal-200 dark:border-teal-800 hover:border-teal-500 hover:shadow-md transition-all text-left flex items-start gap-3.5 group cursor-pointer"
            >
              <div className="w-10 h-10 rounded-xl bg-teal-100 dark:bg-teal-950 text-teal-700 dark:text-teal-300 flex items-center justify-center shrink-0 group-hover:bg-teal-700 group-hover:text-white transition-colors">
                <Camera className="w-5 h-5" />
              </div>
              <div>
                <span className="text-xs font-bold text-slate-900 dark:text-white block group-hover:text-teal-700 dark:group-hover:text-teal-400">
                  Tirar Foto com a Câmera
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug block">
                  Abra a câmera do dispositivo ou webcam para capturar uma foto instantânea.
                </span>
              </div>
            </button>

            <button
              type="button"
              onClick={handleOpenFilePicker}
              className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-teal-200 dark:border-teal-800 hover:border-teal-500 hover:shadow-md transition-all text-left flex items-start gap-3.5 group cursor-pointer"
            >
              <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0 group-hover:bg-emerald-700 group-hover:text-white transition-colors">
                <FolderOpen className="w-5 h-5" />
              </div>
              <div>
                <span className="text-xs font-bold text-slate-900 dark:text-white block group-hover:text-emerald-700 dark:group-hover:text-emerald-400">
                  Escolher da Galeria
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug block">
                  Envie uma foto salva do seu celular, tablet ou computador (JPG, PNG).
                </span>
              </div>
            </button>
          </div>

          <div className="space-y-3 pt-1 border-t border-teal-100 dark:border-teal-900/60">
            <div className="pt-2 flex items-center gap-2">
              <input
                type="url"
                value={customAvatarUrl}
                onChange={e => setCustomAvatarUrl(e.target.value)}
                placeholder="Ou cole aqui a URL direta de uma imagem (https://...)"
                className="flex-1 px-3 py-2 text-xs bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-teal-600 text-slate-900 dark:text-white"
              />
              <button
                type="button"
                onClick={async () => {
                  const trimmedUrl = customAvatarUrl.trim();
                  if (!trimmedUrl) return;
                  const previousAvatar = avatar;
                  setAvatarErrorMsg(null);
                  setAvatarFeedbackMsg(null);
                  setAvatar(trimmedUrl);
                  try {
                    await updateProfile({ avatar: trimmedUrl });
                    setShowAvatarPicker(false);
                    setAvatarFeedbackMsg('Foto definida por URL externa e salva com sucesso!');
                    setTimeout(() => setAvatarFeedbackMsg(null), 3000);
                  } catch (err: any) {
                    setAvatar(previousAvatar);
                    setAvatarErrorMsg(err?.message || 'Erro ao salvar a foto por URL.');
                  }
                }}
                disabled={!customAvatarUrl.trim()}
                className="px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-xl transition-colors shrink-0"
              >
                Aplicar URL
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Profile Sections Navigation Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2 overflow-x-auto">
        <button
          onClick={() => setActiveTab('personal')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors whitespace-nowrap ${
            activeTab === 'personal'
              ? 'bg-teal-700 text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <UserIcon className="w-3.5 h-3.5" />
          <span>Dados Pessoais & Contato</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('clinical')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors whitespace-nowrap ${
            activeTab === 'clinical'
              ? 'bg-teal-700 text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          {isProf ? (
            <>
              <Briefcase className="w-3.5 h-3.5" />
              <span>Atuação Profissional & Matching</span>
            </>
          ) : (
            <>
              <Heart className="w-3.5 h-3.5" />
              <span>Preferências de Acolhimento & Demandas</span>
            </>
          )}
        </button>

        {/* TAB: UNIDADE CLÍNICA (Após Atuação Profissional & Matching) */}
        <button
          type="button"
          onClick={() => setActiveTab('clinicUnit')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors whitespace-nowrap ${
            activeTab === 'clinicUnit'
              ? 'bg-teal-700 text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Building2 className="w-3.5 h-3.5" />
          <span>Unidade Clínica</span>
          {(user.clinicUnitId || user.clinicUnit) && (
            <span className="w-2 h-2 rounded-full bg-emerald-400 inline-block ml-0.5" title="Unidade clínica vinculada" />
          )}
        </button>

        {isProf && (
          <button
            type="button"
            onClick={() => setActiveTab('publicProfile')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors whitespace-nowrap ${
              activeTab === 'publicProfile'
                ? 'bg-teal-700 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
            <span>Página Pública & Galeria</span>
            <span className="text-[10px] opacity-80 tabular-nums">({galleryPhotos.length}/9)</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => setActiveTab('security')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors whitespace-nowrap ${
            activeTab === 'security'
              ? 'bg-teal-700 text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Shield className="w-3.5 h-3.5" />
          <span>Segurança, LGPD & Ética</span>
        </button>
      </div>

      {/* Tab Unidade Clínica or Main Profile Form */}
      {activeTab === 'clinicUnit' ? (
        <ClinicUnitModule user={user} onUpdateUser={updateProfile} />
      ) : (
        <form onSubmit={handleSubmit} className="space-y-6">
        {/* TAB 1: DADOS PESSOAIS */}
        {activeTab === 'personal' && (
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 space-y-6 shadow-xs transition-colors">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Identificação & Informações de Contato
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Estes dados são utilizados para identificação no sistema, agendamentos e emissão de recibos ou termos.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Nome Completo <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <UserIcon className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={e => setName(e.target.value)}
                    placeholder="Seu nome completo"
                    className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:ring-2 focus:ring-teal-600 focus:bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Endereço de E-mail
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="email"
                    disabled
                    value={email}
                    className="w-full pl-9 pr-3 py-2 text-xs bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700 rounded-xl cursor-not-allowed"
                  />
                </div>
                <p className="text-[10px] text-slate-400 mt-1">
                  O e-mail é o identificador único da sua conta e está vinculado à sua autenticação segura.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Telefone / WhatsApp <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="tel"
                    inputMode="numeric"
                    value={phone}
                    onChange={e => setPhone(maskPhone(e.target.value))}
                    placeholder="(11) 98765-4321"
                    maxLength={15}
                    className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:ring-2 focus:ring-teal-600 focus:bg-white font-mono"
                  />
                </div>
                <p className="text-[10px] text-slate-400 mt-1">
                  Utilizado para notificações de confirmação de agendamentos e lembretes de consultas.
                </p>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Cidade
                  </label>
                  <div className="relative">
                    <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      value={city}
                      onChange={e => setCity(e.target.value)}
                      placeholder="Ex: São Paulo"
                      className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:ring-2 focus:ring-teal-600 focus:bg-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    UF
                  </label>
                  <input
                    type="text"
                    maxLength={2}
                    value={state}
                    onChange={e => setState(e.target.value.toUpperCase())}
                    placeholder="SP"
                    className="w-full px-3 py-2 text-xs text-center uppercase bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:ring-2 focus:ring-teal-600 focus:bg-white"
                  />
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Foto de Perfil & Avatar
                </label>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  Adicione uma foto pessoal tirada agora com a câmera, escolha da sua galeria ou utilize os avatares prontos.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                <div className="flex items-center gap-3.5">
                  <div className="w-16 h-20 rounded-xl overflow-hidden border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 shrink-0 shadow-2xs">
                    {avatar ? (
                      <img
                        src={avatar}
                        alt="Preview"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover object-top"
                      />
                    ) : (
                      <div className="w-full h-full bg-teal-700 text-white flex items-center justify-center font-['Outfit',sans-serif] font-bold text-xl">
                        {name ? name.charAt(0) : 'U'}
                      </div>
                    )}
                  </div>
                  <div>
                    <span className="text-xs font-bold text-slate-900 dark:text-white block">
                      {avatar ? 'Foto personalizada ativa' : 'Nenhuma foto definida (usando inicial)'}
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      {isProf
                        ? 'Formatos aceitos: JPG, PNG, WEBP (otimizado em alta definição para retrato 4:5)'
                        : 'Formatos aceitos: JPG, PNG, WEBP (ajustado automaticamente em alta nitidez)'}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => setIsCameraModalOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-white bg-teal-700 hover:bg-teal-800 rounded-xl transition-colors shadow-2xs"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>Tirar Foto</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleOpenFilePicker}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded-xl transition-colors shadow-2xs"
                  >
                    <FolderOpen className="w-3.5 h-3.5 text-slate-500" />
                    <span>Escolher da Galeria</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowAvatarPicker(!showAvatarPicker)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-teal-800 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 rounded-xl hover:bg-teal-100 transition-colors"
                  >
                    <span>Mais Opções</span>
                  </button>

                  {avatar && (
                    <button
                      type="button"
                      onClick={handleRemovePhoto}
                      className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-xl transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Remover</span>
                    </button>
                  )}
                </div>
              </div>

              {/* URL field as secondary fallback */}
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={avatar}
                  onChange={e => setAvatar(e.target.value)}
                  placeholder="Ou informe a URL direta de uma imagem externa (https://...)"
                  className="flex-1 px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:ring-2 focus:ring-teal-600"
                />
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: DADOS CLÍNICOS / ATUAÇÃO / MATCHING */}
        {activeTab === 'clinical' && (
          <div className="space-y-6">
            {isProf ? (
              /* PROFISSIONAL PROFILE SECTION */
              <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 space-y-6 shadow-xs transition-colors">
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Briefcase className="w-5 h-5 text-teal-700 dark:text-teal-400" />
                    Configuração de Atuação Profissional
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Defina suas credenciais, honorários, atendimento Home Care e apresentação clínica.
                  </p>
                </div>

                {/* Modalidade de atuação (13 segmentos) */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                    Especialidade / Área Principal de Atuação
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
                    {PROFESSIONAL_TYPES_ORDER.map(typeKey => {
                      const meta = PROFESSIONAL_TYPES_CONFIG[typeKey];
                      const active = selectedType === typeKey;
                      return (
                        <button
                          key={typeKey}
                          type="button"
                          onClick={() => handleSelectType(typeKey)}
                          className={`p-3 rounded-2xl border text-xs font-semibold transition-all text-left cursor-pointer ${
                            active
                              ? meta.category === 'rehabilitation'
                                ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/60 text-teal-900 dark:text-teal-200 ring-2 ring-teal-500/40'
                                : 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-200 ring-2 ring-emerald-500/40'
                              : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                          }`}
                        >
                          <div className="font-bold truncate">{meta.label}</div>
                          <span className="text-[10px] text-slate-500 dark:text-slate-400 font-normal block truncate mt-0.5">
                            {meta.shortDesc}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      {PROFESSIONAL_TYPES_CONFIG[selectedType].credentialLabel}{' '}
                      {PROFESSIONAL_TYPES_CONFIG[selectedType].requiresCredential && (
                        <span className="text-red-500">*</span>
                      )}
                    </label>
                    <input
                      type="text"
                      required={PROFESSIONAL_TYPES_CONFIG[selectedType].requiresCredential}
                      value={registrationNumber}
                      onChange={e => setRegistrationNumber(e.target.value)}
                      placeholder={PROFESSIONAL_TYPES_CONFIG[selectedType].credentialPlaceholder}
                      className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Clínica, Estúdio ou Consultório
                    </label>
                    <input
                      type="text"
                      value={ministryOrChurch}
                      onChange={e => setMinistryOrChurch(e.target.value)}
                      placeholder="Ex: Studio Movimento & Fisio / Clínica Ortopédica"
                      className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Honorário da Sessão (R$)
                    </label>
                    <div className="relative">
                      <DollarSign className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                      <input
                        type="number"
                        min={0}
                        max={1000}
                        value={hourlyRate}
                        onChange={e => setHourlyRate(Number(e.target.value))}
                        className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white font-bold"
                      />
                    </div>
                  </div>
                </div>

                {/* Home Care Toggle */}
                <div className="flex items-center justify-between gap-4 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <Home className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 dark:text-white">
                        Home Care (atendimento na casa do paciente)
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        Quando ativado, o paciente poderá escolher atendimento domiciliar e informar o endereço no agendamento.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setOffersHomeCare(prev => !prev)}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors shrink-0 cursor-pointer ${
                      offersHomeCare
                        ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                        : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-300 dark:hover:bg-slate-600'
                    }`}
                  >
                    {offersHomeCare ? 'Ativo' : 'Inativo'}
                  </button>
                </div>

                {/* Antecedência mínima para agendamento */}
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-3">
                  <div className="flex items-start gap-2.5">
                    <Clock className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <label className="block text-xs font-bold text-slate-900 dark:text-white">
                        Antecedência mínima para agendamento
                      </label>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        Impede que pacientes agendem horários muito próximos ao momento atual.
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {MIN_ADVANCE_PRESET_HOURS.map(hours => {
                      const active = !isCustomMinAdvance && minAdvanceHours === hours;
                      return (
                        <button
                          key={hours}
                          type="button"
                          onClick={() => {
                            setIsCustomMinAdvance(false);
                            setMinAdvanceHours(hours);
                          }}
                          className={`px-3 py-2.5 rounded-xl border text-xs font-semibold transition-all text-center cursor-pointer ${
                            active
                              ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/60 text-teal-900 dark:text-teal-200 ring-2 ring-teal-500/40'
                              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                          }`}
                        >
                          {hours} horas
                        </button>
                      );
                    })}

                    <button
                      type="button"
                      onClick={() => {
                        setIsCustomMinAdvance(true);
                        if (!customMinAdvanceInput.trim()) {
                          setCustomMinAdvanceInput(String(minAdvanceHours));
                        }
                      }}
                      className={`px-3 py-2.5 rounded-xl border text-xs font-semibold transition-all text-center cursor-pointer ${
                        isCustomMinAdvance
                          ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/60 text-teal-900 dark:text-teal-200 ring-2 ring-teal-500/40'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      Personalizado
                    </button>
                  </div>

                  {isCustomMinAdvance && (
                    <div className="pt-1 flex flex-col sm:flex-row sm:items-center gap-2">
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min={0}
                          max={720}
                          step={1}
                          required
                          value={customMinAdvanceInput}
                          onChange={e => {
                            const raw = e.target.value;
                            setCustomMinAdvanceInput(raw);
                            const num = Number(raw);
                            if (raw.trim() !== '' && Number.isFinite(num) && num >= 0 && num <= 720) {
                              setMinAdvanceHours(Math.floor(num));
                            }
                          }}
                          placeholder="Ex: 12"
                          className="w-28 px-3 py-2 text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white font-semibold focus:outline-hidden focus:ring-2 focus:ring-teal-600"
                        />
                        <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                          hora(s) de antecedência
                        </span>
                      </div>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        Informe um valor entre 0 e 720 horas.
                      </span>
                    </div>
                  )}
                </div>

                {/* Biografia */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Biografia e Apresentação para Pacientes
                  </label>
                  <textarea
                    rows={4}
                    value={bio}
                    onChange={e => setBio(e.target.value)}
                    placeholder="Descreva sua formação, experiência clínica ou esportiva, metodologia e recursos de atendimento..."
                    className="w-full p-3 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl text-slate-900 dark:text-white leading-relaxed"
                  />
                </div>

                {/* Abordagem Principal */}
                <div className="space-y-2.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Abordagem / Especialidade Principal
                    </label>
                    <select
                      value={primaryApproach}
                      onChange={e => setPrimaryApproach(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-teal-600"
                    >
                      {availableApproaches.map((ap, i) => (
                        <option key={i} value={ap}>
                          {ap}
                        </option>
                      ))}
                      <option value={CUSTOM_APPROACH_VALUE}>
                        Outra (adicionar por escrito)...
                      </option>
                    </select>
                    <button
                      type="button"
                      onClick={() => {
                        if (primaryApproach === CUSTOM_APPROACH_VALUE) {
                          setPrimaryApproach(availableApproaches[0]);
                          setCustomApproach('');
                        } else {
                          setPrimaryApproach(CUSTOM_APPROACH_VALUE);
                        }
                      }}
                      className="mt-1.5 text-[11px] font-medium text-teal-700 dark:text-teal-400 hover:underline text-left"
                    >
                      {primaryApproach === CUSTOM_APPROACH_VALUE
                        ? '← Voltar para a lista de abordagens'
                        : 'Não encontrou na lista? Adicione por escrito'}
                    </button>
                  </div>

                  {primaryApproach === CUSTOM_APPROACH_VALUE && (
                    <div className="p-3 bg-teal-50/70 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-800 rounded-xl space-y-1.5">
                      <label className="block text-xs font-semibold text-teal-900 dark:text-teal-200">
                        Escreva sua abordagem principal <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={customApproach}
                        onChange={e => setCustomApproach(e.target.value)}
                        placeholder="Ex: Fisioterapia Vestibular, Terapia Craniossacral, Periodização Esportiva..."
                        className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-800 border border-teal-300 dark:border-teal-700 text-slate-900 dark:text-white rounded-lg focus:outline-hidden focus:ring-2 focus:ring-teal-600"
                      />
                    </div>
                  )}
                </div>

                {/* Critérios de Vivência Pessoal para o Matching Inteligente */}
                <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-4">
                  <div className="border-b border-slate-200 dark:border-slate-700 pb-2">
                    <h4 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5 uppercase tracking-wider">
                      <Sparkles className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                      Motor de Afinidade & Matching com Pacientes
                    </h4>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Estes dados aproximam pacientes com objetivos físicos, clínicos e rotinas compatíveis.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Sua Faixa Etária
                      </label>
                      <select
                        value={profAgeGroup}
                        onChange={e => setProfAgeGroup(e.target.value as AgeGroup)}
                        className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl"
                      >
                        {(Object.keys(AGE_GROUP_LABELS) as AgeGroup[]).map(ag => (
                          <option key={ag} value={ag}>
                            {AGE_GROUP_LABELS[ag]}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Idade Exata
                      </label>
                      <input
                        type="number"
                        min={20}
                        max={100}
                        value={profApproximateAge}
                        onChange={e => setProfApproximateAge(e.target.value)}
                        placeholder="Ex: 44"
                        className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Estado Civil
                      </label>
                      <select
                        value={profMaritalStatus}
                        onChange={e => setProfMaritalStatus(e.target.value as MaritalStatus)}
                        className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl"
                      >
                        {(Object.keys(MARITAL_STATUS_LABELS) as MaritalStatus[]).map(ms => (
                          <option key={ms} value={ms}>
                            {MARITAL_STATUS_LABELS[ms]}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Tags de Vivência e Afinidade Pessoal
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {PROFESSIONAL_AFFINITY_TAGS.map(tag => {
                        const isSel = profAffinityTags.includes(tag);
                        return (
                          <button
                            key={tag}
                            type="button"
                            onClick={() => handleToggleTag(profAffinityTags, setProfAffinityTags, tag)}
                            className={`px-3 py-1 rounded-xl text-xs font-medium border transition-all ${
                              isSel
                                ? 'bg-teal-700 text-white border-teal-700 font-semibold shadow-2xs'
                                : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-300'
                            }`}
                          >
                            {tag}
                            {isSel && <Check className="w-3 h-3 inline ml-1" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              /* PATIENT PROFILE SECTION */
              <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 space-y-6 shadow-xs transition-colors">
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Heart className="w-5 h-5 text-rose-500" />
                    Preferências de Acolhimento & Demandas Pessoais
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Essas informações ajudam o sistema a recomendar especialistas com alta afinidade e experiência específica.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Sua Faixa Etária
                    </label>
                    <select
                      value={patientAgeGroup}
                      onChange={e => setPatientAgeGroup(e.target.value as AgeGroup)}
                      className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
                    >
                      {(Object.keys(AGE_GROUP_LABELS) as AgeGroup[]).map(ag => (
                        <option key={ag} value={ag}>
                          {AGE_GROUP_LABELS[ag]}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Idade Aproximada
                    </label>
                    <input
                      type="number"
                      min={10}
                      max={110}
                      value={patientApproximateAge}
                      onChange={e => setPatientApproximateAge(e.target.value)}
                      placeholder="Ex: 34"
                      className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Estado Civil
                    </label>
                    <select
                      value={patientMaritalStatus}
                      onChange={e => setPatientMaritalStatus(e.target.value as MaritalStatus)}
                      className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
                    >
                      {(Object.keys(MARITAL_STATUS_LABELS) as MaritalStatus[]).map(ms => (
                        <option key={ms} value={ms}>
                          {MARITAL_STATUS_LABELS[ms]}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Filhos */}
                <div className="p-4 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-xs font-bold text-slate-900 dark:text-white block">
                        Você tem filhos?
                      </span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        Ajuda a conectar com profissionais experientes em dinâmicas familiares.
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setPatientHasChildren(true)}
                        className={`px-3 py-1.5 text-xs font-bold rounded-xl border transition-colors ${
                          patientHasChildren
                            ? 'bg-teal-700 text-white border-teal-700'
                            : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        Sim
                      </button>
                      <button
                        type="button"
                        onClick={() => setPatientHasChildren(false)}
                        className={`px-3 py-1.5 text-xs font-bold rounded-xl border transition-colors ${
                          !patientHasChildren
                            ? 'bg-teal-700 text-white border-teal-700'
                            : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        Não
                      </button>
                    </div>
                  </div>

                  {patientHasChildren && (
                    <input
                      type="text"
                      value={childrenDetails}
                      onChange={e => setChildrenDetails(e.target.value)}
                      placeholder="Ex: 2 filhos (idades: 8 e 12 anos)"
                      className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
                    />
                  )}
                </div>

                {/* Categoria de cuidado preferida */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Tipo de Cuidado Desejado
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => setPreferredCareCategory('rehabilitation')}
                      className={`p-3 rounded-2xl border text-xs font-semibold text-left transition-all ${
                        preferredCareCategory === 'rehabilitation'
                          ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/60 text-teal-900 dark:text-teal-200 ring-2 ring-teal-500/30'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      <div className="font-bold flex items-center gap-1.5">
                        <Activity className="w-4 h-4 text-teal-600" />
                        Reabilitação & Terapias
                      </div>
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 font-normal mt-0.5 block">
                        Fisioterapia, Quiropraxia, Osteopatia, T.O., Acupuntura, Fono, Podologia
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setPreferredCareCategory('wellness')}
                      className={`p-3 rounded-2xl border text-xs font-semibold text-left transition-all ${
                        preferredCareCategory === 'wellness'
                          ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-200 ring-2 ring-emerald-500/30'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      <div className="font-bold flex items-center gap-1.5">
                        <Sparkles className="w-4 h-4 text-emerald-600" />
                        Movimento & Nutrição
                      </div>
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 font-normal mt-0.5 block">
                        Personal, Fisiologista, Nutricionista, Avaliador Físico, Yoga
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setPreferredCareCategory('both')}
                      className={`p-3 rounded-2xl border text-xs font-semibold text-left transition-all ${
                        preferredCareCategory === 'both'
                          ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/60 text-teal-900 dark:text-teal-200 ring-2 ring-teal-500/30'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      <div className="font-bold flex items-center gap-1.5">
                        <Heart className="w-4 h-4 text-teal-600" />
                        Aberto a Ambos
                      </div>
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 font-normal mt-0.5 block">
                        Reabilitação clínica ou performance & bem-estar físico
                      </span>
                    </button>
                  </div>
                </div>

                {/* Motivos de busca */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Motivos Principais da Busca por Atendimento
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {REASONS_FOR_CARE_OPTIONS.map(reason => {
                      const isSel = reasonsForCare.includes(reason);
                      return (
                        <button
                          key={reason}
                          type="button"
                          onClick={() => handleToggleTag(reasonsForCare, setReasonsForCare, reason)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-all ${
                            isSel
                              ? 'bg-teal-700 text-white border-teal-700 font-semibold shadow-2xs'
                              : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-300'
                          }`}
                        >
                          {reason}
                          {isSel && <Check className="w-3 h-3 inline ml-1" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Nota pessoal */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Relato Pessoal / O que você gostaria de adiantar ao especialista?
                  </label>
                  <textarea
                    rows={3}
                    value={personalNote}
                    onChange={e => setPersonalNote(e.target.value)}
                    placeholder="Escreva brevemente sobre o que tem vivido, principais desconfortos ou expectativas para as sessões..."
                    className="w-full p-3 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl text-slate-900 dark:text-white leading-relaxed"
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB: PÁGINA PÚBLICA & GALERIA DE 9 FOTOS */}
        {activeTab === 'publicProfile' && isProf && (
          <div className="space-y-6">
            {/* 1. Galeria de até 9 Fotos */}
            <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 space-y-5 shadow-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <ImageIcon className="w-5 h-5 text-teal-700 dark:text-teal-400" />
                    <span>Galeria do Espaço & Atendimentos (até 9 fotos)</span>
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Exibida em grade editorial 3×3 na sua página pública global. Slots vazios são completados automaticamente com fotos do consultório modelo ou unidade clínica.
                  </p>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => {
                      setCameraTarget('gallery');
                      setIsCameraModalOpen(true);
                    }}
                    disabled={galleryPhotos.length >= 9}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-xl transition-colors"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>Câmera</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleOpenGalleryFilePicker}
                    disabled={galleryPhotos.length >= 9 || isProcessingGalleryImage}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-50 rounded-xl border border-slate-200 dark:border-slate-700 transition-colors"
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                    <span>{isProcessingGalleryImage ? 'Processando...' : 'Enviar Fotos'}</span>
                  </button>
                  {galleryPhotos.length < 9 && (
                    <button
                      type="button"
                      onClick={handleFillGalleryWithPresets}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-teal-800 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/60 hover:bg-teal-100 rounded-xl border border-teal-200 dark:border-teal-800 transition-colors"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Completar com Studio</span>
                    </button>
                  )}
                </div>
              </div>

              {galleryErrorMsg && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    {galleryErrorMsg}
                  </span>
                  <button type="button" onClick={() => setGalleryErrorMsg(null)}>
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {galleryFeedbackMsg && (
                <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    {galleryFeedbackMsg}
                  </span>
                  <button type="button" onClick={() => setGalleryFeedbackMsg(null)}>
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {/* Grid 3x3 preview + inline caption/category/order editor */}
              {galleryPhotos.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {galleryPhotos.map((photo, idx) => (
                    <div
                      key={photo.id}
                      className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 overflow-hidden flex flex-col"
                    >
                      <div className="relative aspect-[4/3] bg-slate-200 dark:bg-slate-800 overflow-hidden">
                        <img
                          src={photo.url}
                          alt={photo.caption || `Foto ${idx + 1}`}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                        <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-slate-900/75 text-white text-[10px] font-bold tabular-nums">
                          #{idx + 1}
                        </span>
                        <div className="absolute top-2 right-2 flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleMoveGalleryPhoto(idx, -1)}
                            disabled={idx === 0}
                            className="p-1.5 rounded-lg bg-slate-900/75 text-white hover:bg-slate-900 disabled:opacity-30"
                            title="Mover para trás"
                          >
                            <ChevronLeft className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleMoveGalleryPhoto(idx, 1)}
                            disabled={idx === galleryPhotos.length - 1}
                            className="p-1.5 rounded-lg bg-slate-900/75 text-white hover:bg-slate-900 disabled:opacity-30"
                            title="Mover para frente"
                          >
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteGalleryPhoto(photo.id)}
                            className="p-1.5 rounded-lg bg-rose-600/90 text-white hover:bg-rose-700"
                            title="Remover foto"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <div className="p-3 space-y-2">
                        <input
                          type="text"
                          value={photo.caption || ''}
                          onChange={e =>
                            handleUpdateGalleryPhoto(photo.id, { caption: e.target.value })
                          }
                          placeholder="Legenda da foto..."
                          className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                        />
                        <select
                          value={photo.category || 'consultorio'}
                          onChange={e =>
                            handleUpdateGalleryPhoto(photo.id, {
                              category: e.target.value as ProfileGalleryPhoto['category'],
                            })
                          }
                          className="w-full px-2.5 py-1.5 text-[11px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-300"
                        >
                          <option value="consultorio">Consultório</option>
                          <option value="teleconsulta">Home Care / Atendimento</option>
                          <option value="recepcao">Recepção</option>
                          <option value="ambiente">Ambiente</option>
                          <option value="certificacao">Formação & Acervo</option>
                          <option value="outro">Outro</option>
                        </select>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-6 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 text-center space-y-2 bg-slate-50/70 dark:bg-slate-800/30">
                  <ImageIcon className="w-8 h-8 text-slate-400 mx-auto" />
                  <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Nenhuma foto personalizada adicionada ainda
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                    Envie fotos reais do seu espaço ou clique em "Completar com Studio" para preencher os 9 quadros da galeria imediatamente.
                  </p>
                </div>
              )}

              {/* Add by URL */}
              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-12 gap-2">
                <input
                  type="url"
                  value={galleryUrlInput}
                  onChange={e => setGalleryUrlInput(e.target.value)}
                  placeholder="Adicionar por URL (https://...)"
                  className="sm:col-span-5 px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
                />
                <input
                  type="text"
                  value={galleryUrlCaption}
                  onChange={e => setGalleryUrlCaption(e.target.value)}
                  placeholder="Legenda opcional"
                  className="sm:col-span-4 px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
                />
                <select
                  value={galleryUrlCategory}
                  onChange={e =>
                    setGalleryUrlCategory(
                      e.target.value as NonNullable<ProfileGalleryPhoto['category']>
                    )
                  }
                  className="sm:col-span-2 px-2.5 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-200"
                >
                  <option value="consultorio">Consultório</option>
                  <option value="teleconsulta">Home Care / Atendimento</option>
                  <option value="recepcao">Recepção</option>
                  <option value="ambiente">Ambiente</option>
                  <option value="certificacao">Acervo</option>
                </select>
                <button
                  type="button"
                  onClick={handleAddGalleryUrl}
                  disabled={!galleryUrlInput.trim() || galleryPhotos.length >= 9}
                  className="sm:col-span-1 px-3 py-2 text-xs font-bold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-40 rounded-xl flex items-center justify-center"
                  title="Adicionar foto por URL"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* 2. Mensagem de Boas-vindas, Formações & Especialidades */}
            <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 space-y-5 shadow-xs">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <GraduationCap className="w-5 h-5 text-teal-700 dark:text-teal-400" />
                  <span>Apresentação Editorial, Formações & Especializações</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Informações exibidas em destaque na seção profissional do seu perfil público.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Mensagem de Boas-vindas aos Novos Pacientes
                </label>
                <textarea
                  rows={2}
                  value={welcomeIntro}
                  onChange={e => setWelcomeIntro(e.target.value)}
                  placeholder="Ex: Acolho adultos e casais em um espaço de escuta ética, sem julgamentos e no seu ritmo..."
                  className="w-full p-3 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl text-slate-900 dark:text-white leading-relaxed"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Formações */}
                <div className="space-y-2.5">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                    Formação Acadêmica & Titulações
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {(SUGGESTED_FORMATIONS_BY_TYPE[selectedType] || []).map(item => {
                      const active = formations.includes(item);
                      return (
                        <button
                          key={item}
                          type="button"
                          onClick={() => handleToggleTag(formations, setFormations, item)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors ${
                            active
                              ? 'bg-teal-700 text-white border-teal-700'
                              : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          {item}
                        </button>
                      );
                    })}
                    {formations
                      .filter(f => !(SUGGESTED_FORMATIONS_BY_TYPE[selectedType] || []).includes(f))
                      .map(customF => (
                        <button
                          key={customF}
                          type="button"
                          onClick={() => handleToggleTag(formations, setFormations, customF)}
                          className="px-2.5 py-1 rounded-lg text-[11px] font-medium border bg-teal-700 text-white border-teal-700 inline-flex items-center gap-1"
                        >
                          <span>{customF}</span>
                          <X className="w-3 h-3" />
                        </button>
                      ))}
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={customFormationInput}
                      onChange={e => setCustomFormationInput(e.target.value)}
                      onKeyDown={e => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddFormation();
                        }
                      }}
                      placeholder="Adicionar formação personalizada..."
                      className="flex-1 px-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
                    />
                    <button
                      type="button"
                      onClick={handleAddFormation}
                      className="px-3 py-1.5 text-xs font-bold bg-slate-800 dark:bg-slate-700 text-white rounded-xl"
                    >
                      Adicionar
                    </button>
                  </div>
                </div>

                {/* Especializações */}
                <div className="space-y-2.5">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                    Especializações Clínicas
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {(SUGGESTED_SPECIALIZATIONS_BY_TYPE[selectedType] || []).map(item => {
                      const active = specializations.includes(item);
                      return (
                        <button
                          key={item}
                          type="button"
                          onClick={() => handleToggleTag(specializations, setSpecializations, item)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors ${
                            active
                              ? 'bg-emerald-700 text-white border-emerald-700'
                              : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          {item}
                        </button>
                      );
                    })}
                    {specializations
                      .filter(
                        s => !(SUGGESTED_SPECIALIZATIONS_BY_TYPE[selectedType] || []).includes(s)
                      )
                      .map(customS => (
                        <button
                          key={customS}
                          type="button"
                          onClick={() =>
                            handleToggleTag(specializations, setSpecializations, customS)
                          }
                          className="px-2.5 py-1 rounded-lg text-[11px] font-medium border bg-emerald-700 text-white border-emerald-700 inline-flex items-center gap-1"
                        >
                          <span>{customS}</span>
                          <X className="w-3 h-3" />
                        </button>
                      ))}
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={customSpecializationInput}
                      onChange={e => setCustomSpecializationInput(e.target.value)}
                      onKeyDown={e => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddSpecialization();
                        }
                      }}
                      placeholder="Adicionar especialização..."
                      className="flex-1 px-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
                    />
                    <button
                      type="button"
                      onClick={handleAddSpecialization}
                      className="px-3 py-1.5 text-xs font-bold bg-slate-800 dark:bg-slate-700 text-white rounded-xl"
                    >
                      Adicionar
                    </button>
                  </div>
                </div>
              </div>

              {/* Áreas de Experiência (clinicalTags) */}
              <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                  Principais Demandas & Áreas de Experiência
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {CLINICAL_EXPERIENCE_TAGS.map(tag => {
                    const active = clinicalTags.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => handleToggleTag(clinicalTags, setClinicalTags, tag)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors ${
                          active
                            ? 'bg-teal-700 text-white border-teal-700'
                            : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        {tag}
                      </button>
                    );
                  })}
                  {clinicalTags
                    .filter(t => !(CLINICAL_EXPERIENCE_TAGS as readonly string[]).includes(t))
                    .map(customT => (
                      <button
                        key={customT}
                        type="button"
                        onClick={() => handleToggleTag(clinicalTags, setClinicalTags, customT)}
                        className="px-2.5 py-1 rounded-lg text-[11px] font-medium border bg-teal-700 text-white border-teal-700 inline-flex items-center gap-1"
                      >
                        <span>{customT}</span>
                        <X className="w-3 h-3" />
                      </button>
                    ))}
                </div>
                <div className="flex gap-2 max-w-md">
                  <input
                    type="text"
                    value={customClinicalTagInput}
                    onChange={e => setCustomClinicalTagInput(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddClinicalTag();
                      }
                    }}
                    placeholder="Outra demanda clínica..."
                    className="flex-1 px-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={handleAddClinicalTag}
                    className="px-3 py-1.5 text-xs font-bold bg-slate-800 dark:bg-slate-700 text-white rounded-xl"
                  >
                    Adicionar
                  </button>
                </div>
              </div>
            </div>

            {/* 3. Referências Profissionais */}
            <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 space-y-5 shadow-xs">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <UserCheck className="w-5 h-5 text-teal-700 dark:text-teal-400" />
                  <span>Referências Profissionais & Supervisores</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Indicações de supervisores clínicos, pares, instituições ou coordenações que atestam sua trajetória ética.
                </p>
              </div>

              {professionalReferences.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {professionalReferences.map(refItem => (
                    <div
                      key={refItem.id}
                      className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-1.5 relative"
                    >
                      <button
                        type="button"
                        onClick={() => handleRemoveReference(refItem.id)}
                        className="absolute top-3 right-3 p-1 text-slate-400 hover:text-rose-600 rounded-lg"
                        title="Remover referência"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                      <div className="text-xs font-bold text-slate-900 dark:text-white pr-6">
                        {refItem.name}
                      </div>
                      <div className="text-[11px] font-medium text-teal-700 dark:text-teal-400">
                        {refItem.roleOrTitle}
                      </div>
                      {(refItem.institutionOrCrp || refItem.relationship || refItem.verifiedYear) && (
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {[refItem.institutionOrCrp, refItem.relationship, refItem.verifiedYear]
                            .filter(Boolean)
                            .join(' · ')}
                        </div>
                      )}
                      {refItem.quote && (
                        <p className="text-[11px] italic text-slate-600 dark:text-slate-300 pt-1 flex items-start gap-1.5">
                          <Quote className="w-3 h-3 shrink-0 mt-0.5 text-slate-400" />
                          <span>"{refItem.quote}"</span>
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}

              <div className="p-4 rounded-2xl bg-slate-50/70 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 space-y-3">
                <div className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  Adicionar Nova Referência Profissional
                </div>
                {refFormError && (
                  <p className="text-xs text-rose-600 dark:text-rose-400 font-medium">
                    {refFormError}
                  </p>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    value={newRefName}
                    onChange={e => setNewRefName(e.target.value)}
                    placeholder="Nome completo (ex: Dra. Helena Vasconcelos)"
                    className="px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
                  />
                  <input
                    type="text"
                    value={newRefRole}
                    onChange={e => setNewRefRole(e.target.value)}
                    placeholder="Cargo ou titulação (ex: Supervisora Clínica em TCC)"
                    className="px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
                  />
                  <input
                    type="text"
                    value={newRefInstitution}
                    onChange={e => setNewRefInstitution(e.target.value)}
                    placeholder="Instituição ou registro (ex: CREFITO-3/198200-F · USP)"
                    className="px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
                  />
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="text"
                      value={newRefRelationship}
                      onChange={e => setNewRefRelationship(e.target.value)}
                      placeholder="Vínculo"
                      className="col-span-2 px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
                    />
                    <input
                      type="text"
                      value={newRefYear}
                      onChange={e => setNewRefYear(e.target.value)}
                      placeholder="Ano"
                      maxLength={4}
                      className="px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-center tabular-nums"
                    />
                  </div>
                </div>
                <textarea
                  rows={2}
                  value={newRefQuote}
                  onChange={e => setNewRefQuote(e.target.value)}
                  placeholder="Recomendação ou breve depoimento do colega/supervisor (opcional)..."
                  className="w-full p-2.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
                />
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleAddReference}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-teal-700 hover:bg-teal-800 rounded-xl transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Incluir Referência</span>
                  </button>
                </div>
              </div>
            </div>

            {/* 4. Recursos Digitais de Acompanhamento */}
            <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 space-y-5 shadow-xs">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Activity className="w-5 h-5 text-teal-700 dark:text-teal-400" />
                  <span>Recursos Digitais de Acompanhamento</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Selecione os recursos digitais integrados que você utiliza para acompanhar pacientes entre as sessões presenciais.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {ONLINE_CARE_TOOL_OPTIONS.map(tool => {
                  const selected = onlineTools.includes(tool.id);
                  return (
                    <button
                      key={tool.id}
                      type="button"
                      onClick={() => handleToggleOnlineTool(tool.id)}
                      className={`p-3.5 rounded-2xl border text-left transition-all ${
                        selected
                          ? 'border-teal-600 bg-teal-50/80 dark:bg-teal-950/50 text-teal-950 dark:text-teal-100'
                          : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold">{tool.label}</span>
                        <span
                          className={`w-5 h-5 rounded-md flex items-center justify-center border ${
                            selected
                              ? 'bg-teal-700 border-teal-700 text-white'
                              : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900'
                          }`}
                        >
                          {selected && <Check className="w-3.5 h-3.5" />}
                        </span>
                      </div>
                      <p className="text-[11px] opacity-80 mt-1 leading-snug">{tool.description}</p>
                    </button>
                  );
                })}
              </div>

              {/* Ferramentas extras personalizadas */}
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Ferramentas ou Plataformas Complementares
                </label>
                {customOnlineTools.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {customOnlineTools.map(toolName => (
                      <button
                        key={toolName}
                        type="button"
                        onClick={() =>
                          setCustomOnlineTools(prev => prev.filter(t => t !== toolName))
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-800 dark:text-slate-200"
                      >
                        <span>{toolName}</span>
                        <X className="w-3 h-3 text-slate-400" />
                      </button>
                    ))}
                  </div>
                )}
                <div className="flex gap-2 max-w-md">
                  <input
                    type="text"
                    value={customOnlineToolInput}
                    onChange={e => setCustomOnlineToolInput(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddCustomOnlineTool();
                      }
                    }}
                    placeholder="Ex: Vídeos de exercícios domiciliares, planilha de treino..."
                    className="flex-1 px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={handleAddCustomOnlineTool}
                    className="px-3.5 py-2 text-xs font-bold bg-slate-800 dark:bg-slate-700 text-white rounded-xl"
                  >
                    Adicionar
                  </button>
                </div>
              </div>
            </div>

            {/* 5. Local de Atendimento Presencial */}
            <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 space-y-5 shadow-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <MapPin className="w-5 h-5 text-teal-700 dark:text-teal-400" />
                    <span>Local de Atendimento Presencial</span>
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Se você já possui uma Unidade Clínica vinculada, ela é exibida automaticamente no seu perfil público. Caso contrário, configure abaixo seu consultório presencial.
                  </p>
                </div>
                {(user.clinicUnitId || user.clinicUnit) && (
                  <button
                    type="button"
                    onClick={() => setActiveTab('clinicUnit')}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 rounded-xl shrink-0"
                  >
                    <Building2 className="w-3.5 h-3.5" />
                    <span>Gerenciar Unidade Vinculada</span>
                  </button>
                )}
              </div>

              <div className="flex items-center justify-between p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                <div>
                  <div className="text-xs font-bold text-slate-900 dark:text-white">
                    Oferecer endereço presencial dedicado no perfil público
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Desative caso atenda exclusivamente via Home Care (sem consultório físico).
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setInPersonLocation(prev => ({ ...prev, enabled: !prev.enabled }))
                  }
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                    inPersonLocation.enabled
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {inPersonLocation.enabled ? 'Ativo' : 'Inativo'}
                </button>
              </div>

              <div className="flex items-center justify-between p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                <div className="flex items-start gap-2.5 pr-3">
                  <Home className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0 mt-0.5" />
                  <div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white">
                      Home Care (atendimento na casa do paciente)
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Quando ativado, o paciente poderá escolher atendimento domiciliar e informar o endereço no agendamento.
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setOffersHomeCare(prev => !prev)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors shrink-0 cursor-pointer ${
                    offersHomeCare
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {offersHomeCare ? 'Ativo' : 'Inativo'}
                </button>
              </div>

              {inPersonLocation.enabled && (
                <div className="space-y-4 pt-1">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Nome do Consultório / Clínica
                      </label>
                      <input
                        type="text"
                        value={inPersonLocation.placeName || ''}
                        onChange={e =>
                          setInPersonLocation(prev => ({ ...prev, placeName: e.target.value }))
                        }
                        placeholder="Ex: Consultório Paulista · Conjunto 804"
                        className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        CEP
                      </label>
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          value={inPersonLocation.zipCode || ''}
                          onChange={e =>
                            setInPersonLocation(prev => ({
                              ...prev,
                              zipCode: maskCEP(e.target.value),
                            }))
                          }
                          placeholder="01310-100"
                          maxLength={9}
                          className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white font-mono"
                        />
                        <button
                          type="button"
                          onClick={handleLookupInPersonCep}
                          disabled={isFetchingCep}
                          className="px-2.5 py-2 bg-teal-700 hover:bg-teal-800 text-white rounded-xl shrink-0"
                          title="Buscar endereço pelo CEP"
                        >
                          {isFetchingCep ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Search className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>
                  </div>

                  {cepFeedback && (
                    <p className="text-[11px] text-teal-700 dark:text-teal-400 font-medium">
                      {cepFeedback}
                    </p>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                    <div className="sm:col-span-3">
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Logradouro (Rua / Avenida)
                      </label>
                      <input
                        type="text"
                        value={inPersonLocation.street || ''}
                        onChange={e =>
                          setInPersonLocation(prev => ({ ...prev, street: e.target.value }))
                        }
                        placeholder="Av. Paulista"
                        className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Número
                      </label>
                      <input
                        type="text"
                        value={inPersonLocation.number || ''}
                        onChange={e =>
                          setInPersonLocation(prev => ({ ...prev, number: e.target.value }))
                        }
                        placeholder="1578"
                        className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Complemento
                      </label>
                      <input
                        type="text"
                        value={inPersonLocation.complement || ''}
                        onChange={e =>
                          setInPersonLocation(prev => ({ ...prev, complement: e.target.value }))
                        }
                        placeholder="Sala 42"
                        className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Bairro
                      </label>
                      <input
                        type="text"
                        value={inPersonLocation.neighborhood || ''}
                        onChange={e =>
                          setInPersonLocation(prev => ({ ...prev, neighborhood: e.target.value }))
                        }
                        placeholder="Bela Vista"
                        className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Cidade
                      </label>
                      <input
                        type="text"
                        value={inPersonLocation.city || ''}
                        onChange={e =>
                          setInPersonLocation(prev => ({ ...prev, city: e.target.value }))
                        }
                        placeholder="São Paulo"
                        className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        UF
                      </label>
                      <input
                        type="text"
                        maxLength={2}
                        value={inPersonLocation.state || ''}
                        onChange={e =>
                          setInPersonLocation(prev => ({
                            ...prev,
                            state: e.target.value.toUpperCase(),
                          }))
                        }
                        placeholder="SP"
                        className="w-full px-3 py-2 text-xs text-center uppercase bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Acessibilidade & Estacionamento
                      </label>
                      <input
                        type="text"
                        value={inPersonLocation.accessibilityNotes || ''}
                        onChange={e =>
                          setInPersonLocation(prev => ({
                            ...prev,
                            accessibilityNotes: e.target.value,
                          }))
                        }
                        placeholder="Ex: Elevador acessível, convênio com estacionamento..."
                        className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Instruções de Chegada
                      </label>
                      <input
                        type="text"
                        value={inPersonLocation.arrivalInstructions || ''}
                        onChange={e =>
                          setInPersonLocation(prev => ({
                            ...prev,
                            arrivalInstructions: e.target.value,
                          }))
                        }
                        placeholder="Ex: Identificar-se na portaria e aguardar na sala 42."
                        className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: SEGURANÇA & PRIVACIDADE */}
        {activeTab === 'security' && (
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 space-y-6 shadow-xs transition-colors">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Shield className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                Segurança dos Dados, LGPD & Sigilo Ético
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Saiba como a plataforma Digital Fisio protege suas informações sensíveis e registros clínicos.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2">
                <div className="flex items-center gap-2 text-slate-900 dark:text-white font-bold text-xs">
                  <Lock className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                  <span>Criptografia de Dados em Repouso</span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                  Prontuários eletrônicos, fichas de avaliação física e diários de recuperação são armazenados com segurança e chaves de acesso estritamente restritas ao profissional e ao paciente correspondente.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2">
                <div className="flex items-center gap-2 text-slate-900 dark:text-white font-bold text-xs">
                  <Shield className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span>Diretrizes COFFITO / CFN / CONFEF / CFFa & LGPD</span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                  Conformidade rigorosa com as normas éticas dos conselhos de saúde e movimento e com a Lei Geral de Proteção de Dados (Art. 11 - Dados Sensíveis de Saúde).
                </p>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-teal-50/70 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-teal-950 dark:text-teal-200">
                  Status da Conta & Autenticação
                </span>
                <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800">
                  Ativa & Segura
                </span>
              </div>
              <p className="text-xs text-teal-900/80 dark:text-teal-300/80">
                Identificador único de usuário: <code className="font-mono text-[11px] bg-white dark:bg-slate-900 px-1.5 py-0.5 rounded border border-teal-200 dark:border-teal-800">{user.id}</code>
              </p>
              {firebaseUser && (
                <p className="text-[11px] text-teal-800 dark:text-teal-300">
                  Provedor de autenticação: <strong>Google Firebase Auth ({firebaseUser.providerData[0]?.providerId || 'password'})</strong>
                </p>
              )}
            </div>
          </div>
        )}

        {/* Floating / Sticky Save Action Bar */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-md flex items-center justify-between gap-4 sticky bottom-4 z-30">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <CheckCircle2 className="w-4 h-4 text-slate-400" />
            <span className="hidden sm:inline">
              Suas alterações são salvas diretamente e ficam ativas imediatamente no Digital Fisio.
            </span>
            <span className="sm:hidden">
              Salvar alterações no seu perfil.
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onBack}
              className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors"
            >
              Cancelar
            </button>

            <button
              type="submit"
              disabled={saveLoading}
              className="flex items-center gap-2 px-6 py-2.5 text-xs font-bold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-xl shadow-xs transition-colors shrink-0"
            >
              <Save className="w-4 h-4" />
              <span>{saveLoading ? 'Salvando...' : 'Salvar Alterações'}</span>
            </button>
          </div>
        </div>
        </form>
      )}

      {/* Interactive In-App Camera Modal */}
      <CameraCaptureModal
        isOpen={isCameraModalOpen}
        onClose={() => {
          setIsCameraModalOpen(false);
          setCameraTarget('avatar');
        }}
        onCapture={handlePhotoCaptured}
      />
    </div>
  );
};
