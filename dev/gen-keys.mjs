import crypto from 'node:crypto';
import fs from 'node:fs';

const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });

const spki = publicKey.export({ type: 'spki', format: 'der' }).toString('base64');
fs.writeFileSync('dev/license-private.pem', privateKey.export({ type: 'pkcs8', format: 'pem' }));
fs.writeFileSync('dev/license-public.txt', spki);
console.log('PUBLIC_KEY_BASE64=' + spki);
console.log('private key saved to dev/license-private.pem (do NOT publish)');
