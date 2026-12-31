import type { Lieu } from '@/domain/explorer';
import type { Item } from '@/data/tables';

export interface CarteDetailProps {
  ile: string;
  lieux: Lieu[];
  /** Aucun tri ni recherche en cours : la carte cache de loin ce qui est secondaire. */
  tout: boolean;
  /** Éléments du voyage déjà situés sur cette île. */
  gardes: Item[];
  choix: Lieu | null;
  onLieu: (id: string) => void;
  onGarde: (id: string) => void;
  /** Toucher un endroit vide. */
  onVide: () => void;
  /** Appui long : ajouter un lieu qui manque. */
  onPoser: (lat: number, lng: number) => void;
  onErreur: () => void;
}
