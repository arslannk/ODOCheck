import type { SavedReport } from '../state/storage';
import type { TFn } from '../i18n';

const esc = (s: string | number) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const COLORS: Record<string, [string, string]> = {
  ok: ['#1E8E5A', '#E5F5EC'], info: ['#3A6EA5', '#E8F0F9'], warn: ['#B7791F', '#FDF3E1'], bad: ['#C53030', '#FDECEC'],
  low: ['#1E8E5A', '#E5F5EC'], medium: ['#B7791F', '#FDF3E1'], high: ['#C53030', '#FDECEC'], inconclusive: ['#3A6EA5', '#E8F0F9'],
};

export function reportHtml(r: SavedReport, t: TFn, rtl: boolean, lang: string) {
  const v = r.report.verdict;
  const [vc, vb] = COLORS[v];
  const ev = r.evidence;
  const rows: [string, string][] = [
    [t('checked_on'), new Date(r.createdAt).toLocaleString()],
    [t('vin'), ev.vin || '-'],
    [t('model_year'), ev.modelYear ? String(ev.modelYear) : '-'],
    [t('claimed'), `${r.input.claimed.toLocaleString('en-US')} ${r.input.unit === 'mi' ? t('mi') : t('km')}`],
    [t('checks_available'), String(r.report.strongChecks)],
    [t('ecus'), ev.responders.join(', ') || '-'],
    [t('adapter'), `${ev.adapter} · ${ev.protocol}`],
  ];
  const findings = r.report.findings
    .map((f) => {
      const [c, b] = COLORS[f.level];
      return `<div class="f" style="border-color:${c};background:${b}"><div class="ft" style="color:${c}">${esc(t(`f_${f.id}_t`, f.params))}</div><div>${esc(t(`f_${f.id}_d`, f.params))}</div></div>`;
    })
    .join('');
  return `<!DOCTYPE html><html lang="${lang}" dir="${rtl ? 'rtl' : 'ltr'}"><head><meta charset="utf-8"/>
<style>
body{font-family:-apple-system,Roboto,"Segoe UI","Noto Naskh Arabic","Noto Nastaliq Urdu",Arial,sans-serif;color:#13202E;margin:28px;font-size:13px;line-height:1.55}
h1{font-size:22px;margin:0 0 4px;color:#0B6E6E} .sub{color:#5D6B7C;margin-bottom:16px}
.v{border:2px solid ${vc};background:${vb};border-radius:10px;padding:14px;margin-bottom:16px}
.v .vt{font-size:20px;font-weight:800;color:${vc}}
table{width:100%;border-collapse:collapse;margin-bottom:16px} td{padding:6px 8px;border-bottom:1px solid #E2E7EE;vertical-align:top} td.l{color:#5D6B7C;width:40%}
h2{font-size:15px;margin:18px 0 8px}
.f{border-inline-start:4px solid;border-radius:6px;padding:10px 12px;margin-bottom:8px} .ft{font-weight:800;margin-bottom:3px}
.d{color:#5D6B7C;font-size:11px;margin-top:18px;border-top:1px solid #E2E7EE;padding-top:10px}
</style></head><body>
<h1>${esc(t('app_name'))} · ${esc(t('report_title'))}</h1><div class="sub">${esc(t('tagline'))}</div>
<div class="v"><div class="vt">${esc(t(`verdict_${v}`))}</div><div>${esc(t(`verdict_${v}_d`))}</div></div>
<h2>${esc(t('vehicle'))}</h2><table>${rows.map(([a, b]) => `<tr><td class="l">${esc(a)}</td><td>${esc(b)}</td></tr>`).join('')}</table>
<h2>${esc(t('findings'))}</h2>${findings}
<div class="d">${esc(t('disclaimer'))}</div>
</body></html>`;
}
