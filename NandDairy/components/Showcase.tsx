import React from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Pack, { PackKind } from './Pack';

// The colour half of the sign-in page: the Anmol name and packs, as on the start page.
// The colour and the front pack follow the role chosen in the form.
const LOOK: Record<PackKind, { colour: string; deep: string; ink: string; hindi: string; label: string; name: string; size: string }> = {
  milk: { colour: '#1F6B35', deep: '#1F6B35', ink: '#FFFFFF', hindi: 'दूध', label: 'स्टैंडर्ड दूध', name: 'Standard Milk', size: '1 L' },
  dahi: { colour: '#1D4E89', deep: '#1D4E89', ink: '#FFFFFF', hindi: 'दही', label: 'दही', name: 'Dahi', size: '1 kg' },
  paneer: { colour: '#A3322C', deep: '#A3322C', ink: '#FFFFFF', hindi: 'पनीर', label: 'पनीर', name: 'Paneer', size: '200 g' },
  ghee: { colour: '#F2B21B', deep: '#835800', ink: '#2E2100', hindi: 'घी', label: 'घी', name: 'Ghee', size: '1 L' },
};
const ORDER: PackKind[] = ['milk', 'dahi', 'paneer', 'ghee'];
const ROLE_PACK: Record<string, PackKind> = { admin: 'milk', 'milk-entry': 'milk', 'fat-snf': 'ghee', report: 'paneer', distributor: 'dahi' };

export const lookFor = (role: string) => LOOK[ROLE_PACK[role] ?? 'milk'];

const web = (style: object) => style as any;
export const fade = web({ transitionProperty: 'background-color', transitionDuration: '350ms' });

function Packs({ role, width, uid }: { role: string; width: number; uid: string }) {
  const front = ROLE_PACK[role] ?? 'milk';
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center' }}>
      {ORDER.map(kind => {
        const l = LOOK[kind];
        const on = kind === front;
        return (
          <View key={kind} style={[{ marginHorizontal: -width * 0.03, zIndex: on ? 2 : 1 }, web({ filter: 'drop-shadow(0 12px 16px rgba(0,0,0,0.28))' })]}>
            <Pack kind={kind} uid={`${uid}-${kind}`} width={on ? width * 1.4 : width} colour={l.colour} deep={l.deep} hindi={l.label} name={l.name} size={l.size} />
          </View>
        );
      })}
    </View>
  );
}

export default function Showcase({ role }: { role: string }) {
  const { width, height } = useWindowDimensions();
  const l = lookFor(role);
  const word = Math.min(150, width * 0.1, height * 0.18);
  const pack = Math.min(width * 0.52 / 4.3, height * 0.34 / 1.9);
  return (
    <View style={[st.panel, { backgroundColor: l.colour }, fade]}>
      <View style={{ paddingHorizontal: 56, paddingTop: height * 0.08 }}>
        <Text style={{ fontSize: word, lineHeight: word * 1.2, fontWeight: '700', color: l.ink }}>Anmol</Text>
        <Text style={{ fontSize: Math.max(22, word * 0.27), fontWeight: '500', color: l.ink }}>Dairy products from Samastipur</Text>
        <Text style={{ fontSize: 15, color: l.ink, marginTop: 10 }}>Milk collection, quality testing and orders in one place.</Text>
      </View>
      <View style={{ flex: 1, justifyContent: 'flex-end', paddingBottom: height * 0.07 }}>
        <Packs role={role} width={pack} uid="signin" />
        <View style={{ height: 8, marginHorizontal: 40, marginTop: -6, borderRadius: 4, backgroundColor: l.ink, opacity: 0.22 }} />
      </View>
    </View>
  );
}

/** The same thing, shorter, above the form on a phone. */
export function ShowcaseBand({ role }: { role: string }) {
  const l = lookFor(role);
  return (
    <View style={[st.band, { backgroundColor: l.colour }, fade]}>
      <Text style={{ fontSize: 44, lineHeight: 56, fontWeight: '700', color: l.ink }}>Anmol</Text>
      <Packs role={role} width={38} uid="signin-band" />
    </View>
  );
}

const st = StyleSheet.create({
  panel: { flex: 1.1, overflow: 'hidden' },
  band: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 24, paddingVertical: 14 },
});
