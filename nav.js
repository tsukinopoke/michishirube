/* ナビゲーション（画面設計書 5章：PCは左、スマホは下に5つ） */
import { esc } from './util.js';
import { ico, MARK } from './ui.js';

export const NAV = [
  { id: 'home', label: 'ホーム', sp: 'ホーム', icon: 'home', tab: true },
  { id: 'ideal', label: '理想を描く', sp: '理想', icon: 'ideal', tab: true },
  { id: 'plan', label: '計画', sp: '計画', icon: 'plan', tab: true, pages: ['plan', 'money'] },
  { id: 'log', label: 'ふりかえり', sp: 'ふりかえり', icon: 'log', tab: true, pages: ['log', 'analysis'] },
  { id: 'partner', label: 'パートナー', icon: 'partner', more: true },
  { id: 'ai', label: 'AI相談', icon: 'ai', more: true },
  { id: 'settings', label: 'データ管理・設定', icon: 'settings', more: true },
  { id: 'money', label: 'お金の計画', icon: 'money', hidden: true },
  { id: 'analysis', label: '現状分析', icon: 'analysis', hidden: true }
];
/* 「計画」「ふりかえり」は、いくつかの画面をまとめたもの。上のタブで行き来する */
export const GROUPS = {
  plan: [['#plan/timeline', '年表'], ['#plan/goals', '目標'], ['#plan/skills', '資格・スキル'], ['#plan/map', '関連図'], ['#plan/scenario', 'シナリオ'], ['#plan/my100', 'My100'], ['#money', 'お金']],
  log: [['#log/entries', 'できごと'], ['#log/changes', '変更の記録'], ['#analysis/now', 'いまの自分'], ['#analysis/compare', '理想とくらべる'], ['#analysis/check', 'チェック']]
};
export const groupOf = page => (NAV.find(n => n.pages && n.pages.includes(page)) || {}).id || null;
const isOn = (n, cur) => n.id === cur || (n.pages || []).includes(cur);
export function sideNav(cur) {
  return `<a class="brand" href="#home">${MARK}<span><b>みちしるべ</b><small>MICHISHIRUBE</small></span></a>
  <nav class="side-nav" aria-label="メインメニュー">${NAV.filter(n => !n.hidden).map(n => `<a href="#${n.id}" class="${isOn(n, cur) ? 'on' : ''}" ${isOn(n, cur) ? 'aria-current="page"' : ''}>${ico(n.icon)}<span>${esc(n.label)}</span></a>`).join('')}</nav>
  <button type="button" class="side-sync" data-act="syncChip" id="sideSync"></button>`;
}
export function bottomNav(cur) {
  const moreOn = NAV.find(n => n.id === cur && n.more) || cur === 'more';
  return NAV.filter(n => n.tab).map(n => `<a href="#${n.id}" class="${isOn(n, cur) ? 'on' : ''}" ${isOn(n, cur) ? 'aria-current="page"' : ''}>${ico(n.icon, isOn(n, cur) ? 1.8 : 1.5)}<span>${esc(n.sp)}</span></a>`).join('') +
    `<a href="#more" class="${moreOn ? 'on' : ''}" ${moreOn ? 'aria-current="page"' : ''}>${ico('more', 2.4)}<span>その他</span></a>`;
}
