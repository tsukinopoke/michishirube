/* 写真を小さくしてから保存する（長い辺1600px・JPEG）。ドライブの容量を使いすぎないため */
import { uid } from './util.js';
import { phSet } from './db.js';

const MAX = 1600, Q = 0.85;
function loadImg(file) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file); const im = new Image();
    im.onload = () => { URL.revokeObjectURL(url); res(im); };
    im.onerror = () => { URL.revokeObjectURL(url); rej(new Error('img')); };
    im.src = url;
  });
}
export async function savePhoto(file) {
  if (!file || !/^image\//.test(file.type)) throw new Error('画像ではないファイルです');
  const im = await loadImg(file);
  const s = Math.min(1, MAX / Math.max(im.naturalWidth, im.naturalHeight));
  const w = Math.max(1, Math.round(im.naturalWidth * s)), h = Math.max(1, Math.round(im.naturalHeight * s));
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.drawImage(im, 0, 0, w, h);
  const data = c.toDataURL('image/jpeg', Q);
  const id = 'p' + uid();
  await phSet(id, data);
  return id;
}
export async function savePhotos(files) {
  const ids = [];
  for (const f of files) { try { ids.push(await savePhoto(f)); } catch (e) { } }
  return ids;
}
