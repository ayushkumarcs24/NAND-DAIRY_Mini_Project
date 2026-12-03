import React from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Slot, usePathname, useRouter } from 'expo-router';
import { useAuth } from '../context/AuthContext';
import { C, R } from '../constants/Theme';
import { useWide } from './ui';
import { LogOut, LucideIcon } from './icons';

export type NavItem = { href: string; label: string; icon: LucideIcon; group?: string };

// Side menu on a computer, bottom menu on a phone.
export default function Shell({ role, items }: { role: string; items: NavItem[] }) {
  const wide = useWide();
  const { user, signOut } = useAuth();
  const router = useRouter();
  const path = usePathname();

  const link = (it: NavItem) => {
    const on = path === (it.href.replace(/\/\([^)]+\)/, '') || '/');
    const color = on ? C.primary : C.muted;
    return (
      <Pressable key={it.href} onPress={() => router.replace(it.href as any)} accessibilityRole="link"
        style={(state: any) => wide
          ? [st.sideLink, state.hovered && { backgroundColor: C.soft }, on && { backgroundColor: C.primarySoft }]
          : st.tab}>
        <it.icon size={wide ? 17 : 20} color={color} />
        <Text style={{ color: on ? C.primary : C.body, fontSize: wide ? 14 : 11, fontWeight: on ? '600' : '500' }}>{it.label}</Text>
      </Pressable>
    );
  };

  const brand = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1 }}>
      <Image source={require('../assets/images/nand-dairy-logo.png')} style={st.logo} />
      <View style={{ flexShrink: 1 }}>
        <Text style={st.brand}>Nand Dairy</Text>
        <Text style={st.role}>{role}</Text>
      </View>
    </View>
  );

  const out = (
    <Pressable onPress={signOut} accessibilityRole="button" accessibilityLabel="Sign out" style={st.out}>
      <LogOut size={16} color={C.body} />
      <Text style={{ color: C.body, fontWeight: '500', fontSize: 13 }}>Sign out</Text>
    </Pressable>
  );

  return (
    <View style={{ flex: 1, flexDirection: wide ? 'row' : 'column', backgroundColor: C.bg }}>
      {wide ? (
        <View style={st.side}>
          <View style={st.sideHead}>{brand}</View>
          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 12, gap: 2 }}>
            {items.map((it, i) => (
              <React.Fragment key={it.href}>
                {!!it.group && it.group !== items[i - 1]?.group && <Text style={st.group}>{it.group}</Text>}
                {link(it)}
              </React.Fragment>
            ))}
          </ScrollView>
          <View style={st.sideFoot}>
            <Text style={st.user} numberOfLines={1}>{user?.name}</Text>
            {out}
          </View>
        </View>
      ) : (
        <View style={st.top}>{brand}{out}</View>
      )}
      <View style={{ flex: 1, minWidth: 0, minHeight: 0 }}><Slot /></View>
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
  side: { width: 232, backgroundColor: C.white, borderRightWidth: 1, borderRightColor: C.border },
  sideHead: { height: 64, justifyContent: 'center', paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: C.border },
  sideLink: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 10, height: 36, borderRadius: R.control },
  group: { fontSize: 12, color: C.faint, fontWeight: '500', paddingHorizontal: 10, paddingTop: 14, paddingBottom: 4 },
  sideFoot: { padding: 12, gap: 8, borderTopWidth: 1, borderTopColor: C.border },
  logo: { width: 34, height: 34, borderRadius: 17, borderWidth: 1, borderColor: C.border, backgroundColor: '#fff' },
  brand: { fontSize: 15, fontWeight: '600', color: C.text },
  role: { fontSize: 12, color: C.muted },
  user: { color: C.body, fontSize: 13, paddingHorizontal: 2 },
  out: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderWidth: 1, borderColor: C.strong, borderRadius: R.control, paddingHorizontal: 12, height: 34 },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10, backgroundColor: C.white, paddingHorizontal: 16, height: 58, borderBottomWidth: 1, borderBottomColor: C.border },
  bottom: { backgroundColor: C.white, borderTopWidth: 1, borderTopColor: C.border },
  tab: { alignItems: 'center', gap: 3, paddingVertical: 8, paddingHorizontal: 10, minWidth: 68 },
});
