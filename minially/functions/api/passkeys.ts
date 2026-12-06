import { list } from '../_passkey';
// GET 내 등록 기기 · DELETE ?id= 지우기(웹에서만 씀, PC 앱은 얼굴·지문을 쓰지 않음)
export const onRequestGet = list;
export const onRequestDelete = list;
