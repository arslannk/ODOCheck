import React from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, TextProps, View, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppState } from '../state/AppState';
import { C } from './theme';

export function useDir() {
  const { rtl } = useAppState();
  return {
    rtl,
    row: (rtl ? 'row-reverse' : 'row') as 'row' | 'row-reverse',
    ta: (rtl ? 'right' : 'left') as 'right' | 'left',
    wd: (rtl ? 'rtl' : 'ltr') as 'rtl' | 'ltr',
  };
}

export function Txt({ style, ...p }: TextProps) {
  const d = useDir();
  return <Text {...p} style={[{ color: C.text, fontSize: 15, lineHeight: 22, textAlign: d.ta, writingDirection: d.wd }, style]} />;
}

export function Screen({ title, onBack, children, footer }: { title: string; onBack?: () => void; children: React.ReactNode; footer?: React.ReactNode }) {
  const ins = useSafeAreaInsets();
  const d = useDir();
  const { t } = useAppState();
  return (
    <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: ins.top }}>
      <View style={[s.header, { flexDirection: d.row }]}>
        {onBack ? (
          <Pressable onPress={onBack} hitSlop={12} style={{ paddingHorizontal: 4 }}>
            <Text style={{ color: C.brand, fontSize: 16, fontWeight: '600' }}>{d.rtl ? `${t('back')} ›` : `‹ ${t('back')}`}</Text>
          </Pressable>
        ) : (
          <View style={{ width: 8 }} />
        )}
        <Text style={s.title} numberOfLines={1}>
          {title}
        </Text>
        <View style={{ width: 50 }} />
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 30 }} keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
      {footer ? <View style={{ padding: 16, paddingBottom: Math.max(ins.bottom, 16), borderTopWidth: 1, borderColor: C.line, backgroundColor: C.card }}>{footer}</View> : null}
    </View>
  );
}

export function Card({ children, style, title, tone }: { children: React.ReactNode; style?: ViewStyle; title?: string; tone?: 'ok' | 'info' | 'warn' | 'bad' }) {
  const bg = tone ? { ok: C.okSoft, info: C.infoSoft, warn: C.warnSoft, bad: C.badSoft }[tone] : C.card;
  const bc = tone ? { ok: C.ok, info: C.info, warn: C.warn, bad: C.bad }[tone] : C.line;
  return (
    <View style={[s.card, { backgroundColor: bg, borderColor: bc }, style]}>
      {title ? <Txt style={s.cardTitle}>{title}</Txt> : null}
      {children}
    </View>
  );
}

export function Btn({ label, onPress, kind = 'primary', disabled, busy }: { label: string; onPress: () => void; kind?: 'primary' | 'ghost' | 'danger'; disabled?: boolean; busy?: boolean }) {
  const bg = kind === 'primary' ? C.brand : kind === 'danger' ? C.bad : C.card;
  const fg = kind === 'ghost' ? C.brand : '#fff';
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || busy}
      style={({ pressed }) => [s.btn, { backgroundColor: bg, borderColor: kind === 'ghost' ? C.brand : bg, opacity: disabled ? 0.45 : pressed ? 0.8 : 1 }]}>
      {busy ? <ActivityIndicator color={fg} /> : <Text style={{ color: fg, fontWeight: '700', fontSize: 16 }}>{label}</Text>}
    </Pressable>
  );
}

export function Row({ label, value }: { label: string; value: React.ReactNode }) {
  const d = useDir();
  return (
    <View style={{ flexDirection: d.row, justifyContent: 'space-between', paddingVertical: 6, gap: 12 }}>
      <Txt style={{ color: C.dim, flexShrink: 0 }}>{label}</Txt>
      <Txt style={{ fontWeight: '600', flexShrink: 1, textAlign: d.rtl ? 'left' : 'right' }} selectable>
        {value}
      </Txt>
    </View>
  );
}

export function Chip({ label, active, onPress, color = C.brand }: { label: string; active?: boolean; onPress: () => void; color?: string }) {
  return (
    <Pressable onPress={onPress} style={[s.chip, active && { backgroundColor: color, borderColor: color }]}>
      <Text style={{ color: active ? '#fff' : C.dim, fontWeight: '600', fontSize: 14 }}>{label}</Text>
    </Pressable>
  );
}

export function Field(props: React.ComponentProps<typeof TextInput> & { label?: string; help?: string }) {
  const { label, help, style, ...rest } = props;
  const d = useDir();
  return (
    <View style={{ marginBottom: 12 }}>
      {label ? <Txt style={{ fontWeight: '700', marginBottom: 6 }}>{label}</Txt> : null}
      <TextInput placeholderTextColor="#9AA6B2" autoCorrect={false} autoCapitalize="none" style={[s.input, { textAlign: d.ta }, style]} {...rest} />
      {help ? <Txt style={{ color: C.dim, fontSize: 13, marginTop: 4, lineHeight: 18 }}>{help}</Txt> : null}
    </View>
  );
}

export function Bullet({ n, text }: { n: number | string; text: string }) {
  const d = useDir();
  return (
    <View style={{ flexDirection: d.row, gap: 10, marginBottom: 10, alignItems: 'flex-start' }}>
      <View style={s.num}>
        <Text style={{ color: '#fff', fontWeight: '800', fontSize: 13 }}>{n}</Text>
      </View>
      <Txt style={{ flex: 1 }}>{text}</Txt>
    </View>
  );
}

const s = StyleSheet.create({
  header: { alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingVertical: 12, backgroundColor: C.card, borderBottomWidth: 1, borderColor: C.line },
  title: { color: C.text, fontSize: 18, fontWeight: '800', flex: 1, textAlign: 'center' },
  card: { borderRadius: 14, padding: 14, marginBottom: 12, borderWidth: 1 },
  cardTitle: { color: C.dim, fontSize: 13, fontWeight: '800', marginBottom: 8 },
  btn: { paddingVertical: 14, borderRadius: 12, alignItems: 'center', borderWidth: 1.5 },
  chip: { borderWidth: 1, borderColor: C.line, backgroundColor: C.card, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 8 },
  input: { backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 12, fontSize: 17, color: C.text },
  num: { width: 24, height: 24, borderRadius: 12, backgroundColor: C.brand, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
});
