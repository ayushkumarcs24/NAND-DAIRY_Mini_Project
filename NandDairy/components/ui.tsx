import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, Modal, Pressable, ScrollView, StyleProp, StyleSheet, Text, TextInput,
  TextInputProps, View, ViewStyle, useWindowDimensions,
} from 'react-native';
import { C, R } from '../constants/Theme';
import * as I from './icons';
import { useAuth } from '../context/AuthContext';
import type { LucideIcon } from './icons';

export const useWide = () => useWindowDimensions().width >= 960;
const hover = (state: any) => !!state.hovered;   // web only

export function Page({ title, subtitle, action, children }: {
  title: string; subtitle?: string; action?: React.ReactNode; children: React.ReactNode;
}) {
  const wide = useWide();
  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.bg }} keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ padding: wide ? 28 : 16, paddingBottom: 96, alignItems: 'center' }}>
      <View style={{ width: '100%', maxWidth: 1160, gap: 16 }}>
        <View style={s.pageHead}>
          <View style={{ flexShrink: 1, gap: 2 }}>
            <Text accessibilityRole="header" style={s.title}>{title}</Text>
            {!!subtitle && <Text style={s.subtitle}>{subtitle}</Text>}
          </View>
          {action}
        </View>
        {children}
      </View>
    </ScrollView>
  );
}

export function Card({ title, description, right, children, style, flush }: {
  title?: string; description?: string; right?: React.ReactNode; children?: React.ReactNode;
  style?: StyleProp<ViewStyle>; flush?: boolean;
}) {
  return (
    <View style={[s.card, style]}>
      {(title || right) && (
        <View style={s.cardHead}>
          <View style={{ flexShrink: 1, gap: 2 }}>
            <Text style={s.cardTitle}>{title}</Text>
            {!!description && <Text style={s.hint}>{description}</Text>}
          </View>
          {right}
        </View>
      )}
      <View style={flush ? undefined : { paddingTop: 12, gap: 14 }}>{children}</View>
    </View>
  );
}

export const Row = ({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) =>
  <View style={[{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }, style]}>{children}</View>;

export function Button({ label, onPress, icon: Icon, kind = 'primary', busy, disabled, small, style, a11y }: {
  label?: string; onPress: () => void; icon?: LucideIcon; kind?: 'primary' | 'secondary' | 'ghost' | 'danger';
  busy?: boolean; disabled?: boolean; small?: boolean; style?: StyleProp<ViewStyle>; a11y?: string;
}) {
  const fg = kind === 'primary' ? '#fff' : kind === 'danger' ? C.danger : C.body;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={a11y || label} onPress={onPress} disabled={busy || disabled}
      style={state => [s.btn, small && s.btnSmall, !label && { width: small ? 32 : 40, paddingHorizontal: 0 },
        kind === 'primary' && { backgroundColor: C.primary, borderColor: C.primary },
        kind === 'secondary' && { borderColor: 'transparent', paddingHorizontal: label ? 6 : 0 },
        kind === 'danger' && { borderColor: 'transparent' },
        kind === 'ghost' && { borderColor: 'transparent' },
        hover(state) && (kind === 'primary' ? { opacity: 0.92 } : { backgroundColor: C.soft }),
        (busy || disabled) && { opacity: 0.5 }, style]}>
      {busy ? <ActivityIndicator color={fg} size="small" /> : (
        <>
          {Icon && <Icon size={16} color={fg} />}
          {!!label && <Text style={[s.btnText, { color: fg }]}>{label}</Text>}
        </>
      )}
    </Pressable>
  );
}

export function Field({ label, style, icon: Icon, ...props }: TextInputProps & { label?: string; icon?: LucideIcon }) {
  const [focus, setFocus] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      {!!label && <Text style={s.label}>{label}</Text>}
      <View style={[s.inputBox, focus && { borderBottomColor: C.primary }]}>
        {Icon && <Icon size={16} color={C.faint} />}
        <TextInput placeholderTextColor={C.faint} accessibilityLabel={label || props.placeholder} {...props}
          onFocus={() => setFocus(true)} onBlur={() => setFocus(false)} style={[s.input, style]} />
      </View>
    </View>
  );
}

type Option<T> = { value: T; label: string };

/* A joined row of choices, for two to four short options */
export function Segmented<T extends string | number>({ options, value, onChange }: {
  options: Option<T>[]; value: T; onChange: (v: T) => void;
}) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, maxWidth: '100%' }}>
      <View style={s.segment}>
        {options.map(o => {
          const on = o.value === value;
          return (
            <Pressable key={String(o.value)} onPress={() => onChange(o.value)} accessibilityRole="button"
              accessibilityState={{ selected: on }}
              style={[s.segmentItem, on && { borderBottomColor: C.primary }]}>
              <Text style={{ fontSize: 13, fontWeight: on ? '600' : '500', color: on ? C.primary : C.muted }}>{o.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </ScrollView>
  );
}

/* Underlined tabs, for switching between views or categories */
export function Tabs<T extends string>({ options, value, onChange }: {
  options: Option<T>[]; value: T; onChange: (v: T) => void;
}) {
  return (
    <View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 20 }}>
        {options.map(o => {
          const on = o.value === value;
          return (
            <Pressable key={o.value} onPress={() => onChange(o.value)} accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              style={{ paddingVertical: 10, borderBottomWidth: 2, borderBottomColor: on ? C.primary : 'transparent' }}>
              <Text style={{ fontSize: 14, fontWeight: on ? '600' : '500', color: on ? C.primary : C.muted }}>{o.label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

/* Drop-down list with a search box when the list is long */
export function Select<T extends string | number>({ label, options, value, onChange, placeholder = 'Select', width, pill }: {
  label?: string; options: Option<T>[]; value: T | null; onChange: (v: T) => void; placeholder?: string; width?: number; pill?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const current = options.find(o => o.value === value);
  const shown = options.filter(o => o.label.toLowerCase().includes(query.toLowerCase()));
  return (
    <View style={{ gap: 6, width, maxWidth: '100%' }}>
      {!!label && <Text style={s.label}>{label}</Text>}
      <Pressable onPress={() => { setQuery(''); setOpen(true); }} accessibilityRole="button"
        accessibilityLabel={`${label || placeholder}: ${current?.label || 'not chosen'}`}
        style={[s.inputBox, { justifyContent: 'space-between' },
          pill && { height: 48, borderWidth: 1, borderBottomWidth: 1, borderColor: '#E4E7EC', borderBottomColor: '#E4E7EC', borderRadius: 999, paddingHorizontal: 22 }]}>
        <Text numberOfLines={1} style={{ fontSize: 14, color: current ? C.text : C.faint, flexShrink: 1 }}>
          {pill && current ? `${placeholder}: ${current.label}` : current?.label || placeholder}
        </Text>
        <I.Down size={16} color={C.muted} />
      </Pressable>
      <Sheet visible={open} title={label || placeholder} onClose={() => setOpen(false)}>
        {options.length > 7 && <Field icon={I.Search} placeholder="Search" value={query} onChangeText={setQuery} autoFocus />}
        <View>
          {shown.map(o => (
            <Pressable key={String(o.value)} accessibilityRole="button" onPress={() => { onChange(o.value); setOpen(false); }}
              style={state => [s.option, hover(state) && { backgroundColor: C.soft }]}>
              <Text style={{ fontSize: 14, color: C.text, flexShrink: 1 }}>{o.label}</Text>
              {o.value === value && <I.Check size={16} color={C.primary} />}
            </Pressable>
          ))}
          {!shown.length && <Text style={[s.hint, { padding: 10 }]}>Nothing found.</Text>}
        </View>
      </Sheet>
    </View>
  );
}

/* Key figures in one bordered strip */
export function Stats({ items }: { items: { label: string; value: string; hint?: string }[] }) {
  return (
    <View style={s.stats}>
      {items.map(it => (
        <View key={it.label} style={s.stat}>
          <Text style={s.hint}>{it.label}</Text>
          <Text style={s.statValue} numberOfLines={1} adjustsFontSizeToFit>{it.value}</Text>
          {!!it.hint && <Text style={s.hint}>{it.hint}</Text>}
        </View>
      ))}
    </View>
  );
}

const BADGE = {
  success: [C.success, C.successSoft], warning: [C.warning, C.warningSoft],
  danger: [C.danger, C.dangerSoft], neutral: [C.body, C.soft], primary: [C.primary, C.primarySoft],
} as const;
export const Badge = ({ label, tone = 'neutral' }: { label: string; tone?: keyof typeof BADGE }) => (
  <View style={s.badge}>
    <Text style={{ color: BADGE[tone][0], fontSize: 13, fontWeight: '500' }}>{label}</Text>
  </View>
);

export type Column<T> = {
  title: string; flex?: number; right?: boolean;
  render: (row: T) => React.ReactNode;
};

export function Table<T>({ columns, rows, onRow, selected, minWidth = 0, empty = 'Nothing to show yet.' }: {
  columns: Column<T>[]; rows: T[]; onRow?: (row: T, i: number) => void;
  selected?: number; minWidth?: number; empty?: string;
}) {
  const [width, setWidth] = useState(0);
  const cell = (c: Column<T>) => [s.cell, c === columns[columns.length - 1] && { paddingRight: 0 }, { flex: c.flex ?? 1, alignItems: c.right ? 'flex-end' as const : 'flex-start' as const }];
  if (!rows.length) return <Empty text={empty} />;
  const content = (v: React.ReactNode) =>
    typeof v === 'string' || typeof v === 'number' ? <Text style={s.td}>{v}</Text> : v;

  // On a narrow screen a wide table becomes a list: nothing is hidden off to the side
  if (width > 0 && width < minWidth) {
    const [first, ...rest] = columns;
    return (
      <View onLayout={e => setWidth(e.nativeEvent.layout.width)}>
        {rows.map((row, n) => {
          const base = [s.listRow, n === rows.length - 1 && { borderBottomWidth: 0 }, n === selected && { backgroundColor: C.head }];
          const body = (
            <>
              <View style={{ alignItems: 'flex-start' }}>{content(first.render(row))}</View>
              {rest.map((c, i) => c.title ? (
                <View key={c.title} style={s.listLine}>
                  <Text style={s.th}>{c.title}</Text>
                  <View style={{ flexShrink: 1, alignItems: 'flex-end' }}>{content(c.render(row))}</View>
                </View>
              ) : <View key={i} style={{ alignItems: 'flex-end' }}>{c.render(row)}</View>)}
            </>
          );
          return onRow
            ? <Pressable key={n} onPress={() => onRow(row, n)} style={base}>{body}</Pressable>
            : <View key={n} style={base}>{body}</View>;
        })}
      </View>
    );
  }
  return (
    <View onLayout={e => setWidth(e.nativeEvent.layout.width)}>
      <View>
          <View style={s.tr}>
            {columns.map(c => <View key={c.title} style={cell(c)}><Text style={s.th}>{c.title}</Text></View>)}
          </View>
          {rows.map((row, n) => {
            const base = [s.tr, n === rows.length - 1 && { borderBottomWidth: 0 }, n === selected && { backgroundColor: C.head }];
            const cells = columns.map(c => {
              const v = c.render(row);
              return <View key={c.title} style={cell(c)}>{content(v)}</View>;
            });
            // A plain View when rows are not clickable, so buttons inside stay usable
            return onRow ? (
              <Pressable key={n} onPress={() => onRow(row, n)}
                style={state => [base, hover(state) && n !== selected && { backgroundColor: C.head }]}>{cells}</Pressable>
            ) : <View key={n} style={base}>{cells}</View>;
          })}
      </View>
    </View>
  );
}

export function Sheet({ visible, title, onClose, children }: {
  visible: boolean; title: string; onClose: () => void; children: React.ReactNode;
}) {
  const wide = useWide();
  if (!visible) return null;
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={[s.overlay, wide && { justifyContent: 'center', alignItems: 'center' }]}>
        <View style={[s.sheet, wide && { width: 520, borderRadius: R.card }]}>
          <View style={[s.cardHead, { flexWrap: 'nowrap', paddingHorizontal: 16, paddingTop: 14 }]}>
            <Text style={[s.cardTitle, { flex: 1 }]}>{title}</Text>
            <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" hitSlop={10}>
              <I.Close size={18} color={C.muted} />
            </Pressable>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, gap: 14 }}>{children}</ScrollView>
        </View>
      </View>
    </Modal>
  );
}

export const Loading = () => <ActivityIndicator color={C.primary} style={{ marginVertical: 40 }} />;

export const Empty = ({ text }: { text: string }) => (
  <View style={{ alignItems: 'center', padding: 32, gap: 10 }}>
    <I.Inbox size={24} color={C.faint} />
    <Text style={[s.subtitle, { textAlign: 'center' }]}>{text}</Text>
  </View>
);

export const Notice = ({ text, tone = 'warning' }: { text: string; tone?: 'warning' | 'neutral' }) => (
  <View style={s.notice}>
    <I.Alert size={16} color={tone === 'warning' ? C.warning : C.muted} />
    <Text style={{ flex: 1, fontSize: 13, lineHeight: 18, color: tone === 'warning' ? C.warning : C.body }}>{text}</Text>
  </View>
);

/* Short messages after an action */
const ToastContext = createContext<(msg: string, error?: boolean) => void>(() => {});
export const useToast = () => useContext(ToastContext);
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toast, setToast] = useState<{ msg: string; error: boolean } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { userToken } = useAuth();
  const signedIn = useRef(false);
  signedIn.current = !!userToken;
  useEffect(() => { if (!userToken) setToast(null); }, [userToken]);
  const show = useCallback((msg: string, error = false) => {
    // a request that was still running at sign out must not complain on the login page
    if (error && !signedIn.current) return;
    if (timer.current) clearTimeout(timer.current);
    setToast({ msg, error });
    timer.current = setTimeout(() => setToast(null), 3500);
  }, []);
  return (
    <ToastContext.Provider value={show}>
      {children}
      {toast && (
        <View pointerEvents="none" style={s.toastWrap}>
          <View style={s.toast} accessibilityLiveRegion="polite">
            {toast.error ? <I.Alert size={16} color="#FDA29B" /> : <I.CheckCircle size={16} color="#6CE9A6" />}
            <Text style={{ color: '#fff', fontSize: 14, flexShrink: 1 }}>{toast.msg}</Text>
          </View>
        </View>
      )}
    </ToastContext.Provider>
  );
}

export const s = StyleSheet.create({
  pageHead: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  title: { fontSize: 28, fontWeight: '600', color: C.text, letterSpacing: -0.6 },
  subtitle: { color: C.muted, fontSize: 14, lineHeight: 20 },
  card: { paddingTop: 12 },
  cardHead: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10, paddingVertical: 6 },
  cardTitle: { fontSize: 17, fontWeight: '600', color: C.text, letterSpacing: -0.2 },
  btn: { flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', height: 40, paddingHorizontal: 14, borderRadius: R.control, borderWidth: 1 },
  btnSmall: { height: 32, paddingHorizontal: 10 },
  btnText: { fontWeight: '500', fontSize: 14 },
  label: { fontSize: 13, fontWeight: '500', color: C.body },
  inputBox: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 40, borderBottomWidth: 1, borderBottomColor: C.strong },
  input: { flex: 1, alignSelf: 'stretch', color: C.text, fontSize: 14, minWidth: 0, outlineStyle: 'none' } as any,
  segment: { flexDirection: 'row', gap: 18 },
  segmentItem: { height: 32, justifyContent: 'center', borderBottomWidth: 2, borderBottomColor: 'transparent' },
  option: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, paddingHorizontal: 10, paddingVertical: 10, borderRadius: 6 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 32, rowGap: 20, paddingVertical: 8 },
  stat: { flexGrow: 1, flexBasis: 140, gap: 4 },
  statValue: { fontSize: 28, fontWeight: '500', color: C.text, letterSpacing: -0.6 },
  hint: { fontSize: 12, color: C.muted, lineHeight: 17 },
  badge: { alignSelf: 'flex-start' },
  tr: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: C.border },
  listRow: { paddingVertical: 16, gap: 8, borderBottomWidth: 1, borderBottomColor: C.border },
  listLine: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  cell: { paddingRight: 12, paddingVertical: 12, justifyContent: 'center', minWidth: 0 },
  th: { fontSize: 12, fontWeight: '500', color: C.muted },
  td: { fontSize: 13, color: C.body },
  strong: { fontSize: 13, color: C.text, fontWeight: '500' },
  notice: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', paddingVertical: 4 },
  overlay: { flex: 1, backgroundColor: 'rgba(16,24,40,0.45)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: C.white, borderTopLeftRadius: 14, borderTopRightRadius: 14, maxHeight: '88%', overflow: 'hidden' },
  toastWrap: { position: 'absolute', left: 16, right: 16, bottom: 76, alignItems: 'center', zIndex: 50 },
  toast: { flexDirection: 'row', gap: 10, alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, borderRadius: R.control, maxWidth: 520, backgroundColor: C.text },
});
