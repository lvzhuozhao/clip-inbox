import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const email = process.argv[2] || 'test@example.com';
const days = Number(process.argv[3] || 365);

const payload = { email, plan: 'pro', exp: Date.now() + days * 86400000 };
const payloadB64 = Buffer.from(JSON.stringify(payload)).toString('base64url');

const privateKey = crypto.createPrivateKey(fs.readFileSync(path.join(dir, 'license-private.pem')));
const signature = crypto.sign('sha256', Buffer.from(payloadB64), privateKey).toString('base64url');

console.log(payloadB64 + '.' + signature);
