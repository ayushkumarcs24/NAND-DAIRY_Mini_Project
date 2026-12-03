import React, { useCallback, useEffect, useState } from 'react';
import { Image, Switch, Text, View } from 'react-native';
import api from '../../services/api';
import { C } from '../../constants/Theme';
import { Button, Card, Field, Loading, Page, Row, Sheet, Table, Tabs, s, useToast } from '../../components/ui';
import { Package, Pencil, Plus, Search } from '../../components/icons';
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
    <Page title="Products" subtitle={products ? `${products.length} products` : undefined}
      action={<Button icon={Plus} label="Add product" onPress={() => open()} />}>
      <Tabs value={category} onChange={setCategory} options={categoriesOf(products || [])} />
      <Field icon={Search} value={query} onChangeText={setQuery} placeholder="Search products" />
      {!products ? <Loading /> : (
        <Card flush>
          <Table rows={list} minWidth={680} empty="No products found." columns={[
            { title: 'Product', flex: 2.6, render: p => (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                {p.image_url
                  ? <Image source={{ uri: p.image_url }} style={{ width: 40, height: 40, borderRadius: 6 }} />
                  : <View style={{ width: 40, height: 40, borderRadius: 6, backgroundColor: C.soft, alignItems: 'center', justifyContent: 'center' }}><Package size={18} color={C.faint} /></View>}
                <Text style={s.strong}>{p.name}</Text>
              </View>
            ) },
            { title: 'Category', render: p => p.category || '–' },
            { title: 'Rate', flex: 0.7, right: true, render: p => money(p.price) },
            { title: 'MRP', flex: 0.7, right: true, render: p => p.mrp ? money(p.mrp) : '–' },
            { title: 'Available', flex: 0.7, right: true, render: p => (
              <Switch value={p.is_available} onValueChange={() => toggle(p)} accessibilityLabel={`${p.name} available`}
                {...({ activeThumbColor: '#fff' } as any)} trackColor={{ false: C.strong, true: C.primary }} thumbColor="#fff" />
            ) },
            { title: '', flex: 0.5, right: true, render: p => <Button small kind="secondary" icon={Pencil} a11y={`Edit ${p.name}`} onPress={() => open(p)} /> },
          ]} />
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
