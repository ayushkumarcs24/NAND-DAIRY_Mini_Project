import Shell from '../../components/Shell';
import { Recycle, Truck } from '../../components/icons';

export default function MilkEntryLayout() {
  return <Shell role="Milk collection" items={[{ href: '/(milk-entry)', label: 'Collection', icon: Truck }, { href: '/(milk-entry)/milk-waste', label: 'Waste', icon: Recycle }]} />;
}
