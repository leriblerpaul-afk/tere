import type { Theme } from '@/data/tables';

export const EMOJI_THEME: Record<Theme, string> = { papiers: '🛂', reservations: '✈️', sante: '🩺', assurance: '🛟', argent: '💳', telephone: '📱', maison: '🏡', valise: '🧳' };

/** Un petit dessin par tâche du contenu de départ. Les tâches ajoutées à la main prennent celui de leur thème. */
const EMOJI_TACHE: Record<string, string> = {
  passeports: '🛂', esta: '🗽', permis: '🚗', copies: '🗂️', biosecurite: '🍯',
  vols: '✈️', 'vols-iles': '🛩️', hebergements: '🛖', baleines: '🐋', ferry: '⛴️', plongee: '🤿', voiture: '🛵', aeroport: '🚕', enregistrement: '🎫',
  medecin: '🩺', formulaire: '📄', ordonnances: '💊', pharmacie: '🩹',
  frais: '💳', plafonds: '📈', especes: '💶', forfait: '📶', 'hors-ligne': '🗺️', tere: '🌺', 'carte-assurance': '💳', rapatriement: '🛟', relais: '🪴', frigo: '🧺',
  'v-pharmacie': '🩹', 'v-solaire': '🧴', 'v-etanche': '🎒', 'v-batterie': '🔋', 'v-multiprise': '🔌', 'v-lampe': '🔦', 'v-papiers': '🛂', 'v-traitement': '💊', 'v-maillots': '🩱', 'v-lycra': '👕', 'v-legers': '👗', 'v-coupevent': '🧥', 'v-couvrante': '👖', 'v-eau': '🪸', 'v-soleil': '🕶️', 'v-masque': '🤿', 'v-gourde': '💧', 'v-chargeur': '🔌', 'v-baskets': '🥾', 'v-carnet': '📒',
  'd-heure': '🕐', 'd-papiers': '🛂', 'd-cabine': '🔋', 'd-peser': '⚖️', 'd-maison': '🏡', 'd-cles': '🔑',
  'r-plongee': '🤿', 'r-extras': '🧾', 'r-perles': '🦪', 'r-coquillages': '🐚', 'r-heure': '🕐', 'r-xpf': '🪙', 'r-chambre': '🛏️',
};

export const emojiDe = (t: { ref: string | null; theme: Theme }): string => EMOJI_TACHE[(t.ref ?? '').replace(/^tere-/, '').split(':')[0]] ?? EMOJI_THEME[t.theme];
