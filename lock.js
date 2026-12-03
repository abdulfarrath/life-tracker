// App lock: a PIN, plus an optional fingerprint through the phone's own security (WebAuthn).
// This locks the app screen. It does not encrypt the data stored on the phone.
import * as db from './db.js';

const enc = new TextEncoder();
const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const rand = n => crypto.getRandomValues(new Uint8Array(n));

async function hashPin(pin, salt) {
  const key = await crypto.subtle.importKey('raw', enc.encode(pin), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: unb64(salt), iterations: 150000, hash: 'SHA-256' }, key, 256);
  return b64(bits);
}

export const config = () => db.getSetting('lock', null);
export async function isEnabled() { const c = await config(); return !!(c && c.enabled && c.hash); }
export async function hasFingerprint() { const c = await config(); return !!(c && c.enabled && c.credId); }
export const fingerprintSupported = () => !!(window.PublicKeyCredential && window.isSecureContext);

export async function setPin(pin) {
  const c = (await config()) || {};
  const salt = b64(rand(16));
  await db.setSetting('lock', { ...c, enabled: true, salt, hash: await hashPin(pin, salt) });
}
export async function checkPin(pin) {
  const c = await config();
  return !!c && (await hashPin(pin, c.salt)) === c.hash;
}
export async function turnOff() { await db.setSetting('lock', { enabled: false }); }

export async function enrollFingerprint() {
  const cred = await navigator.credentials.create({ publicKey: {
    challenge: rand(32),
    rp: { name: 'Life Tracker' },
    user: { id: rand(16), name: 'owner', displayName: 'Owner' },
    pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
    authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' },
    timeout: 60000,
  } });
  const c = (await config()) || {};
  await db.setSetting('lock', { ...c, credId: b64(cred.rawId) });
}
export async function removeFingerprint() {
  const c = (await config()) || {};
  delete c.credId;
  await db.setSetting('lock', c);
}
export async function unlockWithFingerprint() {
  const c = await config();
  if (!c || !c.credId) return false;
  const got = await navigator.credentials.get({ publicKey: {
    challenge: rand(32),
    allowCredentials: [{ id: unb64(c.credId), type: 'public-key', transports: ['internal'] }],
    userVerification: 'required',
    timeout: 60000,
  } });
  return !!got;
}
