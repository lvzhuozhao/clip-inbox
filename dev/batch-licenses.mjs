import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const count = Number(process.argv[3] || 100);
const outFile = path.join(dir, 'licenses-batch.txt');

const privateKey = crypto.createPrivateKey(fs.readFileSync(path.join(dir, 'license-private.pem')));
const licenses = [];

for (let i = 1; i <= count; i += 1) {
  const serial = String(i).padStart(4, '0');
  const payload = { email: `batch-${serial}@local`, plan: 'pro', exp: null };
  const payloadB64 = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = crypto.sign('sha256', Buffer.from(payloadB64), privateKey).toString('base64url');
  licenses.push(`batch-${serial}\t${payloadB64}.${signature}`);
}

fs.writeFileSync(outFile, licenses.join('\n') + '\n');
console.log(`generated ${licenses.length} licenses -> ${outFile}`);
console.log('first:', licenses[0].slice(0, 40) + '...');
