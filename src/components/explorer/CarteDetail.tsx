import { EmptyState } from '@/components/ui/EmptyState';

import type { CarteDetailProps } from './types';

/** Android : pas de carte détaillée pour l'instant, la version web l'a. */
export function CarteDetail(_: CarteDetailProps) {
  return <EmptyState title="La carte détaillée est dans la version web" message="Ouvre Tere dans Chrome : tu y retrouveras le même voyage, avec les rues et les lieux." motif="fougere" />;
}
