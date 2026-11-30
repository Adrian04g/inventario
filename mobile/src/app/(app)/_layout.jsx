// app/(app)/_layout.jsx
import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { colors } from '../../theme';
import { CenterTabButton } from '../../components/CenterTabButton';

const icono = (name) => ({ color, size }) => <Ionicons name={name} size={size} color={color} />;

export default function AppLayout() {
  return (
    <Tabs screenOptions={{ headerTitleAlign: 'center', tabBarActiveTintColor: colors.primary,
      tabBarLabelStyle: { fontSize: 12, fontWeight: '600' } }}>
      <Tabs.Screen name="index" options={{ title: 'Inicio', tabBarIcon: icono('home-outline') }} />
      <Tabs.Screen name="productos" options={{ title: 'Productos', tabBarIcon: icono('cube-outline') }} />
      <Tabs.Screen name="rapida" options={{ title: 'Venta rápida', tabBarButton: (props) => <CenterTabButton {...props} /> }} />
      <Tabs.Screen name="mas" options={{ title: 'Más', tabBarIcon: icono('menu-outline') }} />
    </Tabs>
  );
}