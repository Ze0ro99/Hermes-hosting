import test from 'node:test';
import assert from 'node:assert/strict';
import {createPostQuantumEnvelope,generateMlKem768KeyPair,isPostQuantumRuntimeAvailable,openPostQuantumEnvelope} from '../lib/post-quantum-envelope.mjs';
test('native runtime exposes ML-KEM-768 support',{skip:!isPostQuantumRuntimeAvailable()},async()=>{
 const keys=await generateMlKem768KeyPair();
 assert.equal(keys.publicKey.asymmetricKeyType,'ml-kem-768');
 assert.equal(keys.privateKey.asymmetricKeyType,'ml-kem-768');
});
test('ML-KEM-768 envelope round trips through HKDF and AES-256-GCM',{skip:!isPostQuantumRuntimeAvailable()},async()=>{
 const keys=await generateMlKem768KeyPair(),plaintext='Foresight Paths sensitive test payload';
 const envelope=createPostQuantumEnvelope(plaintext,keys.publicKey,'tests:post-quantum:v1');
 const opened=openPostQuantumEnvelope(envelope,keys.privateKey,'tests:post-quantum:v1');
 assert.equal(opened.toString('utf8'),plaintext);assert.equal(envelope.kem,'ML-KEM-768');assert.equal(envelope.cipher,'AES-256-GCM');
});
test('envelope is bound to purpose/context and rejects tampering',{skip:!isPostQuantumRuntimeAvailable()},async()=>{
 const keys=await generateMlKem768KeyPair(),envelope=createPostQuantumEnvelope('sensitive',keys.publicKey,'wallet:session:v1');
 assert.throws(()=>openPostQuantumEnvelope(envelope,keys.privateKey,'governance:proposal:v1'),/context mismatch/);
 assert.throws(()=>openPostQuantumEnvelope({...envelope,ciphertext:Buffer.from('tampered').toString('base64')},keys.privateKey,'wallet:session:v1'));
});
test('rejects malformed metadata and invalid contexts',{skip:!isPostQuantumRuntimeAvailable()},async()=>{
 const keys=await generateMlKem768KeyPair();
 assert.throws(()=>createPostQuantumEnvelope('x',keys.publicKey,'x'),/context/);
 assert.throws(()=>openPostQuantumEnvelope({version:2},keys.privateKey,'tests:post-quantum:v1'),/metadata/);
});
