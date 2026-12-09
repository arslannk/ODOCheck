import React, { useEffect, useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { useAppState } from '../state/AppState';
import { Card, Screen, Txt, useDir } from '../ui/kit';
import { C } from '../ui/theme';
import { deleteReport, listReports, SavedReport } from '../state/storage';

const VC = { low: C.ok, medium: C.warn, high: C.bad, inconclusive: C.info };

export default function HistoryScreen() {
  const app = useAppState();
  const { t, go } = app;
  const d = useDir();
  const [items, setItems] = useState<SavedReport[]>([]);
  useEffect(() => setItems(listReports()), []);

  return (
    <Screen title={t('saved_reports')} onBack={() => go('home')}>
      {items.length === 0 ? <Txt style={{ color: C.dim }}>{t('no_reports')}</Txt> : null}
      {items.map((r) => (
        <Pressable
          key={r.id}
          onPress={() => { app.setCurrent(r); go('report'); }}
          onLongPress={() =>
            Alert.alert(t('delete'), r.evidence.vin || r.id, [
              { text: t('cancel'), style: 'cancel' },
              { text: t('delete'), style: 'destructive', onPress: () => { deleteReport(r.id); setItems(listReports()); } },
            ])
          }>
          <Card>
            <View style={{ flexDirection: d.row, justifyContent: 'space-between', alignItems: 'center' }}>
              <View style={{ flex: 1 }}>
                <Txt style={{ fontWeight: '800' }}>{r.evidence.vin || '—'}</Txt>
                <Txt style={{ color: C.dim, fontSize: 13 }}>
                  {new Date(r.createdAt).toLocaleDateString()} · {r.input.claimed.toLocaleString('en-US')} {r.input.unit === 'mi' ? t('mi') : t('km')}
                </Txt>
              </View>
              <Text style={{ color: VC[r.report.verdict], fontWeight: '800' }}>{t(`verdict_${r.report.verdict}`)}</Text>
            </View>
          </Card>
        </Pressable>
      ))}
    </Screen>
  );
}
