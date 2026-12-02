import { View } from 'react-native';

/** The Ability Connect mark: two linked rings (gold and white) on KNUST green. Decorative, so hidden from screen readers. */
export function Logo({ size = 40 }: { size?: number }) {
  const ring = size * 0.42;
  const border = Math.max(2, size * 0.09);
  return (
    <View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      style={{ width: size, height: size, borderRadius: size * 0.25, backgroundColor: '#0e4a36', alignItems: 'center', justifyContent: 'center', flexDirection: 'row' }}
    >
      <View style={{ width: ring, height: ring, borderRadius: ring, borderWidth: border, borderColor: '#f2b33d', marginRight: -ring * 0.28 }} />
      <View style={{ width: ring, height: ring, borderRadius: ring, borderWidth: border, borderColor: '#ffffff' }} />
    </View>
  );
}
