import { PermissionsAndroid, Platform } from 'react-native';
import { BleManager, Characteristic, Device, State, Subscription } from 'react-native-ble-plx';
import type { Transport } from '../core/elm';
import { b64ToLatin1, latin1ToB64 } from './b64';

let manager: BleManager | null = null;
export const bleManager = () => (manager ||= new BleManager());

const STANDARD = ['1800', '1801', '180a', '180f', '1805', '180d'];
const short = (u: string) => (u.length > 8 ? u.slice(4, 8) : u).toLowerCase();

export type FoundDevice = { id: string; name: string; rssi: number | null };

export async function ensureBlePermissions(): Promise<boolean> {
  if (Platform.OS !== 'android') return true;
  const api = typeof Platform.Version === 'number' ? Platform.Version : parseInt(String(Platform.Version), 10);
  const perms =
    api >= 31
      ? [PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN, PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT]
      : [PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION];
  const res = await PermissionsAndroid.requestMultiple(perms);
  return perms.every((p) => res[p] === PermissionsAndroid.RESULTS.GRANTED);
}

export async function waitPoweredOn(timeoutMs = 6000): Promise<boolean> {
  const m = bleManager();
  if ((await m.state()) === State.PoweredOn) return true;
  return new Promise((resolve) => {
    const t = setTimeout(() => {
      sub.remove();
      resolve(false);
    }, timeoutMs);
    const sub = m.onStateChange((s) => {
      if (s === State.PoweredOn) {
        clearTimeout(t);
        sub.remove();
        resolve(true);
      }
    }, true);
  });
}

/** Scan for BLE devices; OBD adapters usually advertise names like OBDII, IOS-Vlink, OBDLink, Vgate, ELM327. */
export function scanDevices(onFound: (d: FoundDevice) => void, ms = 10000): () => void {
  const m = bleManager();
  const seen = new Set<string>();
  m.startDeviceScan(null, { allowDuplicates: false }, (err, dev) => {
    if (err || !dev) return;
    if (seen.has(dev.id)) return;
    const name = dev.name || dev.localName || '';
    if (!name) return;
    seen.add(dev.id);
    onFound({ id: dev.id, name, rssi: dev.rssi ?? null });
  });
  const t = setTimeout(() => m.stopDeviceScan(), ms);
  return () => {
    clearTimeout(t);
    m.stopDeviceScan();
  };
}

export const looksLikeObd = (name: string) => /obd|elm|vlink|v-link|vgate|icar|obdlink|veepeak|konnwei|kiwi|carista|scan/i.test(name);

export class BleTransport implements Transport {
  private device: Device | null = null;
  private svc = '';
  private rx = '';
  private tx = '';
  private withResponse = false;
  private subs: Subscription[] = [];
  private dataCb?: (c: string) => void;
  private closeCb?: (e?: Error) => void;
  private writeChain: Promise<unknown> = Promise.resolve();

  constructor(private deviceId: string) {}

  async connect(_host: string, _port: number, timeoutMs: number) {
    const m = bleManager();
    m.stopDeviceScan();
    const dev = await m.connectToDevice(this.deviceId, { timeout: timeoutMs });
    await dev.discoverAllServicesAndCharacteristics();
    if (Platform.OS === 'android') {
      try {
        await dev.requestMTU(185);
      } catch {
        /* keep default MTU */
      }
    }
    const pick = await this.findChannel(dev);
    if (!pick) throw new Error('This Bluetooth device does not look like an ELM327 OBD adapter.');
    Object.assign(this, pick);
    this.device = dev;
    this.subs.push(
      dev.monitorCharacteristicForService(this.svc, this.rx, (err, c) => {
        if (err) return;
        if (c?.value) this.dataCb?.(b64ToLatin1(c.value));
      }),
    );
    this.subs.push(m.onDeviceDisconnected(this.deviceId, (e) => this.closeCb?.(e ?? undefined)));
  }

  private async findChannel(dev: Device) {
    const services = await dev.services();
    const candidates: { svc: string; rx: string; tx: string; withResponse: boolean; score: number }[] = [];
    for (const s of services) {
      if (STANDARD.includes(short(s.uuid))) continue;
      const chars: Characteristic[] = await dev.characteristicsForService(s.uuid);
      const rx = chars.find((c) => c.isNotifiable || c.isIndicatable);
      const tx = chars.find((c) => c.isWritableWithoutResponse) || chars.find((c) => c.isWritableWithResponse);
      if (!rx || !tx) continue;
      let score = 1;
      if (['fff0', 'ffe0', '18f0'].includes(short(s.uuid))) score += 2;
      candidates.push({ svc: s.uuid, rx: rx.uuid, tx: tx.uuid, withResponse: !tx.isWritableWithoutResponse, score });
    }
    candidates.sort((a, b) => b.score - a.score);
    return candidates[0] || null;
  }

  write(data: string) {
    const dev = this.device;
    if (!dev) return;
    const chunks: string[] = [];
    for (let i = 0; i < data.length; i += 20) chunks.push(data.slice(i, i + 20));
    this.writeChain = this.writeChain.then(async () => {
      for (const c of chunks) {
        const b = latin1ToB64(c);
        try {
          if (this.withResponse) await dev.writeCharacteristicWithResponseForService(this.svc, this.tx, b);
          else await dev.writeCharacteristicWithoutResponseForService(this.svc, this.tx, b);
        } catch (e) {
          this.closeCb?.(e instanceof Error ? e : new Error(String(e)));
          return;
        }
      }
    });
  }

  onData(cb: (c: string) => void) {
    this.dataCb = cb;
  }
  onClose(cb: (e?: Error) => void) {
    this.closeCb = cb;
  }
  close() {
    this.subs.forEach((s) => s.remove());
    this.subs = [];
    if (this.device) bleManager().cancelDeviceConnection(this.device.id).catch(() => undefined);
    this.device = null;
  }
}
