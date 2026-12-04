import React, { useEffect, useState } from 'react';
import { Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import axios from 'axios';
import { API_URL } from '../../constants/ApiHelper';
import { useAuth } from '../../context/AuthContext';
import { C } from '../../constants/Theme';
import { Button, Notice, Select, useWide } from '../../components/ui';
import Showcase, { ShowcaseBand, fade, lookFor } from '../../components/Showcase';
import * as I from '../../components/icons';
import { errMsg } from '../../utils/format';

const ROLES = [
  { value: 'admin', label: 'Admin' },
  { value: 'milk-entry', label: 'Milk collection' },
  { value: 'fat-snf', label: 'Quality testing' },
  { value: 'report', label: 'Reports' },
  { value: 'distributor', label: 'Distributor' },
];

// "Remember me" keeps the role and mobile number on this device, never the password
const KEY = 'rememberedSignIn';
const recall = (): { role?: string; mobile?: string } => {
  try { return JSON.parse(globalThis.localStorage?.getItem(KEY) || '{}'); } catch { return {}; }
};
const keep = (value: object | null) => {
  try { value ? globalThis.localStorage?.setItem(KEY, JSON.stringify(value)) : globalThis.localStorage?.removeItem(KEY); } catch {}
};

export default function Login() {
  const wide = useWide();
  const router = useRouter();
  const params = useLocalSearchParams<{ role?: string }>();
  const valid = (r?: string) => ROLES.some(x => x.value === r) ? r! : null;
  const [saved] = useState(recall);
  const [role, setRole] = useState(valid(params.role) || valid(saved.role) || 'admin');
  const [mobile, setMobile] = useState(saved.mobile || '');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(!!saved.mobile);
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [forgot, setForgot] = useState(false);
  const { signIn } = useAuth();
  const look = lookFor(role);

  // Each role also has its own address, e.g. /login?role=distributor
  useEffect(() => { if (valid(params.role)) setRole(params.role!); }, [params.role]);
  const choose = (r: string) => { setRole(r); setError(''); router.setParams({ role: r }); };

  const submit = async () => {
    setError('');
    if (mobile.length !== 10) { setError('Enter a 10-digit mobile number.'); return; }
    if (!password) { setError('Enter your password.'); return; }
    setLoading(true);
    try {
      const { data } = await axios.post(`${API_URL}/auth/login`, { mobile_number: mobile, password, portal: role });
      keep(remember ? { role, mobile } : null);
      await signIn(data.token, data.user.role, data.user.name);
    } catch (e) {
      setError(errMsg(e, 'Cannot reach the server. It may be starting up; try again in a minute.'));
    } finally { setLoading(false); }
  };

  return (
    <View style={{ flex: 1, flexDirection: 'row', backgroundColor: C.white }}>
      {wide && <Showcase role={role} />}
      <KeyboardAvoidingView style={st.sheet} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1 }}>
          <Pressable style={st.header} onPress={() => router.push('/(auth)/welcome' as any)}
            accessibilityRole="link" accessibilityLabel="Nand Dairy start page">
            <Image source={require('../../assets/images/nand-dairy-logo.png')} style={st.logo} />
            <View>
              <Text style={st.brand}>Anmol</Text>
              <Text style={st.foot}>by Nand Dairy</Text>
            </View>
          </Pressable>
          {!wide && <View style={{ marginTop: 18 }}><ShowcaseBand role={role} /></View>}

          <View style={st.middle}>
            <View style={st.form}>
              <Text accessibilityRole="header" style={st.heading}>Sign in</Text>

              <Select pill placeholder="Sign in as" value={role} onChange={choose} options={ROLES} />
              <View style={st.pill}>
                <TextInput style={st.input} value={mobile} maxLength={10} keyboardType="numeric" autoComplete="tel"
                  onChangeText={t => setMobile(t.replace(/\D/g, ''))} placeholder="Mobile number"
                  placeholderTextColor={C.muted} accessibilityLabel="Mobile number" />
              </View>
              <View style={st.pill}>
                <TextInput style={st.input} value={password} secureTextEntry={!show} autoCapitalize="none"
                  onChangeText={setPassword} onSubmitEditing={submit} placeholder="Password"
                  placeholderTextColor={C.muted} accessibilityLabel="Password" />
                <Pressable onPress={() => setShow(!show)} accessibilityRole="button" hitSlop={10}
                  accessibilityLabel={show ? 'Hide password' : 'Show password'}>
                  {show ? <I.Eye size={18} color={C.muted} /> : <I.EyeOff size={18} color={C.muted} />}
                </Pressable>
              </View>

              <View style={st.options}>
                <Pressable onPress={() => setRemember(!remember)} accessibilityRole="checkbox"
                  accessibilityState={{ checked: remember }} aria-checked={remember} accessibilityLabel="Remember me" style={st.remember}>
                  <View style={[st.check, remember && { backgroundColor: look.deep, borderColor: look.deep }]}>
                    {remember && <I.Check size={12} color="#fff" strokeWidth={3} />}
                  </View>
                  <Text style={{ fontSize: 13, color: C.text }}>Remember me</Text>
                </Pressable>
                <Pressable onPress={() => setForgot(!forgot)} accessibilityRole="button" hitSlop={8}>
                  <Text style={{ fontSize: 13, color: look.deep }}>Forgot password?</Text>
                </Pressable>
              </View>
              {forgot && <Notice tone="neutral" text="Passwords are managed by the dairy admin. Please ask the admin for help." />}

              {!!error && <Notice text={error} />}
              <Button label="Sign in" icon={I.LogIn} onPress={submit} busy={loading} style={[st.submit, { backgroundColor: look.deep }, fade]} />
            </View>
          </View>

          <View style={st.footer}>
            <Text style={st.foot}>© {new Date().getFullYear()} Nand Dairy</Text>
            <Text style={st.foot}>Samastipur, Bihar</Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const st = StyleSheet.create({
  sheet: { flex: 1, backgroundColor: C.white },
  header: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 40, paddingTop: 28 },
  logo: { width: 36, height: 36, borderRadius: 18 },
  brand: { fontSize: 20, fontWeight: '600', color: C.text, letterSpacing: -0.4 },
  middle: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 32, paddingVertical: 24 },
  form: { width: '100%', maxWidth: 360, gap: 14 },
  heading: { fontSize: 38, fontWeight: '400', color: C.text, letterSpacing: -1.2, marginBottom: 10 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 48, borderRadius: 999, paddingHorizontal: 22, borderWidth: 1, borderColor: '#E4E7EC' },
  input: { flex: 1, alignSelf: 'stretch', fontSize: 14, color: C.text, minWidth: 0, outlineStyle: 'none' } as any,
  options: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 6 },
  remember: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 2 },
  check: { width: 18, height: 18, borderRadius: 9, borderWidth: 1.5, borderColor: C.strong, alignItems: 'center', justifyContent: 'center' },
  submit: { height: 50, borderRadius: 999, marginTop: 6, borderWidth: 0 },
  footer: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 40, paddingBottom: 24 },
  foot: { fontSize: 12, color: C.faint },
});
