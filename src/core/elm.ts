// ELM327 driver (WiFi / TCP) with a serialized command queue and safety whitelists.
import { parseFrames } from './isotp';

export interface Transport {
  connect(host: string, port: number, timeoutMs: number): Promise<void>;
  write(data: string): void;
  onData(cb: (chunk: string) => void): void;
  onClose(cb: (err?: Error) => void): void;
  close(): void;
}

/** Services the app may send. 0x04 (clear DTCs) is only reachable through clearDtcs(). */
const READ_SERVICES = new Set([0x01, 0x02, 0x03, 0x06, 0x07, 0x09, 0x0a, 0x1a, 0x21, 0x22, 0x3e]);

const SAFE_AT = new RegExp(
  '^(Z|WS|D|E[01]|L[01]|S[01]|H[01]|SPA?[0-9A-C]|DPN?|I|@1|RV|SH[0-9A-F]{3}|SH[0-9A-F]{6}|SH[0-9A-F]{8}|' +
    'CRA[0-9A-F]{3}|CRA|AR|ST[0-9A-F]{2}|AT[012]|CAF[01]|CEA[0-9A-F]{2}|CEA|CFC[01]|M0|PC)$',
);

const ELM_ERRORS = ['NO DATA', 'CAN ERROR', 'UNABLE TO CONNECT', 'BUFFER FULL', 'STOPPED', 'BUS BUSY', 'BUS ERROR',
  'FB ERROR', 'DATA ERROR', '<RX ERROR', 'ACT ALERT', 'LV RESET', 'ERROR', '?'];

export type Responses = Record<string, Uint8Array>;
export type ReqResult = { msgs: Responses; error: string | null; lines: string[] };
export type ElmInfo = { version: string; voltage: string; protocol: string; protocolNum: string };

export class ElmError extends Error {}

export class Elm {
  private buf = '';
  private waiter: ((text: string) => void) | null = null;
  private chain: Promise<unknown> = Promise.resolve();
  private state = { sh: '7DF', cra: null as string | null, st: null as string | null };
  headerLen = 3;
  connected = false;
  info: ElmInfo = { version: '', voltage: '', protocol: '', protocolNum: '0' };
  onDisconnect?: (err?: Error) => void;
  onTraffic?: (tx: string, rx: string[], ms: number) => void;

  constructor(private transport: Transport) {
    transport.onData((chunk) => {
      this.buf += chunk;
      if (this.waiter && this.buf.includes('>')) {
        const text = this.buf;
        this.buf = '';
        const w = this.waiter;
        this.waiter = null;
        w(text);
      }
    });
    transport.onClose((err) => {
      const was = this.connected;
      this.connected = false;
      if (this.waiter) {
        const w = this.waiter;
        this.waiter = null;
        w('\u0000CLOSED');
      }
      if (was) this.onDisconnect?.(err);
    });
  }

  async connect(host: string, port: number) {
    await this.transport.connect(host, port, 8000);
    this.connected = true;
  }

  close() {
    this.connected = false;
    this.transport.close();
  }

  /** Serialize every command: the ELM327 handles one at a time. */
  private enqueue<T>(fn: () => Promise<T>): Promise<T> {
    const p = this.chain.then(fn, fn);
    this.chain = p.catch(() => undefined);
    return p;
  }

  private raw(cmd: string, timeoutMs: number): Promise<string[]> {
    return this.enqueue(
      () =>
        new Promise<string[]>((resolve, reject) => {
          if (!this.connected) return reject(new ElmError('Not connected'));
          const t0 = Date.now();
          this.buf = '';
          const timer = setTimeout(() => {
            this.waiter = null;
            reject(new ElmError(`Timeout waiting for adapter (${cmd})`));
          }, timeoutMs);
          this.waiter = (text) => {
            clearTimeout(timer);
            if (text === '\u0000CLOSED') return reject(new ElmError('Connection closed'));
            const lines = text
              .replace(/>/g, '')
              .replace(/\u0000/g, '')
              .split(/[\r\n]+/)
              .map((l) => l.trim())
              .filter((l) => l && l.toUpperCase() !== cmd.toUpperCase() && l.toUpperCase() !== 'SEARCHING...' && !l.toUpperCase().startsWith('BUS INIT'));
            this.onTraffic?.(cmd, lines, Date.now() - t0);
            resolve(lines);
          };
          this.transport.write(cmd + '\r');
        }),
    );
  }

  at(cmd: string, timeoutMs = 3000) {
    const c = cmd.toUpperCase().replace(/\s/g, '');
    if (!SAFE_AT.test(c)) throw new ElmError(`Blocked AT command: AT${c}`);
    return this.raw('AT' + c, timeoutMs);
  }

  private async query(payload: string, timeoutMs: number, allowClear = false): Promise<ReqResult> {
    const p = payload.toUpperCase().replace(/\s/g, '');
    if (!/^([0-9A-F]{2})+$/.test(p)) throw new ElmError(`Bad request ${payload}`);
    const svc = parseInt(p.slice(0, 2), 16);
    if (!(READ_SERVICES.has(svc) || (allowClear && svc === 0x04))) throw new ElmError(`Blocked service ${p.slice(0, 2)}`);
    const lines = await this.raw(p, timeoutMs);
    for (const l of lines) {
      const u = l.toUpperCase();
      const e = ELM_ERRORS.find((x) => u === x || u.startsWith(x));
      if (e) return { msgs: {}, error: e, lines };
    }
    const parsed = parseFrames(lines, this.headerLen);
    const msgs: Responses = {};
    let pending = false;
    for (const h of Object.keys(parsed)) {
      const good = parsed[h].filter((m) => !(m.length >= 3 && m[0] === 0x7f && m[2] === 0x78));
      if (good.length) msgs[h] = good[good.length - 1];
      else pending = true;
    }
    return { msgs, error: !Object.keys(msgs).length && pending ? 'PENDING' : null, lines };
  }

  async request(payload: string, timeoutMs = 4000): Promise<ReqResult> {
    let r = await this.query(payload, timeoutMs);
    for (let i = 0; i < 2 && r.error === 'PENDING'; i++) {
      await sleep(400);
      r = await this.query(payload, timeoutMs);
    }
    return r;
  }

  /** Mode 04. Only called after an explicit user confirmation in the UI. */
  async clearDtcsConfirmed(): Promise<ReqResult> {
    await this.broadcast();
    return this.query('04', 8000, true);
  }

  async init(protocol = '0') {
    await this.at('Z', 6000);
    await sleep(800);
    for (const c of ['E0', 'L0', 'S0', 'H1', 'CAF1', 'AT1']) await this.at(c);
    await this.at('SP' + protocol);
    this.state = { sh: '7DF', cra: null, st: null };
    this.info.version = (await this.at('I')).join(' ');
    this.info.voltage = (await this.at('RV')).join(' ');
    const first = await this.request('0100', 15000);
    if (first.error) throw new ElmError(`Car not responding (${first.error}). Is the car in READY / ignition ON?`);
    this.info.protocol = (await this.at('DP')).join(' ');
    const dpn = (await this.at('DPN')).join('').replace(/^A/, '');
    this.info.protocolNum = dpn.slice(-1) || protocol;
    this.headerLen = ['7', '9', 'B'].includes(this.info.protocolNum) ? 8 : 3;
    await this.at('SP' + this.info.protocolNum);
    return first;
  }

  async voltage(): Promise<number | null> {
    const l = (await this.at('RV')).join('');
    const v = parseFloat(l.replace(/[^0-9.]/g, ''));
    return isNaN(v) ? null : v;
  }

  async target(req: string, resp: string | null) {
    if (this.state.sh !== req) {
      await this.at('SH' + req);
      this.state.sh = req;
    }
    if (resp === null) {
      if (this.state.cra !== null) {
        await this.at('AR');
        this.state.cra = null;
      }
    } else if (this.state.cra !== resp) {
      await this.at('CRA' + resp);
      this.state.cra = resp;
    }
  }

  broadcast() {
    return this.target('7DF', null);
  }

  async setTimeoutHex(st: string) {
    if (this.state.st !== st) {
      await this.at('ST' + st);
      this.state.st = st;
    }
  }
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
export const respIdFor = (req: string) => (parseInt(req, 16) + 8).toString(16).toUpperCase().padStart(3, '0');
