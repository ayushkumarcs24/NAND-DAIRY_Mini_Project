import Shell from '../../components/Shell';
import { Truck } from '../../components/icons';

export default function MilkEntryLayout() {
  return <Shell role="Milk collection" items={[{ href: '/(milk-entry)', label: 'Collection', icon: Truck }]} />;
}
