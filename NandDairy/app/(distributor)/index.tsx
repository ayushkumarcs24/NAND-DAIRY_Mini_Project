import React, { useEffect, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import api from '../../services/api';
import { C, SERIF, shadow } from '../../constants/Theme';
import { Button, Card, Chips, Empty, Field, Icon, Loading, Page, Row, Sheet, s, useToast, useWide } from '../../components/ui';
import { useCart } from './_layout';
import { Product, categoriesOf, matches } from '../../utils/catalog';
import { errMsg, money } from '../../utils/format';

export default function Shop() {
  const toast = useToast();
  const wide = useWide();
  const { width } = useWindowDimensions();
  const [products, setProducts] = useState<Product[] | null>(null);
  const [cart, setCart] = useCart();
  const [category, setCategory] = useState('All');
  const [query, setQuery] = useState('');
  const [blocked, setBlocked] = useState(false);
  const [detail, setDetail] = useState<Product | null>(null);
  const [checkout, setCheckout] = useState(false);
  const [notes, setNotes] = useState('');
  const [placing, setPlacing] = useState(false);
  const [gridWidth, setGridWidth] = useState(0);

  useEffect(() => {
    api.get('/products').then(r => setProducts(r.data.filter((p: Product) => p.is_available)))
      .catch(() => { setProducts([]); toast('Could not load products', true); });
    api.get('/orders/pending-balance').then(r => setBlocked(r.data.blocked)).catch(() => {});
  }, []);

  const change = (id: number, by: number) => setCart(c => {
    const next = { ...c, [id]: Math.max(0, (c[id] || 0) + by) };
    if (!next[id]) delete next[id];
    return next;
  });

  const lines = (products || []).filter(p => cart[p.id]);
  const total = lines.reduce((a, p) => a + Number(p.price) * cart[p.id], 0);
  const packs = lines.reduce((a, p) => a + cart[p.id], 0);
  const list = (products || []).filter(p => matches(p, category, query));

  const place = async () => {
    setPlacing(true);
    try {
      await api.post('/orders', { items: lines.map(p => ({ product_id: p.id, quantity: cart[p.id] })), notes: notes || undefined });
      toast('Order placed'); setCart({}); setNotes(''); setCheckout(false);
    } catch (e) { toast(errMsg(e, 'Could not place the order'), true); } finally { setPlacing(false); }
  };

  const columns = Math.max(2, Math.floor((gridWidth || width) / 230));
  const cardWidth = gridWidth ? Math.floor((gridWidth - 12 * (columns - 1)) / columns) : 0;

  const stepper = (p: Product) => !cart[p.id]
    ? <Button small label="Add" icon="plus" disabled={blocked} onPress={() => change(p.id, 1)} />
    : (
      <View style={st.stepper}>
        <Pressable style={st.step} accessibilityLabel={`Remove one ${p.name}`} onPress={() => change(p.id, -1)}><Icon name="minus" size={18} color="#fff" /></Pressable>
        <Text style={{ fontWeight: '800', color: C.text }}>{cart[p.id]}</Text>
        <Pressable style={st.step} accessibilityLabel={`Add one ${p.name}`} onPress={() => change(p.id, 1)}><Icon name="plus" size={18} color="#fff" /></Pressable>
      </View>
    );

  return (
    <View style={{ flex: 1 }}>
      <Page title="Product catalogue" subtitle="Anmol dairy products by Nand Dairy. Prices are your distributor rate."
        action={packs > 0 ? <Button icon="cart" label={`Cart · ${money(total)}`} onPress={() => setCheckout(true)} /> : undefined}>
        {blocked && (
          <Card style={{ backgroundColor: C.warningSoft }}>
            <Text style={{ color: C.warning, fontWeight: '700' }}>You have an overdue payment. Clear it to place new orders.</Text>
          </Card>
        )}
        <Field value={query} onChangeText={setQuery} placeholder="Search products" />
        <Chips scroll value={category} onChange={setCategory} options={categoriesOf(products || [])} />
        {!products ? <Loading /> : !list.length ? <Card><Empty icon="package-variant" text="No products found." /></Card> : (
          <View style={st.grid} onLayout={e => setGridWidth(e.nativeEvent.layout.width)}>
            {cardWidth > 0 && list.map(p => (
              <View key={p.id} style={[st.card, { width: cardWidth }]}>
                <Pressable onPress={() => setDetail(p)} accessibilityLabel={`Details of ${p.name}`}>
                  {p.image_url
                    ? <Image source={{ uri: p.image_url }} style={{ width: cardWidth - 2, height: cardWidth - 2 }} />
                    : <View style={{ height: cardWidth - 2, backgroundColor: C.soft, alignItems: 'center', justifyContent: 'center' }}><Icon name="package-variant" size={40} color={C.faint} /></View>}
                </Pressable>
                <View style={{ padding: wide ? 14 : 10, gap: 6, flex: 1 }}>
                  <Text style={st.name}>{p.name}</Text>
                  <Row style={{ gap: 6, alignItems: 'baseline' }}>
                    <Text style={st.price}>{money(p.price)}</Text>
                    {!!p.mrp && <Text style={s.hint}>MRP {money(p.mrp)}</Text>}
                  </Row>
                  <View style={{ flex: 1 }} />
                  {stepper(p)}
                </View>
              </View>
            ))}
          </View>
        )}
      </Page>

      {packs > 0 && (
        <Pressable style={st.cartBar} onPress={() => setCheckout(true)} accessibilityRole="button">
          <Text style={st.cartText}>{packs} pack{packs > 1 ? 's' : ''} · {money(total)}</Text>
          <Text style={st.cartText}>View cart  ›</Text>
        </Pressable>
      )}

      <Sheet visible={!!detail} title={detail?.name || ''} onClose={() => setDetail(null)}>
        {detail && (
          <>
            <ScrollView horizontal contentContainerStyle={{ gap: 10 }}>
              {[detail.image_url, detail.image_back_url].filter(Boolean).map(u => (
                <Image key={u!} source={{ uri: u! }} style={{ width: 230, height: 230, borderRadius: 14 }} />
              ))}
            </ScrollView>
            <Text style={s.td}>Pack: {detail.unit} · Category: {detail.category || 'Other'}</Text>
            <Text style={st.price}>Distributor rate {money(detail.price)}</Text>
            {!!detail.mrp && <Text style={s.hint}>MRP {money(detail.mrp)} · margin {money(Number(detail.mrp) - Number(detail.price))} per pack</Text>}
            {!!detail.description && <Text style={s.td}>{detail.description}</Text>}
            {stepper(detail)}
          </>
        )}
      </Sheet>

      <Sheet visible={checkout} title="Your cart" onClose={() => setCheckout(false)}>
        {!lines.length && <Empty icon="cart-outline" text="Your cart is empty." />}
        {lines.map(p => (
          <Row key={p.id} style={{ flexWrap: 'nowrap' }}>
            <View style={{ flex: 1 }}>
              <Text style={[s.td, { fontWeight: '700' }]}>{p.name}</Text>
              <Text style={s.hint}>{money(Number(p.price) * cart[p.id])}</Text>
            </View>
            <View style={{ width: 120 }}>{stepper(p)}</View>
          </Row>
        ))}
        <Row style={{ justifyContent: 'space-between' }}>
          <Text style={s.cardTitle}>Total</Text>
          <Text style={s.statValue}>{money(total)}</Text>
        </Row>
        <Text style={s.hint}>Payment is due one day after you order.</Text>
        <Field value={notes} onChangeText={setNotes} placeholder="Note for the dairy (optional)" />
        <Button label="Place order" onPress={place} busy={placing} disabled={!lines.length || blocked} />
      </Sheet>
    </View>
  );
}

const st = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, width: '100%' },
  card: { backgroundColor: C.white, borderRadius: 16, borderWidth: 1, borderColor: C.border, overflow: 'hidden', ...shadow },
  name: { fontFamily: SERIF, fontSize: 15, fontWeight: '700', color: C.text },
  price: { fontSize: 18, fontWeight: '800', color: C.primary },
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: C.soft, borderRadius: 10, padding: 3 },
  step: { width: 30, height: 30, borderRadius: 8, backgroundColor: C.primary, alignItems: 'center', justifyContent: 'center' },
  cartBar: { position: 'absolute', left: 16, right: 16, bottom: 14, maxWidth: 520, alignSelf: 'center', flexDirection: 'row', justifyContent: 'space-between', backgroundColor: C.primary, borderRadius: 14, paddingHorizontal: 20, paddingVertical: 16, ...shadow },
  cartText: { color: '#fff', fontWeight: '800', fontSize: 15 },
});
