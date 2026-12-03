import React, { createContext, useCallback, useContext, useRef, useState } from 'react';
import {
  ActivityIndicator, Modal, Pressable, ScrollView, StyleProp, StyleSheet, Text, TextInput,
  TextInputProps, View, ViewStyle, useWindowDimensions,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { C, SERIF, shadow } from '../constants/Theme';

export type IconName = React.ComponentProps<typeof MaterialCommunityIcons>['name'];
export const Icon = MaterialCommunityIcons;
export const useWide = () => useWindowDimensions().width >= 900;

export function Page({ title, subtitle, action, children }: {
  title: string; subtitle?: string; action?: React.ReactNode; children: React.ReactNode;
}) {
  const wide = useWide();
  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.bg }} keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ padding: wide ? 32 : 16, paddingBottom: 96, alignItems: 'center' }}>
      <View style={{ width: '100%', maxWidth: 1120, gap: 16 }}>
        <View style={s.pageHead}>
          <View style={{ flexShrink: 1 }}>
            <Text style={[s.title, !wide && { fontSize: 24 }]}>{title}</Text>
            {!!subtitle && <Text style={s.subtitle}>{subtitle}</Text>}
          </View>
          {action}
        </View>
        {children}
      </View>
    </ScrollView>
  );
}

export function Card({ title, right, children, style }: {
  title?: string; right?: React.ReactNode; children: React.ReactNode; style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[s.card, style]}>
      {(title || right) && (
        <View style={s.cardHead}>
          <Text style={s.cardTitle}>{title}</Text>
          {right}
        </View>
      )}
      {children}
    </View>
  );
}

export const Row = ({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) =>
  <View style={[{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 }, style]}>{children}</View>;

export function Button({ label, onPress, icon, kind = 'primary', busy, disabled, small, style }: {
  label: string; onPress: () => void; icon?: IconName; kind?: 'primary' | 'ghost' | 'danger';
  busy?: boolean; disabled?: boolean; small?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const fg = kind === 'primary' ? '#fff' : kind === 'danger' ? C.danger : C.primary;
  return (
    <Pressable accessibilityRole="button" onPress={onPress} disabled={busy || disabled}
      style={({ pressed }) => [s.btn, small && s.btnSmall,
        kind === 'primary' && { backgroundColor: C.primary },
        kind === 'ghost' && { backgroundColor: C.white, borderWidth: 1, borderColor: C.border },
        kind === 'danger' && { backgroundColor: C.dangerSoft },
        (pressed || busy || disabled) && { opacity: 0.6 }, style]}>
      {busy ? <ActivityIndicator color={fg} size="small" /> : (
        <>
          {icon && <Icon name={icon} size={small ? 15 : 18} color={fg} />}
          <Text style={[s.btnText, small && { fontSize: 13 }, { color: fg }]}>{label}</Text>
        </>
      )}
    </Pressable>
  );
}

export function Field({ label, style, ...props }: TextInputProps & { label?: string }) {
  const [focus, setFocus] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      {!!label && <Text style={s.label}>{label}</Text>}
      <TextInput placeholderTextColor={C.faint} {...props}
        onFocus={() => setFocus(true)} onBlur={() => setFocus(false)}
        style={[s.input, focus && { borderColor: C.primary }, style]} />
    </View>
  );
}

export function Chips<T extends string | number>({ options, value, onChange, scroll }: {
  options: { value: T; label: string }[]; value: T | null; onChange: (v: T) => void; scroll?: boolean;
}) {
  const items = options.map(o => {
    const on = o.value === value;
    return (
      <Pressable key={String(o.value)} onPress={() => onChange(o.value)}
        accessibilityRole="button" accessibilityState={{ selected: on }}
        style={[s.chip, on && { backgroundColor: C.primary, borderColor: C.primary }]}>
        <Text style={[s.chipText, on && { color: '#fff' }]}>{o.label}</Text>
      </Pressable>
    );
  });
  return scroll
    ? <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} style={{ flexGrow: 0 }}>{items}</ScrollView>
    : <Row style={{ gap: 8 }}>{items}</Row>;
}

export function Stat({ label, value, hint, icon, tone = C.primary }: {
  label: string; value: string; hint?: string; icon?: IconName; tone?: string;
}) {
  return (
    <View style={s.stat}>
      <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
        <Text style={[s.label, { flexShrink: 1 }]}>{label}</Text>
        {icon && <Icon name={icon} size={18} color={tone} />}
      </Row>
      <Text style={s.statValue} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
      {!!hint && <Text style={s.hint}>{hint}</Text>}
    </View>
  );
}

const BADGE = {
  success: [C.success, C.successSoft], warning: [C.warning, C.warningSoft],
  danger: [C.danger, C.dangerSoft], neutral: [C.muted, C.soft], primary: [C.primary, C.primarySoft],
} as const;
export const Badge = ({ label, tone = 'neutral' }: { label: string; tone?: keyof typeof BADGE }) => (
  <View style={[s.badge, { backgroundColor: BADGE[tone][1] }]}>
    <Text style={{ color: BADGE[tone][0], fontSize: 12, fontWeight: '700' }}>{label}</Text>
  </View>
);

export function Table({ head, rows, onRow, selected, widths }: {
  head: string[]; rows: (string | number)[][]; onRow?: (i: number) => void;
  selected?: number; widths?: number[];
}) {
  const flex = (i: number) => widths?.[i] ?? (i === 0 ? 1.8 : 1);
  const line = (cells: (string | number)[], style: any) => cells.map((c, i) => (
    <Text key={i} style={[style, { flex: flex(i), textAlign: i === 0 ? 'left' : 'right' }]}>{c}</Text>
  ));
  return (
    <View>
      <View style={s.tr}>{line(head, s.th)}</View>
      {rows.map((r, n) => (
        <Pressable key={n} disabled={!onRow} onPress={() => onRow?.(n)}
          style={[s.tr, n === selected && { backgroundColor: C.primarySoft }]}>
          {line(r, s.td)}
        </Pressable>
      ))}
    </View>
  );
}

export function Sheet({ visible, title, onClose, children }: {
  visible: boolean; title: string; onClose: () => void; children: React.ReactNode;
}) {
  const wide = useWide();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={[s.overlay, wide && { justifyContent: 'center', alignItems: 'center' }]}>
        <View style={[s.sheet, wide && { width: 520, borderRadius: 20 }]}>
          <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap', marginBottom: 8 }}>
            <Text style={[s.title, { fontSize: 21, flex: 1 }]}>{title}</Text>
            <Pressable onPress={onClose} accessibilityLabel="Close" hitSlop={10}>
              <Icon name="close" size={22} color={C.muted} />
            </Pressable>
          </Row>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12 }}>{children}</ScrollView>
        </View>
      </View>
    </Modal>
  );
}

export const Loading = () => <ActivityIndicator color={C.primary} size="large" style={{ marginVertical: 48 }} />;

export const Empty = ({ icon = 'inbox-outline', text }: { icon?: IconName; text: string }) => (
  <View style={{ alignItems: 'center', paddingVertical: 36, gap: 10 }}>
    <Icon name={icon} size={34} color={C.faint} />
    <Text style={[s.subtitle, { textAlign: 'center' }]}>{text}</Text>
  </View>
);

/* Short messages at the bottom of the screen */
const ToastContext = createContext<(msg: string, error?: boolean) => void>(() => {});
export const useToast = () => useContext(ToastContext);
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toast, setToast] = useState<{ msg: string; error: boolean } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const show = useCallback((msg: string, error = false) => {
    if (timer.current) clearTimeout(timer.current);
    setToast({ msg, error });
    timer.current = setTimeout(() => setToast(null), 3500);
  }, []);
  return (
    <ToastContext.Provider value={show}>
      {children}
      {toast && (
        <View pointerEvents="none" style={s.toastWrap}>
          <View style={[s.toast, { backgroundColor: toast.error ? C.danger : C.success }]}>
            <Icon name={toast.error ? 'alert-circle' : 'check-circle'} size={18} color="#fff" />
            <Text style={{ color: '#fff', fontWeight: '600', flexShrink: 1 }}>{toast.msg}</Text>
          </View>
        </View>
      )}
    </ToastContext.Provider>
  );
}

export const s = StyleSheet.create({
  pageHead: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  title: { fontFamily: SERIF, fontSize: 30, fontWeight: '700', color: C.text },
  subtitle: { color: C.muted, fontSize: 14, marginTop: 4, lineHeight: 20 },
  card: { backgroundColor: C.white, borderRadius: 18, borderWidth: 1, borderColor: C.border, padding: 18, gap: 12, ...shadow },
  cardHead: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  cardTitle: { fontFamily: SERIF, fontSize: 18, fontWeight: '700', color: C.text },
  btn: { flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', minHeight: 46, paddingHorizontal: 18, borderRadius: 12 },
  btnSmall: { minHeight: 34, paddingHorizontal: 12, borderRadius: 9 },
  btnText: { fontWeight: '700', fontSize: 15 },
  label: { fontSize: 12, fontWeight: '700', color: C.muted, letterSpacing: 0.3 },
  input: { minHeight: 46, borderWidth: 1.5, borderColor: C.border, borderRadius: 12, paddingHorizontal: 14, backgroundColor: C.white, color: C.text, fontSize: 15, outlineStyle: 'none' } as any,
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 100, borderWidth: 1, borderColor: C.border, backgroundColor: C.white },
  chipText: { fontSize: 13, fontWeight: '600', color: C.text },
  stat: { flexGrow: 1, flexBasis: 150, backgroundColor: C.white, borderRadius: 16, borderWidth: 1, borderColor: C.border, padding: 16, gap: 6, ...shadow },
  statValue: { fontFamily: SERIF, fontSize: 24, fontWeight: '700', color: C.text },
  hint: { fontSize: 12, color: C.muted, lineHeight: 17 },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 100, alignSelf: 'flex-start' },
  tr: { flexDirection: 'row', gap: 8, paddingVertical: 10, paddingHorizontal: 8, borderBottomWidth: 1, borderBottomColor: C.soft, borderRadius: 6 },
  th: { fontSize: 11, fontWeight: '700', color: C.muted, textTransform: 'uppercase' },
  td: { fontSize: 13, color: C.text },
  overlay: { flex: 1, backgroundColor: 'rgba(36,20,16,0.45)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: C.white, borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 20, maxHeight: '90%' },
  toastWrap: { position: 'absolute', left: 16, right: 16, bottom: 84, alignItems: 'center' },
  toast: { flexDirection: 'row', gap: 10, alignItems: 'center', paddingHorizontal: 18, paddingVertical: 12, borderRadius: 12, maxWidth: 520, ...shadow },
});
