import React, { useState } from 'react';
import { Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import axios from 'axios';
import { API_URL } from '../../constants/ApiHelper';
import { useAuth } from '../../context/AuthContext';
import { C, SERIF, shadow } from '../../constants/Theme';
import { Button, Field, Icon, IconName, useWide } from '../../components/ui';
import { errMsg } from '../../utils/format';

const PORTALS: { role: string; title: string; text: string; icon: IconName }[] = [
  { role: 'admin', title: 'Admin', text: 'Dashboard, forecasts and sales', icon: 'shield-account' },
  { role: 'milk-entry', title: 'Milk Collection', text: 'Record milk from each vehicle', icon: 'truck' },
  { role: 'fat-snf', title: 'Quality Testing', text: 'Enter fat, SNF and rate', icon: 'flask' },
  { role: 'report', title: 'Reports', text: 'Daily reports and samiti bills', icon: 'file-chart' },
  { role: 'distributor', title: 'Distributor', text: 'Order products and track payment', icon: 'storefront' },
];

export default function Login() {
  const wide = useWide();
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
      setError(errMsg(e, 'Cannot reach the server. It may be waking up; try again in a minute.'));
    } finally { setLoading(false); }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={{ flex: 1, flexDirection: wide ? 'row' : 'column', backgroundColor: C.bg }}>
        <View style={[st.brandPane, wide ? { width: '42%' } : { paddingVertical: 24 }]}>
          <Image source={require('../../assets/images/nand-dairy-logo.png')}
            style={wide ? st.logo : [st.logo, { width: 76, height: 76, borderRadius: 38 }]} />
          <Text style={st.brand}>Nand Dairy</Text>
          <Text style={st.tag}>Pure & Fresh, Since the Source</Text>
          {wide && <Text style={st.place}>Samastipur, Bihar</Text>}
        </View>

        <ScrollView style={{ flex: 1 }} keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: 20 }}>
          <View style={{ width: '100%', maxWidth: 440, gap: 14 }}>
            {!portal ? (
              <>
                <Text style={st.heading}>Choose your sign-in</Text>
                {PORTALS.map(p => (
                  <Pressable key={p.role} onPress={() => choose(p.role)} accessibilityRole="button"
                    style={({ pressed }) => [st.portal, pressed && { opacity: 0.7 }]}>
                    <View style={st.portalIcon}><Icon name={p.icon} size={22} color={C.primary} /></View>
                    <View style={{ flex: 1 }}>
                      <Text style={st.portalTitle}>{p.title}</Text>
                      <Text style={st.portalText}>{p.text}</Text>
                    </View>
                    <Icon name="chevron-right" size={22} color={C.faint} />
                  </Pressable>
                ))}
              </>
            ) : (
              <>
                <Pressable onPress={() => choose('')} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <Icon name="chevron-left" size={20} color={C.primary} />
                  <Text style={{ color: C.primary, fontWeight: '700' }}>All sign-ins</Text>
                </Pressable>
                <View style={st.form}>
                  <View style={st.portalIcon}><Icon name={portal.icon} size={22} color={C.primary} /></View>
                  <Text style={st.heading}>{portal.title} sign-in</Text>
                  <Field label="Mobile number" value={mobile} maxLength={10} keyboardType="numeric"
                    onChangeText={t => setMobile(t.replace(/\D/g, ''))} placeholder="10-digit number" />
                  <Field label="Password" value={password} secureTextEntry={!show} autoCapitalize="none"
                    onChangeText={setPassword} onSubmitEditing={submit} placeholder="Your password" />
                  <Pressable onPress={() => setShow(!show)}>
                    <Text style={{ color: C.muted, fontSize: 13 }}>{show ? 'Hide password' : 'Show password'}</Text>
                  </Pressable>
                  {!!error && <Text style={{ color: C.danger, fontSize: 13 }}>{error}</Text>}
                  <Button label="Sign in" onPress={submit} busy={loading} />
                </View>
              </>
            )}
          </View>
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  );
}

const st = StyleSheet.create({
  brandPane: { backgroundColor: C.primaryDark, alignItems: 'center', justifyContent: 'center', padding: 24 },
  logo: { width: 132, height: 132, borderRadius: 66, backgroundColor: '#fff', marginBottom: 14 },
  brand: { fontFamily: SERIF, fontSize: 34, fontWeight: '700', color: '#fff' },
  tag: { color: '#E7C27A', marginTop: 6, fontSize: 14 },
  place: { color: '#D9B8C0', marginTop: 28, fontSize: 13 },
  heading: { fontFamily: SERIF, fontSize: 22, fontWeight: '700', color: C.text },
  portal: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: C.white, borderRadius: 16, borderWidth: 1, borderColor: C.border, padding: 14, ...shadow },
  portalIcon: { width: 44, height: 44, borderRadius: 12, backgroundColor: C.primarySoft, alignItems: 'center', justifyContent: 'center' },
  portalTitle: { fontSize: 16, fontWeight: '700', color: C.text },
  portalText: { fontSize: 13, color: C.muted, marginTop: 2 },
  form: { backgroundColor: C.white, borderRadius: 20, borderWidth: 1, borderColor: C.border, padding: 22, gap: 14, ...shadow },
});
