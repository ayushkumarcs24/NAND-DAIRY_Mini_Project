import Shell from '../../components/Shell';

export default function MilkEntryLayout() {
  return <Shell role="Milk Collection" items={[{ href: '/(milk-entry)', label: 'Collection', icon: 'truck' }]} />;
}
