import React from 'react';
import { Text, View } from 'react-native';
import { useAppState } from '../state/AppState';
import { Btn, Bullet, Card, Chip, Screen, Txt, useDir } from '../ui/kit';
import { C } from '../ui/theme';
import { LANGS } from '../i18n';

export default function HomeScreen() {
  const { t, go, settings, update } = useAppState();
  const d = useDir();
  return (
    <Screen title={t('app_name')}>
      <View style={{ alignItems: 'center', paddingVertical: 18 }}>
        <View style={{ width: 84, height: 84, borderRadius: 22, backgroundColor: C.brand, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: '#fff', fontSize: 30, fontWeight: '900' }}>km</Text>
        </View>
        <Text style={{ fontSize: 28, fontWeight: '900', color: C.text, marginTop: 12 }}>{t('app_name')}</Text>
        <Txt style={{ textAlign: 'center', color: C.dim, marginTop: 6 }}>{t('tagline')}</Txt>
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 8, marginBottom: 16 }}>
        {LANGS.map((l) => (
          <Chip key={l.code} label={l.label} active={settings.lang === l.code} onPress={() => update({ lang: l.code })} />
        ))}
      </View>
      <View style={{ gap: 10, marginBottom: 16 }}>
        <Btn label={t('start_check')} onPress={() => go('connect')} />
        <Btn label={t('history')} kind="ghost" onPress={() => go('history')} />
        <Btn label={t('settings')} kind="ghost" onPress={() => go('settings')} />
      </View>
      <Card title={t('how_title')}>
        <Bullet n={1} text={t('how_1')} />
        <Bullet n={2} text={t('how_2')} />
        <Bullet n={3} text={t('how_3')} />
      </Card>
      <Txt style={{ color: C.dim, fontSize: 12, lineHeight: 18, textAlign: d.ta }}>{t('disclaimer')}</Txt>
    </Screen>
  );
}
