import React from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Slot, usePathname, useRouter } from 'expo-router';
import { useAuth } from '../context/AuthContext';
import { C, SERIF } from '../constants/Theme';
import { Icon, IconName, useWide } from './ui';

export type NavItem = { href: string; label: string; icon: IconName };

// Side menu on a computer, bottom menu on a phone.
export default function Shell({ role, items }: { role: string; items: NavItem[] }) {
  const wide = useWide();
  const { user, signOut } = useAuth();
  const router = useRouter();
  const path = usePathname();

  const link = (it: NavItem) => {
    const on = path === it.href.replace(/\/\([^)]+\)/, '');
    const color = wide ? (on ? C.primaryDark : '#F3DDE2') : (on ? C.primary : C.muted);
    return (
      <Pressable key={it.href} onPress={() => router.replace(it.href as any)} accessibilityRole="link"
        style={wide ? [st.sideLink, on && { backgroundColor: C.goldSoft }] : st.tab}>
        <Icon name={it.icon} size={20} color={color} />
        <Text style={{ color, fontSize: wide ? 14 : 11, fontWeight: on ? '700' : '500' }}>{it.label}</Text>
      </Pressable>
    );
  };

  const brand = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1 }}>
      <Image source={require('../assets/images/nand-dairy-logo.png')} style={st.logo} />
      <View style={{ flexShrink: 1 }}>
        <Text style={[st.brand, !wide && { color: C.text }]}>Nand Dairy</Text>
        <Text style={[st.role, !wide && { color: C.muted }]}>{role}</Text>
      </View>
    </View>
  );

  const out = (
    <Pressable onPress={signOut} accessibilityRole="button" style={[st.out, wide && { borderColor: 'rgba(255,255,255,0.25)' }]}>
      <Icon name="logout" size={16} color={wide ? '#fff' : C.primary} />
      <Text style={{ color: wide ? '#fff' : C.primary, fontWeight: '700', fontSize: 13 }}>Sign out</Text>
    </Pressable>
  );

  return (
    <View style={{ flex: 1, flexDirection: wide ? 'row' : 'column', backgroundColor: C.bg }}>
      {wide ? (
        <View style={st.side}>
          {brand}
          <View style={{ flex: 1, gap: 4, marginTop: 28 }}>{items.map(link)}</View>
          <Text style={st.user} numberOfLines={1}>{user?.name}</Text>
          {out}
        </View>
      ) : (
        <View style={st.top}>{brand}{out}</View>
      )}
      <View style={{ flex: 1 }}><Slot /></View>
      {!wide && items.length > 1 && (
        <View style={st.bottom}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ flexGrow: 1, justifyContent: 'space-around' }}>
            {items.map(link)}
          </ScrollView>
        </View>
      )}
    </View>
  );
}

const st = StyleSheet.create({
  side: { width: 232, backgroundColor: C.primaryDark, padding: 18 },
  sideLink: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, paddingVertical: 11, borderRadius: 10 },
  logo: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#fff' },
  brand: { fontFamily: SERIF, fontSize: 18, fontWeight: '700', color: '#fff' },
  role: { fontSize: 11, color: '#E7C27A', fontWeight: '600' },
  user: { color: '#F3DDE2', fontSize: 13, marginBottom: 8 },
  out: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderWidth: 1, borderColor: C.border, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10, backgroundColor: C.white, paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.border },
  bottom: { backgroundColor: C.white, borderTopWidth: 1, borderTopColor: C.border },
  tab: { alignItems: 'center', gap: 2, paddingVertical: 8, paddingHorizontal: 10, minWidth: 66 },
});
