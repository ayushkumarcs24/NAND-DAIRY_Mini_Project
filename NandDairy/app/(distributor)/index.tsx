import React, { useEffect, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import api from '../../services/api';
import { C, R } from '../../constants/Theme';
import { Button, Card, Empty, Field, Loading, Notice, Page, Row, Sheet, Tabs, s, useToast } from '../../components/ui';
import { Cart, Minus, Package, Plus, Search } from '../../components/icons';
import { useCart } from './_layout';
import { Product, categoriesOf, matches } from '../../utils/catalog';
import { errMsg, money } from '../../utils/format';

export default function Shop() {
  const toast = useToast();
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

  const columns = Math.max(2, Math.floor((gridWidth || width) / 220));
  const cardWidth = gridWidth ? Math.floor((gridWidth - 12 * (columns - 1)) / columns) : 0;

  const stepper = (p: Product) => !cart[p.id]
    ? <Button small kind="secondary" label="Add" a11y={`Add ${p.name}`} icon={Plus} disabled={blocked} onPress={() => change(p.id, 1)} />
    : (
      <View style={st.stepper}>
        <Pressable style={st.step} accessibilityRole="button" accessibilityLabel={`Remove one ${p.name}`} onPress={() => change(p.id, -1)}><Minus size={15} color={C.body} /></Pressable>
        <Text style={s.strong}>{cart[p.id]}</Text>
        <Pressable style={st.step} accessibilityRole="button" accessibilityLabel={`Add one ${p.name}`} onPress={() => change(p.id, 1)}><Plus size={15} color={C.body} /></Pressable>
      </View>
    );

  return (
    <Page title="Products" subtitle="Prices are your distributor rate."
      action={<Button icon={Cart} label={packs ? `Cart (${packs}) ${money(total)}` : 'Cart'} onPress={() => setCheckout(true)} />}>
      {blocked && <Notice text="You have an overdue payment. Clear it to place new orders." />}
      <Tabs value={category} onChange={setCategory} options={categoriesOf(products || [])} />
      <Field icon={Search} value={query} onChangeText={setQuery} placeholder="Search products" />
      {!products ? <Loading /> : !list.length ? <Card><Empty text="No products found." /></Card> : (
        <View style={st.grid} onLayout={e => setGridWidth(e.nativeEvent.layout.width)}>
          {cardWidth > 0 && list.map(p => (
            <View key={p.id} style={[st.card, { width: cardWidth }]}>
              <Pressable onPress={() => setDetail(p)} accessibilityRole="button" accessibilityLabel={`Details of ${p.name}`} style={st.photo}>
                {p.image_url
                  ? <Image source={{ uri: p.image_url }} style={{ width: cardWidth - 2, height: cardWidth - 2 }} />
                  : <View style={{ height: cardWidth - 2, alignItems: 'center', justifyContent: 'center' }}><Package size={32} color={C.faint} /></View>}
              </Pressable>
              <View style={{ padding: 12, gap: 8, flex: 1 }}>
                <Text style={[s.strong, { fontSize: 14 }]}>{p.name}</Text>
                <View style={{ flex: 1 }} />
                <Row style={{ gap: 6, alignItems: 'baseline' }}>
                  <Text style={st.price}>{money(p.price)}</Text>
                  {!!p.mrp && <Text style={s.hint}>MRP {money(p.mrp)}</Text>}
                </Row>
                {stepper(p)}
              </View>
            </View>
          ))}
        </View>
      )}

      <Sheet visible={!!detail} title={detail?.name || ''} onClose={() => setDetail(null)}>
        {detail && (
          <>
            <ScrollView horizontal contentContainerStyle={{ gap: 10 }}>
              {[detail.image_url, detail.image_back_url].filter(Boolean).map(u => (
                <Image key={u!} source={{ uri: u! }} style={{ width: 230, height: 230, borderRadius: R.control }} />
              ))}
            </ScrollView>
            <Text style={s.td}>{detail.category || 'Other'}, {detail.unit}</Text>
            <Text style={st.price}>{money(detail.price)}</Text>
            {!!detail.mrp && <Text style={s.hint}>MRP {money(detail.mrp)}, margin {money(Number(detail.mrp) - Number(detail.price))} per pack</Text>}
            {!!detail.description && <Text style={s.td}>{detail.description}</Text>}
            {stepper(detail)}
          </>
        )}
      </Sheet>

      <Sheet visible={checkout} title="Cart" onClose={() => setCheckout(false)}>
        {!lines.length ? <Empty text="Your cart is empty. Add products to place an order." /> : (
          <>
            {lines.map(p => (
              <Row key={p.id} style={{ flexWrap: 'nowrap' }}>
                <View style={{ flex: 1 }}>
                  <Text style={s.strong}>{p.name}</Text>
                  <Text style={s.hint}>{money(p.price)} × {cart[p.id]} = {money(Number(p.price) * cart[p.id])}</Text>
                </View>
                <View style={{ width: 110 }}>{stepper(p)}</View>
              </Row>
            ))}
            <Row style={{ justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: C.border, paddingTop: 12 }}>
              <Text style={s.cardTitle}>Total</Text>
              <Text style={s.statValue}>{money(total)}</Text>
            </Row>
            <Text style={s.hint}>Payment is due one day after you order.</Text>
            <Field value={notes} onChangeText={setNotes} placeholder="Note for the dairy (optional)" />
            <Button label="Place order" onPress={place} busy={placing} disabled={blocked} />
          </>
        )}
      </Sheet>
    </Page>
  );
}

const st = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, width: '100%' },
  card: { backgroundColor: C.white, borderRadius: R.card, borderWidth: 1, borderColor: C.border, overflow: 'hidden' },
  photo: { backgroundColor: C.soft, borderBottomWidth: 1, borderBottomColor: C.border },
  price: { fontSize: 17, fontWeight: '600', color: C.text },
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: 1, borderColor: C.strong, borderRadius: R.control, height: 32 },
  step: { width: 34, height: 30, alignItems: 'center', justifyContent: 'center' },
});
