import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useAppState } from '../state/AppState';
import { Btn, Card, Chip, Field, Screen, Txt, useDir } from '../ui/kit';
import { C } from '../ui/theme';
import { analyze, MI, WEAR_ITEMS, WearItem, WearLevel } from '../odo/analyze';
import { saveReport } from '../state/storage';

export default function ClaimScreen() {
  const app = useAppState();
  const { t, settings, update, go, evidence } = app;
  const d = useDir();
  const [claim, setClaim] = useState('');
  const [records, setRecords] = useState('');
  const [wear, setWear] = useState<Partial<Record<WearItem, WearLevel>>>({});
  const [err, setErr] = useState('');

  useEffect(() => {
    if (!evidence) go('home');
  }, [evidence, go]);
  if (!evidence) return null;

  const num = (s: string) => parseFloat(s.replace(/[^\d.]/g, ''));
  const submit = () => {
    const claimed = num(claim);
    if (!(claimed > 0)) return setErr(t('claim_invalid'));
    const recs = records
      .split(/[,،\n]/)
      .map(num)
      .filter((x) => x > 0)
      .map((x) => (settings.unit === 'mi' ? x * MI : x));
    const input = { claimed, unit: settings.unit, serviceRecordsKm: recs, wear };
    const report = analyze(evidence, input);
    const saved = { id: `${Date.now()}`, createdAt: new Date().toISOString(), evidence, input, report };
    saveReport(saved);
    app.setCurrent(saved);
    go('report');
  };

  return (
    <Screen title={t('claim_title')} onBack={() => go('home')} footer={<Btn label={t('analyze')} onPress={submit} />}>
      <Card>
        <Field
          label={t('claim_label')}
          help={t('claim_help')}
          value={claim}
          onChangeText={(v) => {
            setClaim(v);
            setErr('');
          }}
          keyboardType="number-pad"
          placeholder="60000"
          style={{ fontSize: 26, fontWeight: '800' }}
        />
        <View style={{ flexDirection: d.row, gap: 8 }}>
          <Chip label={t('km')} active={settings.unit === 'km'} onPress={() => update({ unit: 'km' })} />
          <Chip label={t('mi')} active={settings.unit === 'mi'} onPress={() => update({ unit: 'mi' })} />
        </View>
        {err ? <Txt style={{ color: C.bad, marginTop: 8 }}>{err}</Txt> : null}
      </Card>

      <Card>
        <Field label={t('records_label')} help={t('records_help')} value={records} onChangeText={setRecords} keyboardType="numbers-and-punctuation" placeholder="45000, 52000" />
      </Card>

      <Card title={t('wear_title')}>
        <Txt style={{ color: C.dim, fontSize: 13, marginBottom: 10 }}>{t('wear_help')}</Txt>
        {WEAR_ITEMS.map((w) => (
          <View key={w} style={{ marginBottom: 12 }}>
            <Txt style={{ fontWeight: '600', marginBottom: 6 }}>{t(`w_${w}`)}</Txt>
            <View style={{ flexDirection: d.row, gap: 6 }}>
              {([0, 1, 2] as WearLevel[]).map((lv) => (
                <Chip
                  key={lv}
                  label={t(`wear_${lv}`)}
                  active={wear[w] === lv}
                  color={lv === 2 ? C.bad : lv === 1 ? C.warn : C.ok}
                  onPress={() => setWear((p) => ({ ...p, [w]: p[w] === lv ? undefined : lv }))}
                />
              ))}
            </View>
          </View>
        ))}
      </Card>
    </Screen>
  );
}
