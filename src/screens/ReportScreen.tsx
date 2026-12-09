import React, { useEffect, useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { useAppState } from '../state/AppState';
import { Btn, Card, Row, Screen, Txt, useDir } from '../ui/kit';
import { C } from '../ui/theme';
import { reportHtml } from '../odo/pdf';

const TONE = { low: 'ok', medium: 'warn', high: 'bad', inconclusive: 'info' } as const;
const ICON = { ok: '✓', info: 'i', warn: '!', bad: '✕' } as const;

export default function ReportScreen() {
  const app = useAppState();
  const { t, go, current, rtl, lang } = app;
  const d = useDir();
  const [busy, setBusy] = useState(false);
  const [showRaw, setShowRaw] = useState(false);
  useEffect(() => {
    if (!current) go('home');
  }, [current, go]);
  if (!current) return null;
  const { report, evidence: ev, input } = current;
  const tone = TONE[report.verdict];
  const color = { ok: C.ok, warn: C.warn, bad: C.bad, info: C.info }[tone];

  const exportPdf = async () => {
    setBusy(true);
    try {
      const { uri } = await Print.printToFileAsync({ html: reportHtml(current, t, rtl, lang) });
      if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: t('report_title') });
    } catch (e) {
      Alert.alert('PDF', e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen
      title={t('report_title')}
      onBack={() => go('home')}
      footer={
        <View style={{ gap: 8 }}>
          <Btn label={t('export_pdf')} busy={busy} onPress={exportPdf} />
          <Btn label={t('new_check')} kind="ghost" onPress={() => { app.setEvidence(null); go('connect'); }} />
        </View>
      }>
      <Card tone={tone}>
        <Txt style={{ fontSize: 24, fontWeight: '900', color, lineHeight: 30 }}>{t(`verdict_${report.verdict}`)}</Txt>
        <Txt style={{ marginTop: 6 }}>{t(`verdict_${report.verdict}_d`)}</Txt>
      </Card>

      <Card title={t('vehicle')}>
        <Row label={t('vin')} value={ev.vin || '-'} />
        <Row label={t('model_year')} value={ev.modelYear ?? '-'} />
        <Row label={t('claimed')} value={`${input.claimed.toLocaleString('en-US')} ${input.unit === 'mi' ? t('mi') : t('km')}`} />
        <Row label={t('checks_available')} value={report.strongChecks} />
        <Row label={t('ecus')} value={ev.responders.join(', ') || '-'} />
        <Row label={t('checked_on')} value={new Date(current.createdAt).toLocaleString()} />
      </Card>

      <Txt style={{ fontWeight: '800', fontSize: 17, marginBottom: 8 }}>{t('findings')}</Txt>
      {report.findings.map((f, i) => {
        const fc = { ok: C.ok, info: C.info, warn: C.warn, bad: C.bad }[f.level];
        return (
          <Card key={f.id + i} tone={f.level}>
            <View style={{ flexDirection: d.row, gap: 10, alignItems: 'flex-start' }}>
              <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: fc, alignItems: 'center', justifyContent: 'center', marginTop: 2 }}>
                <Text style={{ color: '#fff', fontWeight: '900', fontSize: 13 }}>{ICON[f.level]}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Txt style={{ fontWeight: '800', color: fc }}>{t(`f_${f.id}_t`, f.params)}</Txt>
                <Txt style={{ marginTop: 3 }}>{t(`f_${f.id}_d`, f.params)}</Txt>
              </View>
            </View>
          </Card>
        );
      })}

      <Pressable onPress={() => setShowRaw(!showRaw)}>
        <Txt style={{ color: C.brand, fontWeight: '700', marginVertical: 8 }}>{t('raw_data')} {showRaw ? '▲' : '▼'}</Txt>
      </Pressable>
      {showRaw ? (
        <Card>
          <Text selectable style={{ fontFamily: 'Menlo', fontSize: 11, color: C.text }}>
            {`${ev.adapter} | ${ev.protocol}\n` + Object.entries(ev.raw).map(([k, v]) => `${k}: ${v}`).join('\n') + (ev.errors.length ? `\n\n${ev.errors.join('\n')}` : '')}
          </Text>
        </Card>
      ) : null}
      <Txt style={{ color: C.dim, fontSize: 12, lineHeight: 18, marginTop: 8 }}>{t('disclaimer')}</Txt>
    </Screen>
  );
}
