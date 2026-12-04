import Shell from '../../components/Shell';
import { Flask, Recycle } from '../../components/icons';

export default function FatSnfLayout() {
  return <Shell role="Quality testing" items={[{ href: '/(fat-snf)', label: 'Testing', icon: Flask }, { href: '/(fat-snf)/test-waste', label: 'Waste', icon: Recycle }]} />;
}
