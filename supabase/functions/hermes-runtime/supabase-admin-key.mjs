function role(key){try{const payload=JSON.parse(atob(key.split(".")[1].replace(/-/g,"+").replace(/_/g,"/")));return payload.role;}catch{return null;}}
export function getSupabaseAdminCredential(raw,legacy){
 try{const secret=JSON.parse(raw||"")?.default;if(typeof secret==="string"&&secret.startsWith("sb_secret_")&&secret.length>20)return{key:secret};}catch{/* check legacy fallback */}
 const key=typeof legacy==="string"?legacy.trim():"";
 return key.length>20&&role(key)==="service_role"?{key,legacy:true}:null;
}
