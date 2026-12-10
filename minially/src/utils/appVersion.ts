/** 배포용 커밋 식별자와 화면의 앱 버전을 구분한다. */
export function formatAppVersion(version:string):string {
 return /^\d+\.\d+\.\d+(?:[-+][\w.-]+)?$/.test(version)?`V.${version}`:'버전 확인 중';
}

/** 'x.y.z' 버전 비교: a가 b보다 새로우면 true(형식이 틀리면 false) */
export function isNewerVersion(a:string,b:string):boolean {
 const p=(v:string)=>/^\d+\.\d+\.\d+$/.test(v)?v.split('.').map(Number):null,x=p(a),y=p(b);
 if(!x||!y)return false;
 for(let i=0;i<3;i++){if(x[i]!==y[i])return x[i]>y[i];}
 return false;
}

/** 핵심 변경 영역의 짧은 안내만 최대 3개. 구버전 노트는 첫 3개 항목을 사용한다. */
export function releaseNoteItems(notes:string):string[] {
 const lines=notes.split(/\r?\n/);
 const start=lines.findIndex(line=>/^##\s+핵심 변경\s*$/.test(line));
 const end=start<0?-1:lines.findIndex((line,index)=>index>start&&/^#{1,6}\s/.test(line));
 const summary=start<0?lines:lines.slice(start+1,end<0?undefined:end);
 return [...new Set(summary.filter(line=>line.startsWith('- ')).map(line=>line.slice(2).trim()).filter(Boolean))].slice(0,3);
}
