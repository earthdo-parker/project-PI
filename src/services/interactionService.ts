import type { InteractionResultItem } from '../types/medicheck';

interface KnownRule {
  keywords: [string, string];
  summary: string;
  source: string;
}

const SIMULATED_RULES: KnownRule[] = [
  {
    keywords: ['ibuprofen', 'warfarin'],
    summary:
      'Kombinasi NSAID (seperti Ibuprofen) dengan antikoagulan (seperti Warfarin) dalam literatur umum dapat meningkatkan risiko perdarahan. Konsultasikan ke dokter atau apoteker sebelum digunakan bersamaan.',
    source: 'Referensi simulasi demo (bukan basis data klinis langsung)',
  },
  {
    keywords: ['ibuprofen', 'aspirin'],
    summary:
      'Penggunaan bersamaan dua obat golongan NSAID/salisilat berpotensi meningkatkan risiko iritasi lambung dan perdarahan saluran cerna. Perlu evaluasi tenaga kesehatan.',
    source: 'Referensi simulasi demo (bukan basis data klinis langsung)',
  },
  {
    keywords: ['omeprazole', 'clopidogrel'],
    summary:
      'Omeprazole dapat memengaruhi aktivasi Clopidogrel pada sebagian pasien menurut peringatan label umum. Diskusikan alternatif pelindung lambung dengan dokter.',
    source: 'Referensi simulasi demo (bukan basis data klinis langsung)',
  },
];

function normalize(name: string): string {
  return name.trim().toLowerCase();
}

/**
 * Clean abstraction for future trusted Drug Interaction API integration.
 * All returned records in this demo are strictly marked as simulated.
 */
export async function checkDrugInteractions(
  selectedDrugNames: string[],
): Promise<InteractionResultItem[]> {
  await new Promise((resolve) => setTimeout(resolve, 750));

  const results: InteractionResultItem[] = [];

  for (let i = 0; i < selectedDrugNames.length; i += 1) {
    for (let j = i + 1; j < selectedDrugNames.length; j += 1) {
      const a = selectedDrugNames[i];
      const b = selectedDrugNames[j];
      const na = normalize(a);
      const nb = normalize(b);

      const matched = SIMULATED_RULES.find(
        (rule) =>
          (na.includes(rule.keywords[0]) && nb.includes(rule.keywords[1])) ||
          (na.includes(rule.keywords[1]) && nb.includes(rule.keywords[0])),
      );

      if (matched) {
        results.push({
          id: `int-${i}-${j}`,
          pair: [a, b],
          category: 'potential_interaction',
          summary: matched.summary,
          source: matched.source,
          isSimulated: true,
        });
      } else if (na.length < 3 || nb.length < 3) {
        results.push({
          id: `int-${i}-${j}`,
          pair: [a, b],
          category: 'insufficient_info',
          summary:
            'Informasi nama atau kandungan aktif obat belum cukup spesifik untuk dilakukan pemeriksaan simulasi.',
          source: 'Simulasi demo',
          isSimulated: true,
        });
      } else {
        results.push({
          id: `int-${i}-${j}`,
          pair: [a, b],
          category: 'no_interaction_found',
          summary:
            'Tidak ditemukan interaksi pada data simulasi yang tersedia. Hal ini TIDAK menjamin kombinasi obat sepenuhnya aman — tetap konsultasikan dengan dokter atau apoteker.',
          source: 'Simulasi demo (data terbatas)',
          isSimulated: true,
        });
      }
    }
  }

  return results;
}
