import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useRouter } from 'expo-router';
import Svg, { Circle } from 'react-native-svg';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { Loading, useToast } from '../../components/ui';
import * as I from '../../components/icons';
import { addDays, fmtDate, money, num } from '../../utils/format';

// The admin's first screen. Every figure comes from the dairy's own records.
const DARK = '#17181C';
const BLUE = '#2F6FEB';
const ORANGE = '#EE7B52';
const GREY = '#F1F2F4';
const DAYS = 14;

const TABS = [
  { key: 'milk', label: 'Milk' },
  { key: 'payout', label: 'Samiti payout' },
  { key: 'fat', label: 'Fat' },
  { key: 'sales', label: 'Sales' },
] as const;
type Tab = typeof TABS[number]['key'];
type Day = { date: string; up: number; down?: number };

const rupees = (v: number) => money(Math.round(v));
const litres = (v: number) => `${num(v)} L`;
const short = (v: number) => (v >= 100000 ? `${(v / 100000).toFixed(1)}L` : v >= 1000 ? `${(v / 1000).toFixed(v >= 10000 ? 0 : 1)}k` : String(Math.round(v * 10) / 10));

async function series(tab: Tab, dates: string[]): Promise<Day[]> {
  if (tab === 'sales') {
    const { data } = await api.get('/sales?days=60');
    return dates.map(date => ({ date, up: data.byDay.find((d: any) => d.date === date)?.revenue ?? 0 }));
  }
  if (tab === 'milk') {
    const rows = await Promise.all(dates.map(date => api.get(`/milk-entries/today?date=${date}`)));
    return rows.map((r, i) => {
      const total = (shift: string) => r.data.filter((e: any) => e.shift === shift).reduce((a: number, e: any) => a + Number(e.milk_quantity_liters), 0);
      return { date: dates[i], up: total('morning'), down: total('evening') };
    });
  }
  const rows = await Promise.all(dates.map(date => api.get(`/reports/daily?date=${date}`)));
  return rows.map((r, i) => {
    if (tab === 'payout') return { date: dates[i], up: r.data.reduce((a: number, x: any) => a + Number(x.total_amount), 0) };
    // average fat across samitis, weighted by the litres each one sent
    const tested = r.data.filter((x: any) => x.avg_fat !== null);
    const milk = tested.reduce((a: number, x: any) => a + Number(x.total_milk), 0);
    return { date: dates[i], up: milk ? tested.reduce((a: number, x: any) => a + Number(x.avg_fat) * Number(x.total_milk), 0) / milk : 0 };
  });
}

/** Bars above the line (and below it for the evening shift). Tap or hover a day to read it. */
function Bars({ days, tab }: { days: Day[]; tab: Tab }) {
  const [at, setAt] = useState(days.length - 1);
  const [width, setWidth] = useState(0);
  const two = tab === 'milk';
  const max = Math.max(1, ...days.map(d => Math.max(d.up, d.down ?? 0)));
  const upH = two ? 104 : 200;
  const fmt = tab === 'milk' ? litres : tab === 'fat' ? (v: number) => `${v.toFixed(2)} %` : rupees;
  // Fewer bars on a narrow screen so each stays tappable
  const shown = width && width < 460 ? days.slice(-7) : days;
  const pick = Math.max(days.length - shown.length, Math.min(at, days.length - 1));
  const sel = days[pick];

  return (
    <View onLayout={e => setWidth(e.nativeEvent.layout.width)} style={{ gap: 10 }}>
      <View style={st.readout} accessibilityLiveRegion="polite">
        <Text style={st.readDate}>{fmtDate(sel.date)}</Text>
        <View style={st.legend}><View style={[st.key, { backgroundColor: BLUE }]} />
          <Text style={st.muted}>{two ? 'Morning' : TABS.find(t => t.key === tab)!.label}</Text><Text style={st.strong}>{fmt(sel.up)}</Text></View>
        {two && <View style={st.legend}><View style={[st.key, { backgroundColor: ORANGE }]} />
          <Text style={st.muted}>Evening</Text><Text style={st.strong}>{fmt(sel.down ?? 0)}</Text></View>}
      </View>
      <View style={{ flexDirection: 'row' }}>
        <View style={{ width: 38, height: two ? upH * 2 + 4 : upH, justifyContent: 'space-between' }}>
          <Text style={st.axis}>{short(max)}</Text>
          <Text style={st.axis}>0</Text>
          {two && <Text style={st.axis}>{short(max)}</Text>}
        </View>
        {shown.map(d => {
          const i = days.indexOf(d);
          const on = i === pick;
          const bar = (value: number, colour: string, below?: boolean) => (
            <View style={{ height: upH, justifyContent: below ? 'flex-start' : 'flex-end' }}>
              <View style={{
                height: value ? Math.max(6, (value / max) * upH) : 0, borderRadius: 7,
                backgroundColor: on ? colour : GREY,
                borderTopWidth: !on && !below ? 2 : 0, borderBottomWidth: !on && below ? 2 : 0, borderColor: colour,
              }} />
            </View>
          );
          return (
            <Pressable key={d.date} onPress={() => setAt(i)} onHoverIn={() => setAt(i)} accessibilityRole="button"
              accessibilityLabel={`${fmtDate(d.date)}: ${fmt(d.up + 0)}`}
              style={[st.column, on && { backgroundColor: '#F7F8F9' }]}>
              {bar(d.up, BLUE)}
              {two && <View style={{ marginTop: 4 }}>{bar(d.down ?? 0, ORANGE, true)}</View>}
              <Text numberOfLines={1} style={[st.axis, { textAlign: 'center', marginTop: 8 }, on && { color: DARK, fontWeight: '600' }]}>{Number(d.date.slice(8))}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function Ring({ part }: { part: number }) {
  const r = 24, around = 2 * Math.PI * r;
  return (
    <View style={{ width: 60, height: 60, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={60} height={60} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={30} cy={30} r={r} stroke="#33353B" strokeWidth={5} fill="none" />
        <Circle cx={30} cy={30} r={r} stroke={ORANGE} strokeWidth={5} fill="none" strokeLinecap="round" strokeDasharray={`${around * part} ${around}`} />
      </Svg>
      <Text style={{ color: '#fff', fontSize: 12, fontWeight: '600' }}>{Math.round(part * 100)}%</Text>
    </View>
  );
}

const Pill = ({ label, onPress, dark, icon: Icon }: { label: string; onPress: () => void; dark?: boolean; icon?: I.LucideIcon }) => (
  <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={[st.pill, dark && { backgroundColor: DARK, borderColor: DARK }]}>
    {Icon && <Icon size={15} color={dark ? '#fff' : DARK} />}
    <Text style={{ color: dark ? '#fff' : DARK, fontSize: 13, fontWeight: '500' }}>{label}</Text>
  </Pressable>
);

export default function Overview() {
  const router = useRouter();
  const toast = useToast();
  const { user } = useAuth();
  const { width } = useWindowDimensions();
  const [d, setD] = useState<any>(null);
  const [tab, setTab] = useState<Tab>('milk');
  const [charts, setCharts] = useState<Partial<Record<Tab, Day[]>>>({});

  useEffect(() => {
    Promise.all(['/reports/summary', '/samitis', '/vehicles', '/products', '/orders', '/users', '/sales?days=30'].map(u => api.get(u))
      .concat(api.get('/waste?days=30').catch(() => ({ data: null }) as any)))
      .then(([summary, samitis, vehicles, products, orders, users, sales, waste]) => setD({
        ...summary.data, samitis: samitis.data.length, vehicles: vehicles.data.length,
        products: products.data.length, orders: orders.data, users: users.data.length, sales: sales.data, waste: waste.data,
      }))
      .catch(() => toast('Could not load the overview', true));
  }, []);

  // Sales are shown up to today; collection figures up to the latest day with entries
  const end: string | undefined = d?.period.to;
  useEffect(() => {
    if (!end || charts[tab]) return;
    const last = tab === 'sales' ? d.sales.byDay[d.sales.byDay.length - 1]?.date ?? end : end;
    const dates = Array.from({ length: DAYS }, (_, i) => addDays(last, i - DAYS + 1));
    series(tab, dates)
      .then(days => setCharts(c => ({ ...c, [tab]: days })))
      .catch(() => toast('Could not load the chart', true));
  }, [end, tab]);

  if (!d) return <View style={{ flex: 1, backgroundColor: '#F5F6F8' }}><Loading /></View>;

  const go = (page: string) => router.replace(`/(admin)/${page}` as any);
  const unpaid = d.orders.filter((o: any) => o.status !== 'paid');
  const owed = unpaid.reduce((a: number, o: any) => a + Number(o.total_amount), 0);
  const paidShare = d.orders.length ? (d.orders.length - unpaid.length) / d.orders.length : 0;
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const two = width >= 1180;
  const side = width >= 900;

  const categories: { name: string; revenue: number }[] = d.sales.byCategory;
  const parts = [...categories.slice(0, 2), ...(categories.length > 2 ? [{ name: 'Others', revenue: categories.slice(2).reduce((a, c) => a + c.revenue, 0) }] : [])];
  const colours = [DARK, BLUE, ORANGE];

  const analytics = (
    <View style={st.card}>
      <Text accessibilityRole="header" style={st.title}>Dairy analytics</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={st.tabs} contentContainerStyle={{ gap: 24 }}>
        {TABS.map(t => (
          <Pressable key={t.key} onPress={() => setTab(t.key)} accessibilityRole="tab" accessibilityState={{ selected: tab === t.key }}
            style={[st.tab, tab === t.key && { borderBottomColor: DARK }]}>
            <Text style={{ fontSize: 14, color: tab === t.key ? DARK : '#9AA0A8', fontWeight: tab === t.key ? '600' : '400' }}>{t.label}</Text>
          </Pressable>
        ))}
      </ScrollView>
      <View style={{ minHeight: 270, justifyContent: 'center' }}>
        {charts[tab] ? <Bars key={tab} tab={tab} days={charts[tab]!} /> : <Loading />}
      </View>
    </View>
  );

  const samitis = (
    <View style={[st.card, two && { flex: 1 }]}>
      <View style={st.head}><Text style={st.title}>Top samitis</Text><Pill label="Add samiti" icon={I.Plus} onPress={() => go('samitis')} /></View>
      <Text style={st.muted}>{fmtDate(d.period.from, false)} to {fmtDate(d.period.to, false)}</Text>
      {d.leaderboard.map((r: any, i: number) => (
        <View key={r.code_4digit} style={st.line}>
          <View style={[st.avatar, { backgroundColor: ['#1F6B35', BLUE, DARK, ORANGE][i % 4] }]}>
            <Text style={{ color: '#fff', fontWeight: '600' }}>{r.samiti_name.charAt(0)}</Text>
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={st.strong} numberOfLines={1}>{r.samiti_name}</Text>
            <Text style={st.muted}>{litres(Number(r.total_milk))}</Text>
          </View>
          <Text style={st.strong}>{rupees(Number(r.total_amount))}</Text>
        </View>
      ))}
    </View>
  );

  const latest = (
    <View style={[st.card, two && { flex: 1 }]}>
      <View style={st.head}><Text style={st.title}>Recent orders</Text><Pill label="View" icon={I.Orders} onPress={() => go('distributor-orders')} /></View>
      {!d.orders.length && <Text style={st.muted}>No distributor orders yet.</Text>}
      {d.orders.slice(0, 4).map((o: any) => (
        <View key={o.id} style={st.line}>
          <View style={[st.avatar, { backgroundColor: GREY }]}><I.Cart size={16} color={DARK} /></View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={st.strong} numberOfLines={1}>{o.distributor_name}</Text>
            <Text style={st.muted}>Order #{o.id}, {fmtDate(o.created_at, false)}</Text>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={st.strong}>{rupees(Number(o.total_amount))}</Text>
            <Text style={{ fontSize: 12, color: o.status === 'paid' ? '#067647' : o.status === 'overdue' ? '#B42318' : '#B54708' }}>
              {o.status[0].toUpperCase() + o.status.slice(1)}
            </Text>
          </View>
        </View>
      ))}
    </View>
  );

  const week = (
    <View style={[st.card, { flexDirection: 'row', flexWrap: 'wrap', rowGap: 16 }]}>
      {[
        ['Milk this week', litres(Number(d.summary.total_milk))],
        ['Payable to samitis', rupees(Number(d.summary.total_payout))],
        ['Average fat / SNF', `${d.summary.avg_fat ?? '–'} / ${d.summary.avg_snf ?? '–'}`],
        ['Samitis', String(d.samitis)], ['Vehicles', String(d.vehicles)], ['Products', String(d.products)], ['User accounts', String(d.users)],
      ].map(([label, value], i) => (
        <View key={label} style={{ width: side ? '25%' : '50%', gap: 2 }}>
          <Text style={st.muted}>{label}</Text>
          <Text style={{ fontSize: i < 3 ? 24 : 20, fontWeight: '500', color: DARK }}>{value}</Text>
        </View>
      ))}
    </View>
  );

  const payments = (
    <Pressable onPress={() => go('distributor-orders')} accessibilityRole="button" accessibilityLabel="Order payments" style={[st.card, st.dark]}>
      <Ring part={paidShare} />
      <View style={{ flex: 1 }}>
        <Text style={{ color: '#fff', fontWeight: '600' }}>Orders paid</Text>
        <Text style={{ color: '#B9BDC5', fontSize: 13 }}>{unpaid.length ? `${rupees(owed)} still to collect` : 'Nothing to collect'}</Text>
      </View>
      <I.Right size={18} color="#fff" />
    </Pressable>
  );

  const waste = d.waste && (
    <View style={st.card}>
      <View style={st.head}><Text style={st.title}>Waste</Text><Pill label="Open" icon={I.Recycle} onPress={() => go('waste')} /></View>
      <View>
        <Text style={st.muted}>Lost in the last 30 days</Text>
        <Text style={st.big}>{rupees(d.waste.totals.lost)}</Text>
      </View>
      <Text style={[st.muted, { lineHeight: 20 }]}>
        {d.waste.byReason[0] ? `Biggest cause: ${d.waste.byReason[0].name.toLowerCase()}.` : 'Nothing recorded yet.'}
      </Text>
    </View>
  );

  const forecast = (
    <View style={[st.card, { backgroundColor: '#E9EBEE' }]}>
      <Text style={st.title}>Plan ahead</Text>
      <Text style={[st.muted, { lineHeight: 20 }]}>See predicted milk collection, price and product sales.</Text>
      <View style={{ flexDirection: 'row' }}><Pill dark label="Open forecasts" icon={I.Forecast} onPress={() => go('forecast')} /></View>
    </View>
  );

  const sales = (
    <View style={st.card}>
      <View style={st.head}><Text style={st.title}>Sales</Text><Pill label="Report" icon={I.BarChart} onPress={() => go('sales')} /></View>
      <View>
        <Text style={st.muted}>Orders in the last 30 days</Text>
        <Text style={st.big}>{rupees(d.sales.totals.revenue)}</Text>
      </View>
      {parts.length ? (
        <>
          <View style={{ flexDirection: 'row', gap: 3, height: 8 }}>
            {parts.map((p, i) => <View key={p.name} style={{ flex: Math.max(p.revenue, 1), backgroundColor: colours[i], borderRadius: 4 }} />)}
          </View>
          {parts.map((p, i) => (
            <View key={p.name} style={st.legend}>
              <View style={[st.key, { backgroundColor: colours[i] }]} />
              <Text style={[st.muted, { flex: 1 }]} numberOfLines={1}>{p.name}</Text>
              <Text style={st.strong}>{rupees(p.revenue)}</Text>
              <Text style={[st.muted, { width: 40, textAlign: 'right' }]}>{Math.round((p.revenue / d.sales.totals.revenue) * 100)}%</Text>
            </View>
          ))}
        </>
      ) : <Text style={st.muted}>No orders in this period.</Text>}
    </View>
  );

  return (
    <ScrollView style={{ flex: 1, backgroundColor: '#F5F6F8' }} contentContainerStyle={{ padding: side ? 28 : 14, gap: 18, width: '100%', maxWidth: 1360, alignSelf: 'center' }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 14 }}>
        <Text accessibilityRole="header" style={[st.hello, !side && { fontSize: 24 }]}>{greeting}, {user?.name?.split(' ')[0] ?? 'Admin'}</Text>
        <Pill dark label="All orders" icon={I.Orders} onPress={() => go('distributor-orders')} />
        <View style={{ flex: 1 }} />
        <Pill label="Add account" icon={I.UserPlus} onPress={() => go('accountants')} />
      </View>
      <View style={{ flexDirection: two ? 'row' : 'column', gap: 18, alignItems: two ? 'flex-start' : 'stretch' }}>
        <View style={[{ gap: 18 }, two && { flex: 1, minWidth: 0 }]}>
          {analytics}
          <View style={{ flexDirection: two ? 'row' : 'column', gap: 18, alignItems: 'stretch' }}>{samitis}{latest}</View>
          {week}
        </View>
        <View style={[{ gap: 18 }, two && { width: 320 }]}>{payments}{sales}{waste}{forecast}</View>
      </View>
    </ScrollView>
  );
}

const st = StyleSheet.create({
  hello: { fontSize: 32, fontWeight: '500', color: DARK, letterSpacing: -0.8 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 22, padding: 22, gap: 14 },
  dark: { backgroundColor: DARK, flexDirection: 'row', alignItems: 'center' },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  title: { fontSize: 18, fontWeight: '600', color: DARK },
  tabs: { flexGrow: 0, borderBottomWidth: 1, borderBottomColor: '#EEF0F3' },
  tab: { paddingBottom: 10, borderBottomWidth: 2, borderBottomColor: 'transparent' },
  readout: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 18 },
  readDate: { fontSize: 13, fontWeight: '600', color: DARK },
  legend: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  key: { width: 9, height: 9, borderRadius: 5 },
  column: { flex: 1, paddingHorizontal: 3, paddingVertical: 2, borderRadius: 9 },
  axis: { fontSize: 11, color: '#9AA0A8' },
  muted: { fontSize: 13, color: '#6B7079' },
  strong: { fontSize: 14, fontWeight: '600', color: DARK },
  big: { fontSize: 32, fontWeight: '500', color: DARK, letterSpacing: -0.8 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 7, height: 38, paddingHorizontal: 16, borderRadius: 999, borderWidth: 1, borderColor: '#E4E6EA', backgroundColor: '#fff' },
});
