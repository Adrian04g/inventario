// src/components/Input.jsx
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { Controller } from 'react-hook-form';
import { colors, font, radius, space } from '../theme';

export function Input({ label, error, ...props }) {
  return (
    <View style={{ marginBottom: space.lg }}>
      <Text style={s.label}>{label}</Text>
      <TextInput
        style={[s.input, error && s.inputError]}
        placeholderTextColor={colors.muted}
        accessibilityLabel={label}
        {...props}
      />
      {error ? <Text style={s.error} accessibilityLiveRegion="polite">{error}</Text> : null}
    </View>
  );
}

// Conecta Input con react-hook-form
export function FormInput({ control, name, label, ...props }) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field: { onChange, onBlur, value }, fieldState: { error } }) => (
        <Input label={label} value={value} onChangeText={onChange} onBlur={onBlur} error={error?.message} {...props} />
      )}
    />
  );
}

const s = StyleSheet.create({
  label: { fontSize: font.small, fontWeight: '600', color: colors.text, marginBottom: space.xs },
  input: {
    minHeight: 52, borderWidth: 1.5, borderColor: colors.border, borderRadius: radius.md,
    paddingHorizontal: space.lg, fontSize: font.body, color: colors.text, backgroundColor: colors.white,
  },
  inputError: { borderColor: colors.dangerText },
  error: { color: colors.dangerText, fontSize: font.small, marginTop: space.xs },
});