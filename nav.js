/* ナビゲーション（画面設計書 5章：PCは左、スマホは下に5つ） */
import { esc } from '../util.js';
import { ico, MARK } from '../ui.js';

export const NAV = [
  { id: 'home', label: 'ホーム', sp: 'ホーム', icon: 'home', tab: true },
  { id: 'ideal', label: '理想を描く', sp: '理想', icon: 'ideal', tab: true },
  { id: 'plan', label: '人生設計', sp: '人生設計', icon: 'plan', tab: true },
  { id: 'analysis', label: '現状分析', sp: '分析', icon: 'analysis', tab: true },
  { id: 'money', label: 'お金の計画', icon: 'money', more: true },
  { id: 'log', label: '記録・振り返り', icon: 'log', more: true },
  { id: 'partner', label: 'パートナー', icon: 'partner', more: true },
  { id: 'ai', label: 'AI相談', icon: 'ai', more: true },
  { id: 'settings', label: 'データ管理・設定', icon: 'settings', more: true }
];
export function sideNav(cur) {
  return `<a class="brand" href="#home">${MARK}<span><b>みちしるべ</b><small>MICHISHIRUBE</small></span></a>
  <nav class="side-nav" aria-label="メインメニュー">${NAV.map(n => `<a href="#${n.id}" class="${n.id === cur ? 'on' : ''}" ${n.id === cur ? 'aria-current="page"' : ''}>${ico(n.icon)}<span>${esc(n.label)}</span></a>`).join('')}</nav>
  <button type="button" class="side-sync" data-act="syncChip" id="sideSync"></button>`;
}
export function bottomNav(cur) {
  const moreOn = NAV.find(n => n.id === cur && n.more) || cur === 'more';
  return NAV.filter(n => n.tab).map(n => `<a href="#${n.id}" class="${n.id === cur ? 'on' : ''}" ${n.id === cur ? 'aria-current="page"' : ''}>${ico(n.icon, n.id === cur ? 1.8 : 1.5)}<span>${esc(n.sp)}</span></a>`).join('') +
    `<a href="#more" class="${moreOn ? 'on' : ''}" ${moreOn ? 'aria-current="page"' : ''}>${ico('more', 2.4)}<span>その他</span></a>`;
}
