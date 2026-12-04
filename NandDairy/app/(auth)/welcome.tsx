import React, { useRef, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useRouter } from 'expo-router';
import Head from 'expo-router/head';
import * as I from '../../components/icons';
import Pack, { PackKind } from '../../components/Pack';

// The first page visitors see. Each product has its own colour, like the dairy's packs.
// Photos are free to use under the Unsplash License and show how products look, not the actual packs.
// The Anmol label is drawn on top of each photo, and the packs are drawings (components/Pack).
const photo = (id: string, w: number) => `https://images.unsplash.com/photo-${id}?w=${w}&h=${w * 1.25}&fit=crop&q=80`;

type Product = {
  key: PackKind; hindi: string; name: string; size: string; mrp: number; about: string;
  colour: string; ink: string; photo: string;
  // Readable version of the colour for text on white, and text colour on an `ink` button
  deep: string; onInk: string;
  // Where the label sits on the photo, as fractions of the photo: centre, top and width
  label: { x: number; y: number; w: number };
};

const PRODUCTS: Product[] = [
  { key: 'milk', hindi: 'दूध', name: 'Standard Milk', size: '1 L', mrp: 68, colour: '#1F6B35', ink: '#FFFFFF', deep: '#1F6B35', onInk: '#1F6B35',
    about: 'Pasteurised standard milk, collected from village samitis morning and evening.',
    photo: '1576186726183-9bd8aa9fa6d9', label: { x: 0.498, y: 0.53, w: 0.27 } },
  { key: 'dahi', hindi: 'दही', name: 'Dahi', size: '1 kg', mrp: 125, colour: '#1D4E89', ink: '#FFFFFF', deep: '#1D4E89', onInk: '#1D4E89',
    about: 'Thick curd, set for the family table.',
    photo: '1571212515416-fef01fc43637', label: { x: 0.5, y: 0.66, w: 0.28 } },
  { key: 'paneer', hindi: 'पनीर', name: 'Paneer', size: '200 g', mrp: 92, colour: '#A3322C', ink: '#FFFFFF', deep: '#A3322C', onInk: '#A3322C',
    about: 'Soft fresh paneer for sabzi, paratha and tikka.',
    photo: '1661349008073-136bed6e6788', label: { x: 0.5, y: 0.67, w: 0.28 } },
  { key: 'ghee', hindi: 'घी', name: 'Ghee', size: '1 L', mrp: 700, colour: '#F2B21B', ink: '#2E2100', deep: '#835800', onInk: '#FFE9A8',
    about: 'Golden desi ghee for everyday cooking and festivals.',
    photo: '1601232265936-6da280cff563', label: { x: 0.41, y: 0.61, w: 0.26 } },
];

const STEPS = [
  { title: 'Morning collection', text: 'Vehicles bring in the morning milk from each village samiti.' },
  { title: 'Testing', text: 'Every lot is checked for fat and SNF, which decide the samiti’s rate.' },
  { title: 'Evening collection', text: 'The same villages send their evening milk.' },
  { title: 'Orders', text: 'Distributors order Anmol products and the dairy tracks payments.' },
];

const web = (style: object) => style as any;

const packOf = (x: Product, width: number, uid: string) => (
  <Pack kind={x.key} width={width} uid={`${uid}-${x.key}`} colour={x.colour} deep={x.deep}
    hindi={x.key === 'milk' ? 'स्टैंडर्ड दूध' : x.hindi} name={x.name} size={x.size} />
);

/** One label design for every product: colour band, अनमोल, ANMOL, product name and size. */
function Label({ p, width }: { p: Product; width: number }) {
  const u = width / 100;
  return (
    <View style={[st.label, { width, borderRadius: 12 * u }]}>
      <View style={{ alignSelf: 'stretch', height: 9 * u, backgroundColor: p.colour }} />
      <Text style={{ fontSize: 27 * u, lineHeight: 38 * u, fontWeight: '700', color: p.deep, marginTop: 5 * u }}>अनमोल</Text>
      <Text style={{ fontSize: 17 * u, lineHeight: 20 * u, fontWeight: '700', color: p.deep }}>Anmol</Text>
      <View style={{ width: 34 * u, height: Math.max(1, u), backgroundColor: p.colour, opacity: 0.4, marginVertical: 5 * u }} />
      <Text numberOfLines={1} style={{ fontSize: 10.5 * u, lineHeight: 15 * u, color: '#1B1B1B' }}>{p.hindi}  {p.name}</Text>
      <Text style={{ fontSize: 9 * u, lineHeight: 13 * u, color: '#55575C', marginBottom: 7 * u }}>{p.size}</Text>
    </View>
  );
}

/** A product photo with the label placed on it. `arch` gives the rounded doorway shape. */
function Shot({ p, width, arch }: { p: Product; width: number; arch?: boolean }) {
  // The large arch on the first screen has the pack beside it, so it needs no label of its own.
  const height = width * 1.25;
  const shape = arch ? { borderTopLeftRadius: width / 2, borderTopRightRadius: width / 2, borderBottomLeftRadius: 20, borderBottomRightRadius: 20 } : { borderRadius: 14 };
  return (
    <View style={[{ width, height, overflow: 'hidden', backgroundColor: '#E9E7E2' }, shape]}>
      <Image source={{ uri: photo(p.photo, 800) }} style={{ width, height }} resizeMode="cover" accessibilityLabel={`Anmol ${p.name}`} />
      {!arch && (
        <View style={{ position: 'absolute', left: width * (p.label.x - p.label.w / 2), top: height * p.label.y }}>
          <Label p={p} width={width * p.label.w} />
        </View>
      )}
    </View>
  );
}

export default function Welcome() {
  const router = useRouter();
  const { width, height } = useWindowDimensions();
  const wide = width >= 900;
  const [key, setKey] = useState<PackKind>(PRODUCTS[0].key);
  const p = PRODUCTS.find(x => x.key === key) ?? PRODUCTS[0];
  const scroll = useRef<ScrollView>(null);
  const places = useRef<Record<string, number>>({});
  const go = (to: string) => scroll.current?.scrollTo({ y: places.current[to] ?? 0, animated: true });
  const signIn = () => router.push('/(auth)/login' as any);

  const side = wide ? Math.max(32, width * 0.05) : 20;
  const heroHeight = Math.max(620, height);
  const short = wide && height < 800;
  const shot = wide ? Math.min((heroHeight - 140) * 0.8, width * 0.36) : Math.min((width - 40) / 1.2, 360);
  const word = wide ? Math.min(210, width * 0.145, heroHeight * 0.2) : Math.min(120, width * 0.27);
  const soft = p.ink === '#FFFFFF' ? 'rgba(255,255,255,0.16)' : 'rgba(46,33,0,0.12)';
  const fade = web({ transitionProperty: 'background-color', transitionDuration: '350ms' });

  const showcase = (
    <View style={{ paddingLeft: shot * 0.2, paddingBottom: 14 }}>
      <Shot p={p} width={shot} arch />
      <View style={[{ position: 'absolute', left: 0, bottom: 0 }, web({ filter: 'drop-shadow(0 14px 18px rgba(0,0,0,0.28))' })]}>
        {packOf(p, shot * 0.54, 'hero')}
      </View>
    </View>
  );
  const words = (
    <View>
      <Text accessibilityRole="header" style={{ fontSize: word, lineHeight: word * 1.18, fontWeight: '700', color: p.ink }}>Anmol</Text>
      <Text style={{ fontSize: word * (wide ? 0.27 : 0.34), lineHeight: word * 0.42, fontWeight: '500', color: p.ink }}>Dairy products from Samastipur</Text>
    </View>
  );
  const detail = (
    <View style={{ gap: short ? 8 : 14, maxWidth: 420 }}>
      <Text style={{ fontSize: wide ? 30 : 24, fontWeight: '600', color: p.ink }}>{p.name}</Text>
      <Text style={{ fontSize: 16, lineHeight: 25, color: p.ink }}>{p.about}</Text>
      <Text style={{ fontSize: 16, fontWeight: '600', color: p.ink }}>{p.size}, MRP ₹{p.mrp}</Text>
      <Pressable onPress={signIn} accessibilityRole="button" style={[st.cta, { backgroundColor: p.ink }]}>
        <Text style={{ color: p.onInk, fontSize: 15, fontWeight: '700' }}>Sign in to order</Text>
        <I.Right size={17} color={p.onInk} />
      </Pressable>
    </View>
  );
  const picker = (
    <View style={[st.picker, !wide && { alignSelf: 'stretch', justifyContent: 'space-between' }]}>
      {PRODUCTS.map(x => {
        const on = x.key === p.key;
        return (
          <Pressable key={x.key} onPress={() => setKey(x.key)} accessibilityRole="button" aria-pressed={on}
            accessibilityLabel={`Show ${x.name}`}
            style={[st.pick, { backgroundColor: on ? p.ink : soft }, wide ? { minWidth: 130 } : { flex: 1, paddingHorizontal: 4 }]}>
            <View style={[st.dot, { backgroundColor: x.colour, borderColor: on ? x.colour : p.ink }]} />
            <Text style={{ fontSize: 17, lineHeight: 24, fontWeight: '700', color: on ? p.onInk : p.ink }}>{x.key === 'milk' ? 'Milk' : x.name}</Text>
          </Pressable>
        );
      })}
    </View>
  );

  return (
    <ScrollView ref={scroll} style={{ flex: 1, backgroundColor: '#FFFFFF' }}>
      <Head><title>Anmol dairy, Samastipur</title></Head>

      <View style={[{ minHeight: heroHeight, backgroundColor: p.colour, paddingHorizontal: side, paddingBottom: 28 }, fade]}>
        <View style={st.header}>
          <View style={st.brandRow}>
            <Text style={[st.brand, { color: p.ink }]}>Anmol</Text>
            {wide && <Text style={{ color: p.ink, fontSize: 13 }}>by Nand Dairy</Text>}
          </View>
          <View style={st.brandRow}>
            {wide && [['products', 'Products'], ['day', 'A day at the dairy']].map(([to, label]) => (
              <Pressable key={to} onPress={() => go(to)} accessibilityRole="button" style={st.navItem}>
                <Text style={{ color: p.ink, fontSize: 14 }}>{label}</Text>
              </Pressable>
            ))}
            <Pressable onPress={signIn} accessibilityRole="button" style={[st.signIn, { borderColor: p.ink }]}>
              <Text style={{ color: p.ink, fontSize: 14, fontWeight: '600' }}>Sign in</Text>
            </Pressable>
          </View>
        </View>

        {wide ? (
          <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 40 }}>
            <View style={{ flex: 1, gap: short ? 16 : 28, justifyContent: 'center' }}>
              {words}
              {detail}
              {picker}
            </View>
            {showcase}
          </View>
        ) : (
          <View style={{ gap: 20 }}>
            {words}
            {picker}
            <View style={{ alignItems: 'center' }}>{showcase}</View>
            {detail}
          </View>
        )}
      </View>

      <View onLayout={e => { places.current.products = e.nativeEvent.layout.y; }} style={[st.section, { paddingHorizontal: side }]}>
        <Text accessibilityRole="header" style={st.h2}>Our products</Text>
        <View style={st.shelf}>
          {PRODUCTS.map(x => {
            const w = wide ? (Math.min(width, 1320) - side * 2 - 72) / 4 : (width - side * 2 - 14) / 2;
            return (
              <View key={x.key} style={{ width: w }}>
                <View style={{ alignItems: 'center', backgroundColor: `${x.colour}1F`, borderTopLeftRadius: 14, borderTopRightRadius: 14, paddingTop: 18, paddingBottom: 4 }}>
                  {packOf(x, Math.min(w - 16, 230), 'shelf')}
                </View>
                <View style={{ height: 10, backgroundColor: x.colour }} />
                <View style={{ paddingTop: 12, gap: 2 }}>
                  <Text style={st.productName}>{x.name}</Text>
                  <Text style={st.muted}>{x.size}, MRP ₹{x.mrp}</Text>
                </View>
              </View>
            );
          })}
        </View>
      </View>

      <View style={[st.section, { paddingHorizontal: side, paddingTop: 0 }]}>
        <Text accessibilityRole="header" style={st.h2}>On your table</Text>
        <View style={st.shelf}>
          {PRODUCTS.map((x, i) => {
            const w = wide ? (Math.min(width, 1320) - side * 2 - 72) / 4 : (width - side * 2 - 14) / 2;
            return (
              <View key={x.key} style={{ width: w, marginTop: wide && i % 2 ? 48 : 0 }}>
                <Shot p={x} width={w} />
              </View>
            );
          })}
        </View>
        <Text style={[st.muted, { fontSize: 12 }]}>Packs and pictures are for illustration. Actual packs may look different.</Text>
      </View>

      <View onLayout={e => { places.current.day = e.nativeEvent.layout.y; }} style={{ backgroundColor: '#F4F6F3' }}>
        <View style={[st.section, { paddingHorizontal: side }]}>
          <Text accessibilityRole="header" style={st.h2}>A day at the dairy</Text>
          <View style={{ flexDirection: wide ? 'row' : 'column', gap: wide ? 0 : 24 }}>
            {STEPS.map((s, i) => (
              <View key={s.title} style={wide ? { flex: 1, paddingRight: 28 } : { paddingLeft: 18, borderLeftWidth: 3, borderLeftColor: PRODUCTS[i].colour }}>
                {wide && <View style={{ height: 6, backgroundColor: PRODUCTS[i].colour, marginRight: -28, marginBottom: 20 }} />}
                <Text style={st.productName}>{s.title}</Text>
                <Text style={[st.muted, { lineHeight: 21, marginTop: 6 }]}>{s.text}</Text>
              </View>
            ))}
          </View>
        </View>
      </View>

      <View style={[st.footer, { paddingHorizontal: side }]}>
        <Text style={st.foot}>© {new Date().getFullYear()} Nand Dairy</Text>
        <Text style={st.foot}>Samastipur, Bihar</Text>
      </View>
    </ScrollView>
  );
}

const st = StyleSheet.create({
  header: { height: 88, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  brand: { fontSize: 22, fontWeight: '700' },
  navItem: { paddingHorizontal: 12, paddingVertical: 10 },
  signIn: { borderWidth: 1.5, borderRadius: 999, paddingHorizontal: 24, paddingVertical: 10, marginLeft: 6 },
  cta: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 999, paddingHorizontal: 26, paddingVertical: 14, marginTop: 6 },
  picker: { flexDirection: 'row', gap: 8 },
  pick: { borderRadius: 14, paddingVertical: 10, paddingHorizontal: 16, alignItems: 'center', gap: 2 },
  dot: { width: 14, height: 14, borderRadius: 7, borderWidth: 2 },
  label: { alignItems: 'center', backgroundColor: '#FFFFFF', overflow: 'hidden', boxShadow: '0 6px 18px rgba(0,0,0,0.22)' } as any,
  section: { paddingVertical: 64, gap: 32, width: '100%', maxWidth: 1320, alignSelf: 'center' },
  h2: { fontSize: 36, fontWeight: '600', color: '#17181C', letterSpacing: -1 },
  shelf: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 28 },
  productName: { fontSize: 17, fontWeight: '600', color: '#17181C' },
  muted: { fontSize: 14, color: '#5D6169' },
  footer: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 24, backgroundColor: '#17181C' },
  foot: { color: 'rgba(255,255,255,0.75)', fontSize: 12 },
});
