import React, { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import { useAppState } from '../state/AppState';
import { Btn, Bullet, Card, Chip, Field, Screen, Txt, useDir } from '../ui/kit';
import { C } from '../ui/theme';
import { Elm } from '../core/elm';
import { TcpTransport } from '../state/tcpTransport';
import { BleTransport, ensureBlePermissions, FoundDevice, looksLikeObd, scanDevices, waitPoweredOn } from '../state/bleTransport';

export default function ConnectScreen() {
  const app = useAppState();
  const { t, settings, update, go } = app;
  const d = useDir();
  const [host, setHost] = useState(settings.host);
  const [port, setPort] = useState(String(settings.port));
  const [devices, setDevices] = useState<FoundDevice[]>([]);
  const [scanning, setScanning] = useState(false);
  const [sel, setSel] = useState<string | null>(null);
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const stopScan = useRef<null | (() => void)>(null);

  useEffect(() => () => stopScan.current?.(), []);
  useEffect(() => {
    setHost(settings.host);
    setPort(String(settings.port));
  }, [settings.host, settings.port]);

  const scan = async () => {
    setErr('');
    if (!(await ensureBlePermissions())) return setErr(t('ble_perm_denied'));
    if (!(await waitPoweredOn())) return setErr(t('ble_off'));
    setDevices([]);
    setScanning(true);
    stopScan.current?.();
    stopScan.current = scanDevices((dev) => setDevices((prev) => [...prev, dev].sort((a, b) => Number(looksLikeObd(b.name)) - Number(looksLikeObd(a.name)) || (b.rssi ?? -999) - (a.rssi ?? -999))), 12000);
    setTimeout(() => setScanning(false), 12000);
  };

  const connect = async () => {
    setErr('');
    app.closeLink();
    stopScan.current?.();
    setScanning(false);
    let elm: Elm;
    try {
      setBusy(t('connecting'));
      if (settings.adapter === 'wifi') {
        const p = parseInt(port, 10) || 35000;
        update({ host: host.trim(), port: p });
        elm = new Elm(new TcpTransport());
        await elm.connect(host.trim(), p);
      } else {
        if (!sel) return;
        elm = new Elm(new BleTransport(sel));
        await elm.connect('', 0);
      }
      setBusy(t('init_car'));
      await elm.init();
      app.elm.current = elm;
      setBusy('');
      go('scan');
    } catch (e) {
      app.closeLink();
      setBusy('');
      setErr(`${t('conn_failed')}: ${e instanceof Error ? e.message : String(e)}`);
    }
  };

  return (
    <Screen
      title={t('connect_title')}
      onBack={() => go('home')}
      footer={<Btn label={busy || t('connect')} busy={!!busy} disabled={settings.adapter === 'ble' && !sel} onPress={connect} />}>
      <View style={{ flexDirection: d.row, gap: 8, marginBottom: 14 }}>
        <Chip label={t('adapter_wifi')} active={settings.adapter === 'wifi'} onPress={() => update({ adapter: 'wifi' })} />
        <Chip label={t('adapter_ble')} active={settings.adapter === 'ble'} onPress={() => update({ adapter: 'ble' })} />
      </View>

      <Card title={t('prep_title')}>
        <Bullet n={1} text={t('prep_1')} />
        <Bullet n={2} text={t('prep_2')} />
        <Bullet n={3} text={settings.adapter === 'wifi' ? t('prep_3_wifi') : t('prep_3_ble')} />
      </Card>

      {settings.adapter === 'wifi' ? (
        <Card>
          <Field label={t('ip')} value={host} onChangeText={setHost} keyboardType="numbers-and-punctuation" />
          <Field label={t('port')} value={port} onChangeText={setPort} keyboardType="number-pad" />
        </Card>
      ) : (
        <Card>
          <Btn label={scanning ? t('scanning') : t('scan_ble')} kind="ghost" busy={scanning} onPress={scan} />
          <View style={{ marginTop: 10 }}>
            {devices.length === 0 && !scanning ? <Txt style={{ color: C.dim, fontSize: 13 }}>{t('no_devices')}</Txt> : null}
            {devices.map((dv) => (
              <Pressable
                key={dv.id}
                onPress={() => setSel(dv.id)}
                style={{ flexDirection: d.row, alignItems: 'center', justifyContent: 'space-between', padding: 12, borderRadius: 10, marginTop: 6, borderWidth: 1.5, borderColor: sel === dv.id ? C.brand : C.line, backgroundColor: sel === dv.id ? C.brandSoft : C.card }}>
                <Text style={{ fontSize: 16, fontWeight: '600', color: C.text }}>{dv.name}</Text>
                <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
                  {looksLikeObd(dv.name) ? <Text style={{ color: C.ok, fontWeight: '800', fontSize: 12 }}>{t('obd_tag')}</Text> : null}
                  <Text style={{ color: C.dim, fontSize: 12 }}>{dv.rssi ?? ''} dBm</Text>
                </View>
              </Pressable>
            ))}
          </View>
          {Platform.OS === 'ios' ? <Txt style={{ color: C.dim, fontSize: 12, marginTop: 10, lineHeight: 18 }}>{t('classic_note')}</Txt> : null}
        </Card>
      )}
      {err ? (
        <Card tone="bad">
          <Txt style={{ color: C.bad }}>{err}</Txt>
        </Card>
      ) : null}
    </Screen>
  );
}
