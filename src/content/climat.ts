import type { Archipel } from './iles';

/** Un mois ordinaire : [mini °C, maxi °C, pluie mm, jours de pluie, mer °C]. */
export type Mois = [number, number, number, number, number | null];

export interface Station {
  nom: string;
  mois: Mois[];
}

const PAPEETE: Station = {
  nom: 'Papeete',
  mois: [[24, 31, 265, 16, 28], [24, 31, 235, 15, 29], [25, 32, 180, 13, 29], [24, 32, 115, 10, 29], [23, 31, 100, 11, 28], [22, 30, 70, 8, 27], [22, 29, 35, 8, 27], [22, 29, 40, 7, 26], [22, 29, 45, 8, 26], [23, 30, 95, 10, 27], [24, 31, 115, 12, 27], [24, 31, 255, 18, 28]],
};
const BORA_BORA: Station = {
  nom: 'Bora Bora',
  mois: [[25, 31, 250, 15, 29], [25, 31, 220, 14, 29], [25, 32, 150, 13, 29], [25, 31, 130, 12, 29], [25, 30, 190, 14, 28], [24, 30, 90, 9, 28], [23, 29, 120, 11, 27], [23, 29, 70, 8, 27], [23, 30, 90, 9, 27], [24, 30, 120, 11, 27], [24, 31, 190, 15, 28], [25, 31, 260, 15, 28]],
};
const ATUONA: Station = {
  nom: 'Atuona',
  mois: [[23.2, 31.3, 145, 13, 28], [23.5, 31.6, 110, 12, 28], [23.9, 31.7, 155, 14, 29], [23.9, 31.3, 150, 14, 29], [23.5, 30.7, 140, 14, 28], [23.2, 29.7, 145, 14, 28], [22.7, 29.2, 140, 16, 28], [22.5, 29.2, 125, 15, 27], [22.6, 29.7, 80, 12, 27], [22.5, 30.4, 90, 13, 27], [22.8, 30.9, 90, 12, 28], [23.1, 31.3, 70, 10, 28]],
};
const TAKAROA: Station = {
  nom: 'Takaroa',
  mois: [[25.7, 30.8, 205, 17, null], [25.8, 30.9, 185, 15, null], [26.3, 31.2, 145, 14, null], [26.4, 31.1, 110, 11, null], [26, 30.5, 110, 11, null], [25.5, 29.7, 85, 11, null], [24.9, 29.1, 70, 10, null], [24.6, 28.9, 60, 9, null], [24.6, 29.2, 85, 10, null], [25, 29.8, 135, 13, null], [25.3, 30.4, 180, 15, null], [25.5, 30.7, 230, 17, null]],
};
const TUBUAI: Station = {
  nom: 'Tubuai',
  mois: [[23.2, 28.2, 195, 13, 26.5], [23.5, 28.8, 190, 13, 27], [23.2, 28.8, 175, 13, 27], [22.2, 27.5, 165, 12, 26.5], [20.7, 26, 155, 12, 25.5], [19.3, 24.7, 120, 11, 24.5], [18.4, 24.1, 135, 11, 23.5], [18.4, 24, 135, 11, 23], [18.7, 24.3, 105, 10, 23.5], [19.5, 25, 115, 10, 23.5], [20.9, 26.2, 135, 10, 24.5], [22.2, 27.2, 200, 13, 25.5]],
};

/** Station la plus parlante par archipel. Pas de relevé trouvé pour les Gambier : l'app ne montre alors rien. */
export const STATIONS: Record<Archipel, Station | null> = {
  'Îles du Vent': PAPEETE,
  'Îles Sous-le-Vent': BORA_BORA,
  Tuamotu: TAKAROA,
  Marquises: ATUONA,
  Australes: TUBUAI,
  Gambier: null,
};
