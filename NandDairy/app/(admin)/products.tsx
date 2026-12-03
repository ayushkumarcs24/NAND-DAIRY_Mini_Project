import React, { useCallback, useEffect, useState } from 'react';
import { Image, Switch, Text, View } from 'react-native';
import api from '../../services/api';
import { C } from '../../constants/Theme';
import { Button, Card, Chips, Empty, Field, Icon, Loading, Page, Row, Sheet, s, useToast } from '../../components/ui';
import { Product, categoriesOf, matches } from '../../utils/catalog';
import { errMsg, money } from '../../utils/format';

const blank = { name: '', category: '', unit: '', price: '', mrp: '', description: '' };

export default function AdminProducts() {
  const toast = useToast();
  const [products, setProducts] = useState<Product[] | null>(null);
  const [category, setCategory] = useState('All');
  const [query, setQuery] = useState('');
  const [edit, setEdit] = useState<number | 'new' | null>(null);
  const [form, setForm] = useState(blank);
  const [saving, setSaving] = useState(false);

  const load = useCallback(() => {
    api.get('/products').then(r => setProducts(r.data)).catch(() => { setProducts([]); toast('Could not load products', true); });
  }, []);
  useEffect(load, [load]);

  const open = (p?: Product) => {
    setEdit(p ? p.id : 'new');
    setForm(p ? { name: p.name, category: p.category || '', unit: p.unit, price: String(Number(p.price)),
      mrp: p.mrp ? String(Number(p.mrp)) : '', description: p.description || '' } : blank);
  };

  const save = async () => {
    if (!form.name.trim() || !(Number(form.price) > 0)) { toast('Enter a name and a rate', true); return; }
    setSaving(true);
    const body = { ...form, price: Number(form.price), mrp: Number(form.mrp) || null };
    try {
      if (edit === 'new') await api.post('/products', body);
      else await api.put(`/products/${edit}`, body);
      toast('Product saved'); setEdit(null); load();
    } catch (e) { toast(errMsg(e, 'Could not save'), true); } finally { setSaving(false); }
  };

  const toggle = async (p: Product) => {
    try {
      await api.patch(`/products/${p.id}/toggle`, { is_available: !p.is_available });
      setProducts(list => list!.map(x => x.id === p.id ? { ...x, is_available: !p.is_available } : x));
    } catch { toast('Could not update', true); }
  };

  const set = (k: keyof typeof blank) => (v: string) => setForm(f => ({ ...f, [k]: v }));
  const list = (products || []).filter(p => matches(p, category, query));

  return (
    <Page title="Products & rate chart" subtitle={products ? `${products.length} products` : undefined}
      action={<Button small icon="plus" label="Add product" onPress={() => open()} />}>
      <Field value={query} onChangeText={setQuery} placeholder="Search products" />
      <Chips scroll value={category} onChange={setCategory} options={categoriesOf(products || [])} />
      {!products ? <Loading /> : !list.length ? <Card><Empty text="No products found." /></Card> : (
        <Card>
          {list.map(p => (
            <View key={p.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: C.soft, opacity: p.is_available ? 1 : 0.55 }}>
              {p.image_url
                ? <Image source={{ uri: p.image_url }} style={{ width: 56, height: 56, borderRadius: 10 }} />
                : <View style={{ width: 56, height: 56, borderRadius: 10, backgroundColor: C.soft, alignItems: 'center', justifyContent: 'center' }}><Icon name="package-variant" size={24} color={C.faint} /></View>}
              <View style={{ flex: 1 }}>
                <Text style={[s.td, { fontWeight: '700', fontSize: 14 }]}>{p.name}</Text>
                <Text style={s.hint}>Rate {money(p.price)}{p.mrp ? ` · MRP ${money(p.mrp)}` : ''}</Text>
              </View>
              <Switch value={p.is_available} onValueChange={() => toggle(p)} accessibilityLabel={`${p.name} available`}
                trackColor={{ false: C.border, true: C.primarySoft }} {...({ activeThumbColor: C.primary } as any)} thumbColor={p.is_available ? C.primary : C.faint} />
              <Button small kind="ghost" label="Edit" onPress={() => open(p)} />
            </View>
          ))}
        </Card>
      )}

      <Sheet visible={edit !== null} title={edit === 'new' ? 'Add product' : 'Edit product'} onClose={() => setEdit(null)}>
        <Field label="Name" value={form.name} onChangeText={set('name')} />
        <Field label="Category" value={form.category} onChangeText={set('category')} placeholder="Milk, Dahi, Paneer, Ghee..." />
        <Field label="Pack size" value={form.unit} onChangeText={set('unit')} placeholder="1 L, 500 g..." />
        <Row style={{ flexWrap: 'nowrap' }}>
          <View style={{ flex: 1 }}><Field label="Distributor rate (₹)" value={form.price} onChangeText={set('price')} keyboardType="decimal-pad" /></View>
          <View style={{ flex: 1 }}><Field label="MRP (₹)" value={form.mrp} onChangeText={set('mrp')} keyboardType="decimal-pad" /></View>
        </Row>
        <Field label="Description (optional)" value={form.description} onChangeText={set('description')} />
        <Button label="Save product" onPress={save} busy={saving} />
      </Sheet>
    </Page>
  );
}
