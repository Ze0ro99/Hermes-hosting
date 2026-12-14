/**
 * Server-side post-quantum envelope encryption using native Node.js ML-KEM-768.
 * Long-lived private keys must be held by an approved KMS/HSM/secret manager.
 * This helper does not persist keys and never falls back to classical KEMs.
 */
import {createCipheriv,createDecipheriv,decapsulate,encapsulate,generateKeyPair,hkdfSync,randomBytes} from 'node:crypto';
const KEM='ML-KEM-768',KDF='HKDF-SHA-256',CIPHER='AES-256-GCM',VERSION=1;
const INFO_PREFIX='foresight-paths:pq-envelope:v1:';
function validContext(context){
 if(typeof context!=='string'||context.length<3||context.length>160||!/^[A-Za-z0-9._:/-]+$/.test(context)) throw new TypeError('A bounded, stable envelope context is required.');
 return context;
}
function assertRuntime(){
 if(typeof generateKeyPair!=='function'||typeof encapsulate!=='function'||typeof decapsulate!=='function'||typeof hkdfSync!=='function') throw new Error('NATIVE_ML_KEM_768_UNAVAILABLE');
 const [major,minor]=process.versions.node.split('.').map(Number);
 if(major<24||(major===24&&minor<7)) throw new Error('NODE_RUNTIME_TOO_OLD_FOR_ML_KEM');
}
function decodeBase64(value,name,min,max){
 if(typeof value!=='string'||value.length>max*2||!/^[A-Za-z0-9+/]+={0,2}$/.test(value)) throw new TypeError('Invalid '+name+'.');
 const buffer=Buffer.from(value,'base64');
 if(buffer.length<min||buffer.length>max||buffer.toString('base64')!==value) throw new TypeError('Invalid '+name+'.');
 return buffer;
}
function deriveKey(sharedKey,salt,context){
 return Buffer.from(hkdfSync('sha256',sharedKey,salt,Buffer.from(INFO_PREFIX+context,'utf8'),32));
}
function aadFor(context){return Buffer.from(JSON.stringify({version:VERSION,kem:KEM,kdf:KDF,cipher:CIPHER,context}),'utf8');}
export function isPostQuantumRuntimeAvailable(){try{assertRuntime();return true;}catch{return false;}}
export async function generateMlKem768KeyPair(){
 assertRuntime();
 return await new Promise((resolve,reject)=>{
  generateKeyPair('ml-kem-768',(error,publicKey,privateKey)=>{
   if(error) reject(error); else resolve({publicKey,privateKey});
  });
 });
}
export function createPostQuantumEnvelope(plaintext,publicKey,contextInput){
 assertRuntime();
 const context=validContext(contextInput);
 if(!(typeof plaintext==='string'||Buffer.isBuffer(plaintext))) throw new TypeError('plaintext must be a string or Buffer.');
 const input=Buffer.isBuffer(plaintext)?plaintext:Buffer.from(plaintext,'utf8');
 if(input.length<1||input.length>1024*1024) throw new RangeError('plaintext exceeds the 1 MiB envelope limit.');
 if(!publicKey||publicKey.type!=='public'||publicKey.asymmetricKeyType!=='ml-kem-768') throw new TypeError('An ML-KEM-768 public KeyObject is required.');
 const {ciphertext:kemCiphertext,sharedKey}=encapsulate(publicKey);
 const salt=randomBytes(32),iv=randomBytes(12),aad=aadFor(context);
 const key=deriveKey(sharedKey,salt,context);
 sharedKey.fill(0);
 try{
  const cipher=createCipheriv('aes-256-gcm',key,iv,{authTagLength:16});
  cipher.setAAD(aad);
  const ciphertext=Buffer.concat([cipher.update(input),cipher.final()]);
  return Object.freeze({version:VERSION,kem:KEM,kdf:KDF,cipher:CIPHER,context,salt:salt.toString('base64'),iv:iv.toString('base64'),kemCiphertext:Buffer.from(kemCiphertext).toString('base64'),ciphertext:ciphertext.toString('base64'),tag:cipher.getAuthTag().toString('base64')});
 }finally{key.fill(0);}
}
export function openPostQuantumEnvelope(envelope,privateKey,expectedContext){
 assertRuntime();
 const context=validContext(expectedContext);
 if(!envelope||typeof envelope!=='object'||Array.isArray(envelope)||envelope.version!==VERSION||envelope.kem!==KEM||envelope.kdf!==KDF||envelope.cipher!==CIPHER||envelope.context!==context) throw new TypeError('Unsupported envelope metadata or context mismatch.');
 if(!privateKey||privateKey.type!=='private'||privateKey.asymmetricKeyType!=='ml-kem-768') throw new TypeError('An ML-KEM-768 private KeyObject is required.');
 const salt=decodeBase64(envelope.salt,'salt',32,32);
 const iv=decodeBase64(envelope.iv,'iv',12,12);
 const kemCiphertext=decodeBase64(envelope.kemCiphertext,'KEM ciphertext',1,4096);
 const ciphertext=decodeBase64(envelope.ciphertext,'ciphertext',1,1024*1024);
 const tag=decodeBase64(envelope.tag,'authentication tag',16,16);
 const sharedKey=decapsulate(privateKey,kemCiphertext);
 const key=deriveKey(sharedKey,salt,context);
 sharedKey.fill(0);
 try{
  const decipher=createDecipheriv('aes-256-gcm',key,iv,{authTagLength:16});
  decipher.setAAD(aadFor(context));
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ciphertext),decipher.final()]);
 }finally{key.fill(0);}
}
