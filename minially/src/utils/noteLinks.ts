// 메모 본문에서 https 주소만(끝 문장부호는 떼고, 같은 주소는 한 번, 5개까지)
const MAX_CARDS = 5;
export function noteLinks(body: string): string[] {
  const found = body.match(/https:\/\/[^\s<>"'`]+/g) ?? [];
  const clean = found.map(url => url.replace(/[)\].,!?'"”’>]+$/, '')).filter(url => { try { return new URL(url).protocol === 'https:'; } catch { return false; } });
  return [...new Set(clean)].slice(0, MAX_CARDS);
}
