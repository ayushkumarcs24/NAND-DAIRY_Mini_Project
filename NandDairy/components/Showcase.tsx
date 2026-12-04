import React from 'react';
import { Image, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

// The picture half of the sign-in page.
// Photo: free to use under the Unsplash License, loaded from Unsplash's image server.
const PHOTO = 'https://images.unsplash.com/photo-1550583724-b2692b85b150?w=1400&q=80&auto=format&fit=crop';
export const PANEL = '#0D1117';

const web = (style: object) => style as any;

export default function Showcase() {
  const { width, height } = useWindowDimensions();
  const size = Math.min(52, Math.max(34, width * 0.036));
  return (
    <View style={st.panel}>
      <View style={[st.photo, { height: height * 0.6 }]}>
        <Image source={{ uri: PHOTO }} style={{ width: '100%', height: '100%' }} resizeMode="cover" accessibilityLabel="Milk being poured into a glass" />
        {/* blends the top of the photo into the panel */}
        <View style={[StyleSheet.absoluteFill, { top: -2 }, web({ backgroundImage: `linear-gradient(180deg, ${PANEL} 0%, ${PANEL} 3%, rgba(13,17,23,0.4) 30%, rgba(13,17,23,0) 60%, rgba(13,17,23,0.45) 100%)` })]} />
      </View>

      <Text style={st.tagline}>Milk collection, quality testing and orders for Nand Dairy, Samastipur.</Text>

      <View style={[st.hero, { top: height * 0.1 }]}>
        <View style={[st.ring, { width: 300, height: 300, borderRadius: 150 }]} />
        <View style={[st.ring, { width: 210, height: 210, borderRadius: 105 }]} />
        <Text style={[st.headline, { fontSize: size, lineHeight: size * 1.04 }]}>{'Manage\nyour dairy'}</Text>
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  panel: { flex: 1.1, backgroundColor: PANEL, overflow: 'hidden', marginRight: -44 },
  photo: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  tagline: { color: 'rgba(255,255,255,0.75)', fontSize: 13, textAlign: 'center', paddingHorizontal: 60, paddingTop: 32, paddingRight: 100 },
  hero: { position: 'absolute', left: 0, right: 44, height: 300, alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', borderWidth: 1, borderColor: 'rgba(255,255,255,0.09)' },
  headline: { color: '#fff', fontWeight: '500', textAlign: 'center', letterSpacing: -1.5 },
});
