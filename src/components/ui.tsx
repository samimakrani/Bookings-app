import { Ionicons } from '@expo/vector-icons';
import { ComponentProps, ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  TextInputProps,
  View,
  ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { createStyles, R, useColors } from '@/lib/theme';

export type IconName = ComponentProps<typeof Ionicons>['name'];

export function Screen({ children, scroll = true, edges }: { children: ReactNode; scroll?: boolean; edges?: ('top' | 'bottom')[] }) {
  const s = useStyles();
  const inner = scroll ? (
    <ScrollView contentContainerStyle={s.screenContent} keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
  ) : (
    <View style={[s.screenContent, { flex: 1 }]}>{children}</View>
  );
  return (
    <SafeAreaView style={s.screen} edges={edges ?? []}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {inner}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle | ViewStyle[] }) {
  const s = useStyles();
  return <View style={[s.card, style as ViewStyle]}>{children}</View>;
}

export function Title({ children }: { children: ReactNode }) {
  const s = useStyles();
  return <Text style={s.title}>{children}</Text>;
}

export function Label({ children }: { children: ReactNode }) {
  const s = useStyles();
  return <Text style={s.label}>{children}</Text>;
}

export function Muted({ children, style }: { children: ReactNode; style?: object }) {
  const s = useStyles();
  return <Text style={[s.muted, style]}>{children}</Text>;
}

type ButtonProps = {
  title: string;
  onPress: () => void;
  icon?: IconName;
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  disabled?: boolean;
  style?: ViewStyle;
};

export function Button({ title, onPress, icon, variant = 'primary', disabled, style }: ButtonProps) {
  const C = useColors();
  const s = useStyles();
  const bg = { primary: C.primary, secondary: C.primarySoft, danger: C.bookedSoft, ghost: 'transparent' }[variant];
  const fg = { primary: '#fff', secondary: C.primary, danger: C.booked, ghost: C.primary }[variant];
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [s.button, { backgroundColor: bg, opacity: disabled ? 0.5 : pressed ? 0.8 : 1 }, style]}>
      {icon && <Ionicons name={icon} size={18} color={fg} />}
      <Text style={[s.buttonText, { color: fg }]}>{title}</Text>
    </Pressable>
  );
}

export function Field({ label, ...props }: TextInputProps & { label: string }) {
  const C = useColors();
  const s = useStyles();
  return (
    <View style={{ gap: 6 }}>
      <Label>{label}</Label>
      <TextInput placeholderTextColor={C.placeholder} keyboardAppearance={C.scheme} {...props} style={[s.input, props.multiline && { minHeight: 80, textAlignVertical: 'top' }, props.style]} />
    </View>
  );
}

export function Chips<T extends string>({
  options,
  value,
  onChange,
  colors,
}: {
  options: readonly T[];
  value: T;
  onChange: (v: T) => void;
  colors?: Partial<Record<T, string>>;
}) {
  const C = useColors();
  const s = useStyles();
  return (
    <View style={s.chips}>
      {options.map((o) => {
        const active = o === value;
        const color = colors?.[o] ?? C.primary;
        return (
          <Pressable
            key={o}
            onPress={() => onChange(o)}
            style={[s.chip, active && { backgroundColor: color, borderColor: color }]}>
            <Text style={[s.chipText, active && { color: '#fff' }]}>{o}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Row({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 8 }, style]}>{children}</View>;
}

export function Empty({ icon, text }: { icon: IconName; text: string }) {
  const C = useColors();
  const s = useStyles();
  return (
    <View style={s.empty}>
      <Ionicons name={icon} size={36} color={C.muted} />
      <Muted style={{ textAlign: 'center' }}>{text}</Muted>
    </View>
  );
}

const useStyles = createStyles((C) => ({
  screen: { flex: 1, backgroundColor: C.bg },
  screenContent: { padding: 16, gap: 14, paddingBottom: 40, width: '100%', maxWidth: 640, alignSelf: 'center' },
  card: { backgroundColor: C.card, borderRadius: R.lg, padding: 16, gap: 10, borderWidth: 1, borderColor: C.border },
  title: { fontSize: 18, fontWeight: '700', color: C.text },
  label: { fontSize: 13, fontWeight: '600', color: C.muted, textTransform: 'uppercase', letterSpacing: 0.4 },
  muted: { fontSize: 14, color: C.muted },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    paddingHorizontal: 16,
    borderRadius: R.md,
  },
  buttonText: { fontSize: 16, fontWeight: '600' },
  input: {
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: R.md,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 16,
    color: C.text,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingVertical: 8, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: C.border, backgroundColor: C.card },
  chipText: { fontSize: 14, fontWeight: '600', color: C.text },
  empty: { alignItems: 'center', gap: 8, paddingVertical: 24 },
}));
