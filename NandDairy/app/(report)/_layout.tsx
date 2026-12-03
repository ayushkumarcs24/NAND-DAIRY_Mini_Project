import Shell from '../../components/Shell';

export default function ReportLayout() {
  return <Shell role="Reports" items={[{ href: '/(report)', label: 'Reports', icon: 'file-chart' }]} />;
}
