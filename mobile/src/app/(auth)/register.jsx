// app/(auth)/register.jsx
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Link } from 'expo-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '../../components/Button';
import { FormInput } from '../../components/Input';
import { mensajeDeError } from '../../api/errors';
import { registerSchema } from '../../domain/schemas';
import { useSession } from '../../store/session';
import { colors, font, space } from '../../theme';

export default function Register() {
  const registrar = useSession((s) => s.register);
  const [errorServidor, setErrorServidor] = useState('');
  const { control, handleSubmit, formState: { isSubmitting } } = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: { negocio: '', nombre: '', email: '', password: '' },
  });

  const onSubmit = async (valores) => {
    setErrorServidor('');
    try { await registrar(valores); }
    catch (e) { setErrorServidor(mensajeDeError(e)); }
  };

  return (
    <SafeAreaView style={s.screen}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
          <Text style={s.title}>Crea tu negocio</Text>
          <Text style={s.subtitle}>Son solo cuatro datos.</Text>
          <FormInput control={control} name="negocio" label="Nombre del negocio" autoCapitalize="words" />
          <FormInput control={control} name="nombre" label="Tu nombre" autoCapitalize="words" />
          <FormInput control={control} name="email" label="Correo" keyboardType="email-address" autoCapitalize="none" />
          <FormInput control={control} name="password" label="Contraseña (mínimo 8 caracteres)" secureTextEntry />
          {errorServidor ? <Text style={s.error} accessibilityLiveRegion="polite">{errorServidor}</Text> : null}
          <Button title="Crear mi cuenta" onPress={handleSubmit(onSubmit)} loading={isSubmitting} />
          <View style={{ marginTop: space.xl, alignItems: 'center' }}>
            <Link href="/login" style={s.link}>Ya tengo cuenta</Link>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: space.xl, paddingTop: 32 },
  title: { fontSize: font.big, fontWeight: '800', color: colors.text },
  subtitle: { fontSize: font.body, color: colors.muted, marginTop: space.xs, marginBottom: space.xl },
  error: { color: colors.dangerText, fontSize: font.body, marginBottom: space.lg },
  link: { color: colors.primary, fontSize: font.body, fontWeight: '700', padding: space.md },
});