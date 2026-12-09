import TcpSocket from 'react-native-tcp-socket';
import type { Transport } from '../core/elm';

type Sock = ReturnType<typeof TcpSocket.createConnection>;

export class TcpTransport implements Transport {
  private sock: Sock | null = null;
  private dataCb?: (c: string) => void;
  private closeCb?: (e?: Error) => void;

  connect(host: string, port: number, timeoutMs: number) {
    return new Promise<void>((resolve, reject) => {
      let done = false;
      const timer = setTimeout(() => {
        if (done) return;
        done = true;
        this.sock?.destroy();
        reject(new Error(`Could not reach adapter at ${host}:${port}. Is the phone on the adapter's WiFi?`));
      }, timeoutMs);
      const s = TcpSocket.createConnection({ host, port, connectTimeout: timeoutMs }, () => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        s.setNoDelay(true);
        resolve();
      });
      this.sock = s;
      s.on('data', (d) => this.dataCb?.(typeof d === 'string' ? d : bufToStr(d as unknown as Uint8Array)));
      s.on('error', (e) => {
        if (!done) {
          done = true;
          clearTimeout(timer);
          reject(e);
        } else this.closeCb?.(e);
      });
      s.on('close', () => this.closeCb?.());
    });
  }

  write(data: string) {
    this.sock?.write(data);
  }
  onData(cb: (c: string) => void) {
    this.dataCb = cb;
  }
  onClose(cb: (e?: Error) => void) {
    this.closeCb = cb;
  }
  close() {
    this.sock?.destroy();
    this.sock = null;
  }
}

function bufToStr(b: Uint8Array) {
  let s = '';
  for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
  return s;
}
