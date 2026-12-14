import test from "node:test";
import assert from "node:assert/strict";
import {generateKeyPairSync,sign} from "node:crypto";
import {readFile} from "node:fs/promises";
import {canonicalHeartbeatMessage,hashPairingCode,verifyEd25519Heartbeat} from "../supabase/functions/hermes-runtime/protocol.mjs";
const deviceId="c5a8a5c2-8b74-4c1d-9ce5-2c3a2c96a1ad",receiptId="d1e08b3f-8d59-4f8d-a2d7-6c30a40e7d89",occurredAt="2026-12-07T10:00:00.000Z";
test("canonical heartbeat rejects malformed identifiers and timestamps",()=>{
 assert.equal(canonicalHeartbeatMessage({deviceId,receiptId,occurredAt}),JSON.stringify({schema:"foresight.hermes.heartbeat.v1",deviceId,receiptId,occurredAt}));
 assert.throws(()=>canonicalHeartbeatMessage({deviceId,receiptId,occurredAt:"2026-12-07"}));
 assert.throws(()=>canonicalHeartbeatMessage({deviceId:"bad",receiptId,occurredAt}));
});
test("Ed25519 validates the exact signed heartbeat",async()=>{
 const pair=generateKeyPairSync("ed25519"),publicKey=pair.publicKey.export({type:"spki",format:"der"}).toString("base64");
 const message=canonicalHeartbeatMessage({deviceId,receiptId,occurredAt}),signature=sign(null,Buffer.from(message),pair.privateKey).toString("base64");
 assert.equal(publicKey.length,60);assert.equal(await verifyEd25519Heartbeat(publicKey,signature,message),true);
 assert.equal(await verifyEd25519Heartbeat(publicKey,signature,message+" "),false);assert.equal(await verifyEd25519Heartbeat(publicKey,"bad",message),false);
});
test("pairing codes use a strict base64url shape before SHA-256 hashing",async()=>{
 assert.match(await hashPairingCode("Q".repeat(43)),/^[0-9a-f]{64}$/);await assert.rejects(()=>hashPairingCode("short"));
});
test("runtime has no task execution path and SQL keeps liveness non-rewardable",async()=>{
 const edge=await readFile(new URL("../supabase/functions/hermes-runtime/index.ts",import.meta.url),"utf8");
 const sql=await readFile(new URL("../supabase/migrations/20261207101500_hermes_device_pairing_and_signed_heartbeat.sql",import.meta.url),"utf8");
 assert.match(edge,/verifyEd25519Heartbeat/);assert.match(edge,/record_hermes_runtime_heartbeat/);assert.match(edge,/computeUnits:0/);assert.doesNotMatch(edge,/record_hermes_runtime_receipt/);
 assert.doesNotMatch(edge,/task_completed|task_progress/);assert.match(sql,/consumed_at/);assert.match(sql,/interval '1 minute'/);
 assert.match(sql,/hashtextextended/);assert.match(sql,/revoke all on function public\.consume_hermes_device_pairing_code[\s\S]*from public,\s*anon,\s*authenticated/i);
 assert.match(sql,/grant execute on function public\.consume_hermes_device_pairing_code[\s\S]*to service_role/i);
 assert.doesNotMatch(sql,/set program_enabled\s*=\s*true/i);
});
