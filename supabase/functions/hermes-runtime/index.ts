import { createClient } from "npm:@supabase/supabase-js@2";
import {getSupabaseAdminCredential} from "./supabase-admin-key.mjs";
import {canonicalHeartbeatMessage,hashPairingCode,hashHex,isUuid,verifyEd25519Heartbeat} from "./protocol.mjs";
const H={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Methods":"POST, OPTIONS","Access-Control-Allow-Headers":"apikey, content-type","Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"};
const PROJECT="zbnhrfndkonltgvwsiev.supabase.co";
function json(body:unknown,status=200){return new Response(JSON.stringify(body),{status,headers:H});}
function admin(): any {
 const url=Deno.env.get("SUPABASE_URL");
 const key=getSupabaseAdminCredential(Deno.env.get("SUPABASE_SECRET_KEYS"),Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"))?.key;
 if(!url||!key||new URL(url).hostname!==PROJECT)return null;
 return createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
}
async function bodyOf(req:Request){
 const length=Number(req.headers.get("content-length")||"0");if(length>4096)return null;
 const raw=await req.text();if(new TextEncoder().encode(raw).length>4096)return null;
 const value=JSON.parse(raw);return value&&typeof value==="object"&&!Array.isArray(value)?value as Record<string,unknown>:null;
}
function clean(value:unknown,max:number){return typeof value==="string"?value.replace(/[\u0000-\u001f\u007f]/g," ").trim().slice(0,max):"";}
async function pair(db:any,b:Record<string,unknown>){
 const code=typeof b.pairingCode==="string"?b.pairingCode:"";
 const key=typeof b.publicKeySpkiBase64==="string"?b.publicKeySpkiBase64:"";
 const label=clean(b.deviceLabel,80);
 if(label.length<2)return json({ok:false,error:"INVALID_PAIRING_REQUEST"},400);
 try{
  const publicKey=await crypto.subtle.importKey("spki",Uint8Array.from(atob(key),c=>c.charCodeAt(0)),{name:"Ed25519"},false,["verify"]);
  if(!publicKey)return json({ok:false,error:"INVALID_PUBLIC_KEY"},400);
  const codeHash=await hashPairingCode(code);
  const {data,error}=await db.rpc("consume_hermes_device_pairing_code",{p_code_hash:codeHash,p_device_label:label,p_public_key_spki_base64:key});
  if(error){
   const m=String(error.message||"");
   if(m.includes("HERMES_DEVICE_LIMIT_REACHED"))return json({ok:false,error:"HERMES_DEVICE_LIMIT_REACHED"},409);
   if(m.includes("HERMES_PUBLIC_KEY_ALREADY_REGISTERED"))return json({ok:false,error:"HERMES_PUBLIC_KEY_ALREADY_REGISTERED"},409);
   return json({ok:false,error:"PAIRING_CODE_INVALID_OR_EXPIRED"},401);
  }
  if(!data?.ok||!isUuid(data.device_id))return json({ok:false,error:"PAIRING_RESPONSE_INVALID"},503);
  return json({ok:true,deviceId:data.device_id,pairedAt:data.created_at||new Date().toISOString(),idempotent:data.idempotent===true,rewards:"disabled"});
 }catch{return json({ok:false,error:"INVALID_PAIRING_REQUEST"},400);}
}
async function heartbeat(db:any,b:Record<string,unknown>){
 const deviceId=typeof b.deviceId==="string"?b.deviceId:"",receiptId=typeof b.receiptId==="string"?b.receiptId:"";
 const occurredAt=typeof b.occurredAt==="string"?b.occurredAt:"",signature=typeof b.signatureBase64==="string"?b.signatureBase64:"";
 if(!isUuid(deviceId)||!isUuid(receiptId)||signature.length<80||signature.length>256)return json({ok:false,error:"INVALID_HEARTBEAT_REQUEST"},400);
 let message:string;try{message=canonicalHeartbeatMessage({deviceId,receiptId,occurredAt});}catch{return json({ok:false,error:"INVALID_HEARTBEAT_REQUEST"},400);}
 if(Math.abs(Date.now()-Date.parse(occurredAt))>300000)return json({ok:false,error:"HEARTBEAT_TIMESTAMP_OUT_OF_RANGE"},400);
 const {data:device,error:lookupError}=await db.from("hermes_runtime_devices").select("id,owner_pi_uid,public_key_spki_base64").eq("id",deviceId).eq("status","active").maybeSingle();
 if(lookupError)return json({ok:false,error:"DEVICE_LOOKUP_UNAVAILABLE"},503);
 if(!device)return json({ok:false,error:"HERMES_DEVICE_NOT_ACTIVE"},401);
 if(!await verifyEd25519Heartbeat(device.public_key_spki_base64,signature,message))return json({ok:false,error:"HEARTBEAT_SIGNATURE_INVALID"},401);
 const digest=await hashHex(message);
 const {data,error}=await db.rpc("record_hermes_runtime_heartbeat",{p_owner_pi_uid:device.owner_pi_uid,p_device_id:device.id,p_receipt_id:receiptId,p_evidence_digest:digest,p_occurred_at:occurredAt,p_signature_base64:signature});
 if(error)return json({ok:false,error:String(error.message||"").includes("HERMES_DEVICE_NOT_REGISTERED")?"HERMES_DEVICE_NOT_ACTIVE":"HEARTBEAT_RECORD_FAILED"},503);
 if(data?.rate_limited)return json({ok:true,rateLimited:true,retryAfterSeconds:60,rewardable:false});
 if(!data?.ok)return json({ok:false,error:"HEARTBEAT_RECORD_FAILED"},503);
 return json({ok:true,receiptId,idempotent:data.idempotent===true,computeUnits:0,rewardable:false,lastSeenAt:data.last_seen_at||new Date().toISOString()});
}
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers:H});
 if(req.method!=="POST")return json({ok:false,error:"METHOD_NOT_ALLOWED"},405);
 let b:Record<string,unknown>|null;try{b=await bodyOf(req);}catch{b=null;}
 if(!b)return json({ok:false,error:"INVALID_REQUEST_BODY"},400);
 const db=admin();if(!db)return json({ok:false,error:"HERMES_RUNTIME_NOT_CONFIGURED"},503);
 try{const action=clean(b.action,24);if(action==="pair")return await pair(db,b);if(action==="heartbeat")return await heartbeat(db,b);return json({ok:false,error:"UNSUPPORTED_RUNTIME_ACTION"},400);}
 catch{return json({ok:false,error:"HERMES_RUNTIME_UNAVAILABLE"},503);}
});
