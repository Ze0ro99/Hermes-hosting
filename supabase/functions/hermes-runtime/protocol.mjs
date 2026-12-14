const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export function canonicalHeartbeatMessage({deviceId,receiptId,occurredAt}) {
 if(!UUID.test(deviceId)||!UUID.test(receiptId)||typeof occurredAt!=="string") throw new TypeError("INVALID_HEARTBEAT_FIELDS");
 const time=Date.parse(occurredAt);
 if(!Number.isFinite(time)||new Date(time).toISOString()!==occurredAt) throw new TypeError("INVALID_HEARTBEAT_TIMESTAMP");
 return JSON.stringify({schema:"foresight.hermes.heartbeat.v1",deviceId,receiptId,occurredAt});
}
export function decodeBase64(value,length) {
 if(typeof value!=="string"||value.length>512||!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(value)) throw new TypeError("INVALID_BASE64");
 const bytes=Uint8Array.from(atob(value),c=>c.charCodeAt(0));
 if(length!==undefined&&bytes.length!==length) throw new TypeError("INVALID_BASE64_LENGTH");
 return bytes;
}
export async function hashHex(value) {
 if(typeof value!=="string"||!value||value.length>1024) throw new TypeError("INVALID_HASH_INPUT");
 const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value));
 return Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,"0")).join("");
}
export async function hashPairingCode(code) {
 if(typeof code!=="string"||!/^[A-Za-z0-9_-]{40,50}$/.test(code)) throw new TypeError("INVALID_PAIRING_CODE");
 return hashHex(code);
}
export async function verifyEd25519Heartbeat(spkiBase64,signatureBase64,message) {
 try {
  const key=await crypto.subtle.importKey("spki",decodeBase64(spkiBase64,44),{name:"Ed25519"},false,["verify"]);
  return await crypto.subtle.verify({name:"Ed25519"},key,decodeBase64(signatureBase64,64),new TextEncoder().encode(message));
 } catch { return false; }
}
export function isUuid(value){return typeof value==="string"&&UUID.test(value);}
