import { useRouter } from 'expo-router';
import ForecastView from '../../components/ForecastView';

export default function ReportForecast() {
  const router = useRouter();
  return <ForecastView onBack={() => router.replace('/(report)')} />;
}
