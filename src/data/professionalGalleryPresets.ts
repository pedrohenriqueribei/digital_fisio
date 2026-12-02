import clinicArmchairsImg from '../assets/images/clinic_therapy_armchairs_1795294982045.jpg';
import clinicReceptionImg from '../assets/images/clinic_reception_lounge_1795294983100.jpg';
import clinicTelehealthImg from '../assets/images/clinic_telehealth_studio_1795294982620.jpg';
import clinicBookshelfImg from '../assets/images/clinic_bookshelf_counseling_1795294982760.jpg';
import clinicHeroImg from '../assets/images/hero_psychology_clinic_1792608795226.jpg';
import { ProfileGalleryPhoto } from '../types';

export interface StudioGalleryPreset {
  id: string;
  url: string;
  caption: string;
  category: NonNullable<ProfileGalleryPhoto['category']>;
}

export const PROFESSIONAL_GALLERY_PRESETS: StudioGalleryPreset[] = [
  {
    id: 'preset_consultorio_principal',
    url: clinicArmchairsImg,
    caption: 'Sala de Atendimento & Avaliação Clínica',
    category: 'consultorio',
  },
  {
    id: 'preset_recepcao',
    url: clinicReceptionImg,
    caption: 'Sala de Espera & Recepção Acolhedora',
    category: 'recepcao',
  },
  {
    id: 'preset_teleconsulta',
    url: clinicTelehealthImg,
    caption: 'Estúdio para Teleconsultoria & Prescrição Online',
    category: 'teleconsulta',
  },
  {
    id: 'preset_biblioteca',
    url: clinicBookshelfImg,
    caption: 'Acervo Científico & Planejamento Clínico',
    category: 'ambiente',
  },
  {
    id: 'preset_clinica_geral',
    url: clinicHeroImg,
    caption: 'Ambiente Integrado de Reabilitação & Movimento',
    category: 'consultorio',
  },
  {
    id: 'preset_atendimento_funcional',
    url: clinicArmchairsImg,
    caption: 'Espaço de Terapia Manual, Quiropraxia & Osteopatia',
    category: 'consultorio',
  },
  {
    id: 'preset_conexao_segura',
    url: clinicTelehealthImg,
    caption: 'Infraestrutura Digital Criptografada',
    category: 'teleconsulta',
  },
  {
    id: 'preset_acolhimento_lounge',
    url: clinicReceptionImg,
    caption: 'Área de Descanso & Hidratação',
    category: 'recepcao',
  },
  {
    id: 'preset_estudos_formacao',
    url: clinicBookshelfImg,
    caption: 'Referências em Biomecânica, Fisiologia & Nutrição',
    category: 'certificacao',
  },
];

export function buildNinePhotoGallery(
  customPhotos?: ProfileGalleryPhoto[],
  clinicUnitPhotos?: { id: string; url: string; label?: string; category?: string }[]
): Array<ProfileGalleryPhoto & { isPresetFallback?: boolean }> {
  const result: Array<ProfileGalleryPhoto & { isPresetFallback?: boolean }> = [];
  const usedUrls = new Set<string>();

  const normalizedCustom = [...(customPhotos || [])]
    .filter(p => Boolean(p?.url))
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

  for (const photo of normalizedCustom) {
    if (result.length >= 9) break;
    if (!usedUrls.has(photo.url)) {
      usedUrls.add(photo.url);
      result.push({
        ...photo,
        order: result.length,
        isPresetFallback: false,
      });
    }
  }

  if (clinicUnitPhotos && clinicUnitPhotos.length > 0 && result.length < 9) {
    for (const uPhoto of clinicUnitPhotos) {
      if (result.length >= 9) break;
      if (uPhoto?.url && !usedUrls.has(uPhoto.url)) {
        usedUrls.add(uPhoto.url);
        const mappedCat: ProfileGalleryPhoto['category'] =
          uPhoto.category === 'recepcao'
            ? 'recepcao'
            : uPhoto.category === 'consultorio'
            ? 'consultorio'
            : 'ambiente';
        result.push({
          id: `unit_${uPhoto.id}`,
          url: uPhoto.url,
          caption: uPhoto.label || 'Espaço da Unidade Clínica',
          category: mappedCat,
          order: result.length,
          isPresetFallback: false,
        });
      }
    }
  }

  let presetIdx = 0;
  while (result.length < 9 && presetIdx < PROFESSIONAL_GALLERY_PRESETS.length) {
    const preset = PROFESSIONAL_GALLERY_PRESETS[presetIdx];
    presetIdx += 1;
    result.push({
      id: `${preset.id}_${result.length}`,
      url: preset.url,
      caption: preset.caption,
      category: preset.category,
      order: result.length,
      isPresetFallback: true,
    });
  }

  return result.slice(0, 9);
}
