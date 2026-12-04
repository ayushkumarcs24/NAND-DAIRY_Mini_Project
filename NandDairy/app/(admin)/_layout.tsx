import Shell from '../../components/Shell';
import * as I from '../../components/icons';

export default function AdminLayout() {
  return <Shell role="Admin" items={[
    { href: '/(admin)/overview', label: 'Overview', icon: I.Overview },
    { href: '/(admin)/forecast', label: 'Forecasts', icon: I.Forecast, group: 'Insights' },
    { href: '/(admin)/planning', label: 'Stock plan', icon: I.Plan, group: 'Insights' },
    { href: '/(admin)/sales', label: 'Sales', icon: I.BarChart, group: 'Insights' },
    { href: '/(admin)/waste', label: 'Waste', icon: I.Recycle, group: 'Insights' },
    { href: '/(admin)/distributor-orders', label: 'Orders', icon: I.Orders, group: 'Operations' },
    { href: '/(admin)/products', label: 'Products', icon: I.Package, group: 'Operations' },
    { href: '/(admin)/vehicles', label: 'Vehicles', icon: I.Truck, group: 'Operations' },
    { href: '/(admin)/samitis', label: 'Samitis', icon: I.Samiti, group: 'Operations' },
    { href: '/(admin)/accountants', label: 'Staff', icon: I.Users, group: 'Access' },
  ]} />;
}
