import React from 'react';
import { View } from 'react-native';
import { useAppState } from '../state/AppState';
import { Card, Chip, Screen, Txt, useDir } from '../ui/kit';
import { C } from '../ui/theme';
import { LANGS } from '../i18n';

export default function SettingsScreen() {
  const { t, go, settings, update } = useAppState();
  const d = useDir();
  return (
    <Screen title={t('settings')} onBack={() => go('home')}>
      <Card title={t('language')}>
        <View style={{ flexDirection: d.row, gap: 8, flexWrap: 'wrap' }}>
          {LANGS.map((l) => (
            <Chip key={l.code} label={l.label} active={settings.lang === l.code} onPress={() => update({ lang: l.code })} />
          ))}
        </View>
      </Card>
      <Card title={t('units')}>
        <View style={{ flexDirection: d.row, gap: 8 }}>
          <Chip label={t('km')} active={settings.unit === 'km'} onPress={() => update({ unit: 'km' })} />
          <Chip label={t('mi')} active={settings.unit === 'mi'} onPress={() => update({ unit: 'mi' })} />
        </View>
      </Card>
      <Card>
        <Txt style={{ color: C.dim, fontSize: 13, lineHeight: 19 }}>{t('disclaimer')}</Txt>
        <Txt style={{ color: C.dim, fontSize: 12, marginTop: 10 }}>OdoCheck v1.0</Txt>
      </Card>
    </Screen>
  );
}
