// src/components/Toast.jsx
import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, font, radius, space } from '../theme';

export function Toast({ message, actionLabel, onAction, onHide, duration = 10000 }) {
  useEffect(() => {
    const t = setTimeout(onHide, duration);
    return () => clearTimeout(t);
  }, [message, duration, onHide]);

  return (
    <View style={s.toast} accessibilityLiveRegion="polite">
      <Text style={s.msg}>{message}</Text>
      {actionLabel ? (
        <Pressable onPress={onAction} style={s.action} accessibilityRole="button">
          <Text style={s.actionText}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  toast: {
    position: 'absolute', top: space.md, left: space.lg, right: space.lg, zIndex: 10,
    flexDirection: 'row', alignItems: 'center', backgroundColor: '#1F2937',
    borderRadius: radius.md, paddingLeft: space.lg, minHeight: 52, elevation: 8,
  },
  msg: { flex: 1, color: colors.white, fontSize: font.small, paddingVertical: space.sm },
  action: { minWidth: 96, minHeight: 52, alignItems: 'center', justifyContent: 'center' },
  actionText: { color: '#86EFAC', fontSize: font.body, fontWeight: '800' },
});