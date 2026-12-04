import { Slot, usePathname, useRouter, useSegments } from 'expo-router';
import { useEffect, useRef } from 'react';
import { View, ActivityIndicator } from 'react-native';
import { AuthProvider, useAuth } from '../context/AuthContext';
import { ToastProvider } from '../components/ui';
import { C } from '../constants/Theme';
import { loadFonts } from '../utils/fonts';

loadFonts();

const HOME: Record<string, string> = {
  admin: '/(admin)/overview',
  'milk-entry': '/(milk-entry)',
  'fat-snf': '/(fat-snf)',
  report: '/(report)',
  distributor: '/(distributor)',
};

const InitialLayout = () => {
  const { userToken, userRole, isLoading } = useAuth();
  const segments = useSegments() as string[];
  const router = useRouter();
  const pathname = usePathname();
  const firstVisit = useRef(true);

  const signedIn = !!userToken && !!HOME[userRole];
  // Every role has its own folder; nobody is shown another role's pages.
  const allowed = signedIn ? segments[0] === `(${userRole})` : segments[0] === '(auth)';

  useEffect(() => {
    if (isLoading) return;
    // A visitor opening the site address gets the start page; signing out or opening a protected page gives sign-in.
    const arriving = firstVisit.current && pathname === '/';
    firstVisit.current = false;
    if (allowed) return;
    router.replace((signedIn ? HOME[userRole] : arriving ? '/(auth)/welcome' : '/(auth)/login') as any);
  }, [isLoading, allowed, signedIn, userRole, segments.join('/')]);

  if (isLoading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: C.bg }}>
        <ActivityIndicator size="large" color={C.primary} />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Slot />
      {!allowed && <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: C.bg }} />}
    </View>
  );
};

export default function RootLayout() {
  return (
    <AuthProvider>
      <ToastProvider>
        <InitialLayout />
      </ToastProvider>
    </AuthProvider>
  );
}
