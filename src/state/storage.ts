import { Directory, File, Paths } from 'expo-file-system';
import type { Lang } from '../i18n';
import type { Evidence } from '../odo/collect';
import type { Report, UserInput } from '../odo/analyze';

export type AdapterType = 'wifi' | 'ble';
export type Settings = { lang: Lang | null; unit: 'km' | 'mi'; host: string; port: number; adapter: AdapterType };
export const DEFAULT_SETTINGS: Settings = { lang: null, unit: 'km', host: '192.168.0.10', port: 35000, adapter: 'wifi' };

export type SavedReport = { id: string; createdAt: string; evidence: Evidence; input: UserInput; report: Report };

const settingsFile = () => new File(Paths.document, 'settings.json');
const reportsDir = () => {
  const d = new Directory(Paths.document, 'reports');
  if (!d.exists) d.create();
  return d;
};

export function loadSettings(): Settings {
  try {
    const f = settingsFile();
    if (f.exists) return { ...DEFAULT_SETTINGS, ...JSON.parse(f.textSync()) };
  } catch {
    /* default */
  }
  return DEFAULT_SETTINGS;
}

export function saveSettings(s: Settings) {
  const f = settingsFile();
  if (!f.exists) f.create();
  f.writeSync(JSON.stringify(s));
}

export function saveReport(r: SavedReport) {
  const f = new File(reportsDir(), `${r.id}.json`);
  if (!f.exists) f.create();
  f.writeSync(JSON.stringify(r));
}

export function listReports(): SavedReport[] {
  try {
    return reportsDir()
      .list()
      .filter((x): x is File => x instanceof File && x.name.endsWith('.json'))
      .map((f) => {
        try {
          return JSON.parse(f.textSync()) as SavedReport;
        } catch {
          return null;
        }
      })
      .filter((x): x is SavedReport => !!x)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch {
    return [];
  }
}

export function deleteReport(id: string) {
  const f = new File(reportsDir(), `${id}.json`);
  if (f.exists) f.delete();
}
