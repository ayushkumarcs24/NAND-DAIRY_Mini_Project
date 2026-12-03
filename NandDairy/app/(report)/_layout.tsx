import Shell from '../../components/Shell';
import { Report } from '../../components/icons';

export default function ReportLayout() {
  return <Shell role="Reports" items={[{ href: '/(report)', label: 'Reports', icon: Report }]} />;
}
