import { loginIdHandler } from '../../../shared/server/auth';
// 내 개인 아이디(+비밀번호) 보기·정하기·지우기
export const onRequest = loginIdHandler('mimoticon');
