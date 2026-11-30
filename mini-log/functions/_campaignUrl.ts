// 본 공고 담기(시안 1B): 공개 공고 페이지에서 제목·사이트·신청 마감만 글자로 읽는다(AI 없이). 로그인해야 보이는 곳은 못 읽는다.
export function applyByFrom(text: string, today: string): string | null {
  const y0 = Number(today.slice(0, 4));
  const iso = (y: number, m: number, d: number) => {
    if (m < 1 || m > 12 || d < 1 || d > 31) return null;
    const s = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    return new Date(s + 'T00:00:00Z').toISOString().slice(0, 10) === s ? s : null;
  };
  const flat = text.replace(/\s+/g, ' ');
  // '모집·신청·접수 (기간)' 뒤 80자 안에서 마지막 날짜(기간이면 끝 날짜)
  const re = /(모집|신청|접수|응모)\s*(기간|마감|일정)?[^가-힣]{0,6}/g;
  for (const m of flat.matchAll(re)) {
    const seg = flat.slice(m.index! + m[0].length - 6, m.index! + m[0].length + 80);
    const dates = [...seg.matchAll(/(?:(20\d{2})\s*[.\-/년]\s*)?(\d{1,2})\s*[.\-/월]\s*(\d{1,2})\s*일?/g)]
      .map(d => { const m2 = Number(d[2]), d2 = Number(d[3]); let y = d[1] ? Number(d[1]) : y0; let v = iso(y, m2, d2); if (v && !d[1] && v < today) v = iso(++y, m2, d2); return v; })
      .filter((v): v is string => !!v);
    const last = dates[Math.min(dates.length - 1, 1)];
    if (last && last >= today) return last;
  }
  return null;
}
