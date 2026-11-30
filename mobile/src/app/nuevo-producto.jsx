import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text } from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { createProduct } from '../api/products';
import { mensajeDeError } from '../api/errors';
import { Button } from '../components/Button';
import { FormInput } from '../components/Input';
import { newProductSchema } from '../domain/schemas';
import { colors, font, space } from '../theme';

export default function NewProductScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [serverError, setServerError] = useState('');
  const { control, handleSubmit, formState: { isSubmitting } } = useForm({
    resolver: zodResolver(newProductSchema),
    defaultValues: { nombre: '', precio_venta: '', costo_promedio: '', stock_minimo: '' },
  });
  const mutation = useMutation({ mutationFn: createProduct });

  const onSubmit = async (values) => {
    setServerError('');
    try {
      await mutation.mutateAsync(values);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['products'] }),
        queryClient.invalidateQueries({ queryKey: ['stock-summary'] }),
      ]);
      router.back();
    } catch (error) {
      setServerError(mensajeDeError(error));
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={s.screen}
    >
      <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        <Text style={s.subtitle}>Agrega los datos esenciales para empezar.</Text>
        <FormInput
          control={control}
          name="nombre"
          label="Nombre *"
          autoCapitalize="words"
          returnKeyType="next"
        />
        <FormInput
          control={control}
          name="precio_venta"
          label="Precio de venta *"
          keyboardType="decimal-pad"
        />
        <FormInput
          control={control}
          name="costo_promedio"
          label="Precio de costo (opcional)"
          keyboardType="decimal-pad"
        />
        <FormInput
          control={control}
          name="stock_minimo"
          label="Stock mínimo (opcional)"
          keyboardType="number-pad"
        />
        {serverError ? <Text style={s.error} accessibilityLiveRegion="polite">{serverError}</Text> : null}
        <Button
          title="Guardar producto"
          onPress={handleSubmit(onSubmit)}
          loading={isSubmitting || mutation.isPending}
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: space.xl, paddingTop: space.lg },
  subtitle: {
    fontSize: font.body, color: colors.muted, marginBottom: space.xl,
  },
  error: { color: colors.dangerText, fontSize: font.body, marginBottom: space.lg },
});
