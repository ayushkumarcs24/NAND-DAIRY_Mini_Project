import Shell from '../../components/Shell';

export default function AdminLayout() {
  return <Shell role="Admin" items={[
    { href: '/(admin)/overview', label: 'Overview', icon: 'view-dashboard' },
    { href: '/(admin)/forecast', label: 'Forecasts', icon: 'chart-timeline-variant' },
    { href: '/(admin)/sales', label: 'Sales', icon: 'chart-bar' },
    { href: '/(admin)/distributor-orders', label: 'Orders', icon: 'receipt' },
    { href: '/(admin)/products', label: 'Products', icon: 'package-variant' },
    { href: '/(admin)/vehicles', label: 'Vehicles', icon: 'truck' },
    { href: '/(admin)/samitis', label: 'Samitis', icon: 'home-group' },
    { href: '/(admin)/accountants', label: 'Staff', icon: 'account-group' },
  ]} />;
}
