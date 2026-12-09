import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { useKeepAwake } from 'expo-keep-awake';
import { useAppState } from '../state/AppState';
import { Btn, Card, Screen, Txt, useDir } from '../ui/kit';
import { C } from '../ui/theme';
import { collectEvidence, Step } from '../odo/collect';

const STEPS: Step[] = ['pids', 'vin', 'odometer', 'counters', 'runtime', 'freeze'];

export default function ScanScreen() {
  useKeepAwake();
  const app = useAppState();
  const { t, go } = app;
  const d = useDir();
  const [step, setStep] = useState<Step | null>(null);
  const [err, setErr] = useState('');
  const started = useRef(false);

  const run = async () => {
    const elm = app.elm.current;
    if (!elm) return go('connect');
    setErr('');
    try {
      const ev = await collectEvidence(elm, setStep);
      app.setEvidence(ev);
      app.closeLink();
      go('claim');
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  };

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const idx = step ? STEPS.indexOf(step) : -1;
  return (
    <Screen title={t('scan_title')} onBack={() => { app.closeLink(); go('connect'); }}>
      <Card>
        {STEPS.map((s, i) => {
          const done = step === 'done' || i < idx;
          const active = i === idx && step !== 'done';
          return (
            <View key={s} style={{ flexDirection: d.row, alignItems: 'center', gap: 12, paddingVertical: 10 }}>
              <View style={{ width: 26, alignItems: 'center' }}>
                {done ? <Text style={{ color: C.ok, fontSize: 18, fontWeight: '900' }}>✓</Text> : active ? <ActivityIndicator color={C.brand} /> : <Text style={{ color: C.line, fontSize: 18 }}>●</Text>}
              </View>
              <Txt style={{ flex: 1, color: done || active ? C.text : C.dim, fontWeight: active ? '700' : '400' }}>{t(`step_${s}`)}</Txt>
            </View>
          );
        })}
      </Card>
      {err ? (
        <Card tone="bad" title={t('scan_failed')}>
          <Txt style={{ color: C.bad, marginBottom: 10 }}>{err}</Txt>
          <Btn label={t('retry')} onPress={() => go('connect')} />
        </Card>
      ) : null}
    </Screen>
  );
}
