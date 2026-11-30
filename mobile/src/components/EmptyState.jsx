// src/components/EmptyState.jsx  (los estados vacíos enseñan qué hacer)
import { StyleSheet, Text, View } from 'react-native';
import { colors, font, space } from '../theme';
import { Button } from './Button';

export function EmptyState({ title, text, actionLabel, onAction }) {
  return (
    <View style={s.box}>
      <Text style={s.title}>{title}</Text>
      {text ? <Text style={s.text}>{text}</Text> : null}
      {actionLabel ? <View style={{ marginTop: space.lg, alignSelf: 'stretch' }}><Button title={actionLabel} onPress={onAction} /></View> : null}
    </View>
  );
}

const s = StyleSheet.create({
  box: { padding: space.xl, alignItems: 'center' },
  title: { fontSize: font.title, fontWeight: '700', color: colors.text, textAlign: 'center' },
  text: { fontSize: font.body, color: colors.muted, textAlign: 'center', marginTop: space.sm },
});