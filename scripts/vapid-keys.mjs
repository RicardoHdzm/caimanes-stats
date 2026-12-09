// Genera las llaves VAPID de las notificaciones (una sola vez).
//   node scripts/vapid-keys.mjs
// Copia las dos en Supabase → Edge Functions → Secrets:
//   VAPID_PUBLIC_KEY  y  VAPID_PRIVATE_KEY
// La privada es secreta: no la pegues en ningún archivo del repo.
// Si algún día se cambian, todos tienen que volver a activar las
// notificaciones en #/cuenta.
import { generateKeyPairSync } from "node:crypto";

const { publicKey, privateKey } = generateKeyPairSync("ec", { namedCurve: "prime256v1" });
const pub = publicKey.export({ format: "jwk" });
const priv = privateKey.export({ format: "jwk" });
const b64url = (buf) => Buffer.from(buf).toString("base64url");
// Llave pública "cruda" (65 bytes: 0x04 + x + y), como la pide el navegador.
const raw = Buffer.concat([Buffer.from([4]), Buffer.from(pub.x, "base64url"), Buffer.from(pub.y, "base64url")]);

console.log(`VAPID_PUBLIC_KEY=${b64url(raw)}`);
console.log(`VAPID_PRIVATE_KEY=${priv.d}`);
