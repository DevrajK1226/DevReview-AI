import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

const key = (hex) => Buffer.from(hex, 'hex');

export function encrypt(text, hexKey) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key(hexKey), iv);
  const data = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
  return { data: data.toString('hex'), iv: iv.toString('hex'), tag: cipher.getAuthTag().toString('hex') };
}

export function decrypt({ data, iv, tag }, hexKey) {
  const decipher = createDecipheriv('aes-256-gcm', key(hexKey), Buffer.from(iv, 'hex'), { authTagLength: 16 });
  decipher.setAuthTag(Buffer.from(tag, 'hex'));
  return Buffer.concat([decipher.update(Buffer.from(data, 'hex')), decipher.final()]).toString('utf8');
}
