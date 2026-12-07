import { tomongSvg, type TomongPose } from '../../shared/ui/tomong';

/** 토몽이(미모티콘 레몬색). SVG는 shared/ui/tomong.ts의 고정 도형이라 사용자 입력이 들어가지 않는다. */
export function Tomong({ size = 64, pose = 'idle', bounce = false }: { size?: number; pose?: TomongPose; bounce?: boolean }) {
  return <span className={`tomong${bounce ? ' bounce' : ''}`} dangerouslySetInnerHTML={{ __html: tomongSvg('mimoticon', size, pose) }} />;
}
