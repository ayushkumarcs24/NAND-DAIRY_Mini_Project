import Shell from '../../components/Shell';
import { Flask } from '../../components/icons';

export default function FatSnfLayout() {
  return <Shell role="Quality testing" items={[{ href: '/(fat-snf)', label: 'Testing', icon: Flask }]} />;
}
