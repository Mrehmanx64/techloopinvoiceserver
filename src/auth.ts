import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

export const safeEqual = (a: string, b: string) =>
  timingSafeEqual(createHash('sha256').update(a).digest(), createHash('sha256').update(b).digest());
const sign = (expires: number, secret: string) => createHmac('sha256', secret).update(String(expires)).digest('base64url');
export const createToken = (secret: string, ttlMs = 8 * 3600e3) => {
  const expires = Date.now() + ttlMs;
  return `${expires}.${sign(expires, secret)}`;
};
export const verifyToken = (token: string, secret: string) => {
  const [expires, signature = ''] = token.split('.');
  return Number(expires) > Date.now() && safeEqual(signature, sign(Number(expires), secret));
};
