import { EmptyState } from '@/components/ui/EmptyState';
import { TabScreen } from '@/components/ui/Screen';

export default function Screen() {
  return (
    <TabScreen title="Budget">
      <EmptyState title="Bientôt ici" message="Cet onglet arrive dans un prochain lot." />
    </TabScreen>
  );
}
