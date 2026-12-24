// Người gác tệp của bản web (iPhone): có một bản đã tải đủ thì mọi tệp lấy từ máy, không cần mạng.
// Tải về và soát mã băm là việc của trang (src/platform/web-app/kho-tep.ts). Ở đây chỉ chọn bản và đưa tệp, nên tệp này hiếm khi phải sửa.
//   toan-tep   ruột tệp, khoá là mã băm: hai bản có chung tệp nào thì dùng chung tệp đó
//   toan-so    sổ:
//     dang-dung  ban.json của bản đang chơi
//     cho        ban.json của bản vừa tải đủ, đợi lần mở sau
//     truoc      bản chạy tốt gần nhất, giữ tới khi bản mới báo là mở được
//     tot        mã của bản đang dùng đã từng vào được app: khỏi nghi nữa
//     thu        { ban, lan }: đã mở bản này mấy lần mà trang chưa báo là vào được
//     hong       mã của bản đã phải bỏ, đừng tải lại
//     nghi       { ban, lan, luc }: bản bị bỏ chỉ vì hai lần liền không báo vào được (có khi bé tắt sớm); sau một ngày cho thử lại, tối đa ba đợt
//     mang       có mục này là lần chơi này ưu tiên lấy qua mạng
//     thieu      có mục này là sổ nói có tệp mà kho không có ruột: trang sẽ tải bù
// Bản mới mà báo hỏng, hay hai lần liền không vào được, thì lần sau trở về bản chạy tốt trước đó; không có bản trước thì lấy qua mạng, biết
// đâu đã có bản sửa. Một lần không vào được thì chưa nghi: có khi bé vừa mở đã tắt.
'use strict';
const GOC = new URL('./', self.location.href);
const khoa = (ten) => new URL(ten, GOC).href;
/** Tệp nào của bản đang dùng có mã băm gì. undefined: chưa đọc sổ; null: chưa có bản nào tải đủ. */
let dang;
let quaMang = false;

const moSo = async () => {
  const c = await caches.open('toan-so');
  return {
    doc: async (ten) => (await c.match(khoa(ten)))?.json().catch(() => null) ?? null,
    ghi: (ten, x) => c.put(khoa(ten), new Response(JSON.stringify(x))),
    bo: (ten) => c.delete(khoa(ten)),
  };
};

/** Mở app: chọn bản sẽ dùng. Chỉ đổi lúc mở, để một lần chơi không lẫn tệp của hai bản. Đổi không được (máy hết chỗ ghi) thì vẫn chơi bản cũ. */
async function chonBan() {
  await doiBan().catch(() => {});
  await docSo();
}
async function doiBan() {
  const so = await moSo();
  let b = await so.doc('dang-dung');
  let thu = await so.doc('thu');
  const cho = await so.doc('cho');
  const nghi = await so.doc('nghi');
  if (nghi && nghi.lan < 3 && Date.now() - nghi.luc > 86_400_000) await so.bo('hong');
  if (cho && (await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).length <= 1) {
    // Bản đang dùng mà chưa từng mở được thì không đáng giữ; "truoc" vẫn là bản tốt trước nó.
    if (b && !(await so.doc('truoc'))) await so.ghi('truoc', b);
    await so.ghi('dang-dung', cho);
    // Máy hết chỗ thì Safari có lúc ghi hỏng mà không kêu: đọc lại được mới bỏ mục đợi.
    if ((await so.doc('dang-dung'))?.ban !== cho.ban) return;
    await so.bo('cho');
    b = cho;
    thu = null;
  } else if (b && thu?.ban === b.ban && thu.lan >= 2) {
    const truoc = await so.doc('truoc');
    if (truoc) {
      await so.ghi('hong', b.ban);
      if (thu.bao) await so.bo('nghi');
      else await so.ghi('nghi', { ban: b.ban, lan: (nghi?.ban === b.ban ? nghi.lan : 0) + 1, luc: Date.now() });
      await so.ghi('dang-dung', truoc);
      await so.bo('truoc');
      b = truoc;
      thu = null;
    }
  }
  if (b && (await so.doc('tot')) === b.ban) {
    await so.bo('thu');
    await so.bo('mang');
  } else if (b) {
    const lan = (thu?.ban === b.ban ? thu.lan : 0) + 1;
    await so.ghi('thu', { ban: b.ban, lan });
    if (lan > 2) await so.ghi('mang', 1);
    else await so.bo('mang');
  }
}
async function docSo() {
  const so = await moSo();
  quaMang = !!(await so.doc('mang'));
  // Sổ của bản đang chơi hỏng thì dùng bản đang đợi: tệp của nó cũng đã đủ.
  dang = ((await so.doc('dang-dung')) ?? (await so.doc('cho')))?.tep ?? null;
}
/** Trang báo đã vào được app: lúc này mới bỏ bản cũ và dọn tệp không còn ai dùng. */
async function moDuoc(ban) {
  const so = await moSo();
  if ((await so.doc('dang-dung'))?.ban !== ban) return;
  // Lần này nhờ mạng mới vào được: chưa chắc bản trong máy tốt, chỉ tính lại từ đầu.
  if (await so.doc('mang')) {
    const b = await so.doc('dang-dung');
    if (b) await so.ghi('thu', { ban: b.ban, lan: 0 });
    return;
  }
  await so.ghi('tot', ban);
  await so.bo('thu');
  if (!(await so.doc('truoc'))) return;
  await so.bo('truoc');
  const con = [await so.doc('dang-dung'), await so.doc('cho')].filter(Boolean);
  const giu = new Set(con.flatMap((b) => Object.values(b.tep).map(([bam]) => khoa(`tep/${bam}`))));
  const tep = await caches.open('toan-tep');
  for (const r of await tep.keys()) if (!giu.has(r.url)) await tep.delete(r);
}
/** Trang báo hỏng lúc mở: khỏi thử lại nhiều lần. */
async function moHong(ban) {
  const so = await moSo();
  if ((await so.doc('dang-dung'))?.ban !== ban) return;
  await so.bo('tot');
  await so.ghi('thu', { ban, lan: 2, bao: 1 });
}
/** Mỗi lúc chỉ một việc được sửa sổ: tin "vào được" của lần chơi trước có thể tới đúng lúc lần sau đang đổi bản. */
let hang = Promise.resolve();
const lanLuot = (f) => (hang = hang.then(f, f));

async function trongMay(ten) {
  const bam = dang && Object.hasOwn(dang, ten) && dang[ten][0];
  if (!bam) return undefined;
  const co = await (await caches.open('toan-tep')).match(khoa(`tep/${bam}`));
  if (!co) await (await moSo()).ghi('thieu', 1);
  return co;
}
async function dua(r, ten) {
  const trang = r.mode === 'navigate';
  try {
    if (trang && ten === 'index.html') await lanLuot(chonBan);
    else if (dang === undefined) await docSo();
    if (dang && quaMang) {
      const m = await fetch(r, { signal: AbortSignal.timeout(trang ? 5000 : 15_000) }).catch(() => null);
      if (m?.ok) return m;
      // Trang chính không lấy được qua mạng thì cả lần chơi này dùng tệp trong máy, khỏi treo và khỏi lẫn hai bản.
      if (trang) {
        quaMang = false;
        await (await moSo()).bo('mang');
      }
    }
    const co = await trongMay(ten);
    if (co) return co;
  } catch (e) {
    // Kho hỏng thì coi như chưa có gì, lấy qua mạng.
  }
  return fetch(r);
}

// Lần đầu thì nhận việc liền. Lần sau có người gác mới thì đợi app đóng hẳn: thay giữa chừng, Safari có lúc treo các tệp đang tải.
self.addEventListener('install', () => void (self.registration.active || self.skipWaiting()));
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
const VIEC = { 'dung-ban-moi': chonBan, 'mo-duoc': moDuoc, 'mo-hong': moHong };
self.addEventListener('message', (e) => {
  const { viec, ban } = e.data ?? {};
  if (!Object.hasOwn(VIEC, viec)) return;
  e.waitUntil(lanLuot(() => VIEC[viec](ban)).catch(() => {}).then(() => e.ports[0]?.postMessage('')));
});
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  // Trang đang tải bản mới thì gắn đầu "x-tai": phải ra mạng thật, đừng đưa tệp của bản cũ.
  if (e.request.method !== 'GET' || !u.href.startsWith(GOC.href) || e.request.headers.has('x-tai')) return;
  e.respondWith(dua(e.request, decodeURIComponent(u.pathname.slice(GOC.pathname.length)) || 'index.html'));
});
