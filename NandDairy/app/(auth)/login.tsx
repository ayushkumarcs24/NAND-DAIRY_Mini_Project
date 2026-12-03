import React, { useState } from 'react';
import { Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import axios from 'axios';
import { API_URL } from '../../constants/ApiHelper';
import { useAuth } from '../../context/AuthContext';
import { C, R } from '../../constants/Theme';
import { Button, Field, Notice } from '../../components/ui';
import * as I from '../../components/icons';
import { errMsg } from '../../utils/format';

const PORTALS: { role: string; title: string; text: string; icon: I.LucideIcon }[] = [
  { role: 'admin', title: 'Admin', text: 'Operations, forecasts and sales', icon: I.Shield },
  { role: 'milk-entry', title: 'Milk collection', text: 'Record milk from each vehicle', icon: I.Truck },
  { role: 'fat-snf', title: 'Quality testing', text: 'Enter fat, SNF and rate', icon: I.Flask },
  { role: 'report', title: 'Reports', text: 'Daily reports and samiti bills', icon: I.Report },
  { role: 'distributor', title: 'Distributor', text: 'Order products and track payment', icon: I.Store },
];

export default function Login() {
  const router = useRouter();
  const params = useLocalSearchParams<{ role?: string }>();
  const portal = PORTALS.find(p => p.role === params.role);
  const [mobile, setMobile] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { signIn } = useAuth();

  // Each role has its own sign-in address, e.g. /login?role=admin
  const choose = (role: string) => { setError(''); setPassword(''); router.setParams({ role }); };

  const submit = async () => {
    setError('');
    if (mobile.length !== 10) { setError('Enter a 10-digit mobile number.'); return; }
    if (!password) { setError('Enter your password.'); return; }
    setLoading(true);
    try {
      const { data } = await axios.post(`${API_URL}/auth/login`, { mobile_number: mobile, password, portal: portal!.role });
      await signIn(data.token, data.user.role, data.user.name);
    } catch (e) {
      setError(errMsg(e, 'Cannot reach the server. It may be starting up; try again in a minute.'));
    } finally { setLoading(false); }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: 16 }}>
        <View style={st.panel}>
          <View style={{ alignItems: 'center', gap: 8 }}>
            <Image source={require('../../assets/images/nand-dairy-logo.png')} style={st.logo} />
            <Text accessibilityRole="header" style={st.heading}>
              {portal ? `${portal.title} sign-in` : 'Sign in to Nand Dairy'}
            </Text>
            <Text style={st.sub}>{portal ? portal.text : 'Choose your role to continue'}</Text>
          </View>

          {!portal ? (
            <View style={st.list}>
              {PORTALS.map((p, i) => (
                <Pressable key={p.role} onPress={() => choose(p.role)} accessibilityRole="button"
                  style={(state: any) => [st.item, i > 0 && { borderTopWidth: 1, borderTopColor: C.border }, state.hovered && { backgroundColor: C.head }]}>
                  <p.icon size={20} color={C.primary} />
                  <View style={{ flex: 1 }}>
                    <Text style={st.itemTitle}>{p.title}</Text>
                    <Text style={st.itemText}>{p.text}</Text>
                  </View>
                  <I.Right size={16} color={C.faint} />
                </Pressable>
              ))}
            </View>
          ) : (
            <View style={{ gap: 14 }}>
              <Field label="Mobile number" value={mobile} maxLength={10} keyboardType="numeric" autoComplete="tel"
                onChangeText={t => setMobile(t.replace(/\D/g, ''))} placeholder="10-digit number" />
              <View style={{ gap: 6 }}>
                <Field label="Password" value={password} secureTextEntry={!show} autoCapitalize="none"
                  onChangeText={setPassword} onSubmitEditing={submit} placeholder="Your password" />
                <Pressable onPress={() => setShow(!show)} accessibilityRole="button" style={st.show}>
                  {show ? <I.EyeOff size={14} color={C.muted} /> : <I.Eye size={14} color={C.muted} />}
                  <Text style={st.itemText}>{show ? 'Hide password' : 'Show password'}</Text>
                </Pressable>
              </View>
              {!!error && <Notice text={error} />}
              <Button label="Sign in" onPress={submit} busy={loading} />
              <Button label="Choose a different role" kind="ghost" icon={I.Left} onPress={() => choose('')} />
            </View>
          )}
        </View>
        <Text style={[st.sub, { marginTop: 16 }]}>Nand Dairy, Samastipur, Bihar</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const st = StyleSheet.create({
  panel: { width: '100%', maxWidth: 400, backgroundColor: C.white, borderWidth: 1, borderColor: C.border, borderRadius: R.card, padding: 24, gap: 20 },
  logo: { width: 64, height: 64, borderRadius: 32, borderWidth: 1, borderColor: C.border },
  heading: { fontSize: 20, fontWeight: '600', color: C.text, textAlign: 'center' },
  sub: { fontSize: 13, color: C.muted, textAlign: 'center' },
  list: { borderWidth: 1, borderColor: C.border, borderRadius: R.control, overflow: 'hidden' },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 },
  itemTitle: { fontSize: 14, fontWeight: '600', color: C.text },
  itemText: { fontSize: 12, color: C.muted },
  show: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start' },
});
