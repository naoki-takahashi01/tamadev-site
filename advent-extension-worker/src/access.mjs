const algorithm={name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"};
let cached;
function bytes(s){
 if(!/^[A-Za-z0-9_-]+$/.test(s))throw Error("encoding");
 return Uint8Array.from(atob(s.replace(/-/g,"+").replace(/_/g,"/")),b=>b.charCodeAt(0));
}
function decode(s){return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes(s)))}
async function keys(issuer,kid){
 if(cached?.issuer===issuer&&cached.until>Date.now()&&cached.keys.some(k=>k.kid===kid))return cached.keys;
 const res=await fetch(issuer+"/cdn-cgi/access/certs",{redirect:"error",signal:AbortSignal.timeout(3500),headers:{Accept:"application/json"}});
 if(!res.ok)throw Error("Access keys unavailable");
 const body=await res.json();
 if(!Array.isArray(body.keys))throw Error("Invalid keys");
 cached={issuer,keys:body.keys,until:Date.now()+60_000};
 return body.keys;
}
function applicationToken(req){
 const assertion=req.headers.get("Cf-Access-Jwt-Assertion");
 if(assertion!==null)return assertion;
 // Browser requests may carry the same signed application token as a cookie.
 const values=(req.headers.get("Cookie")||"").split(";").map(x=>x.trim())
  .filter(x=>x.startsWith("CF_Authorization="));
 return values.length===1?values[0].slice("CF_Authorization=".length):null;
}
export async function isAdmin(req,env,ctx){
 try{
  const issuer=String(env.ACCESS_TEAM_DOMAIN||"").trim().replace(/\/$/,"");
  const aud=String(env.ACCESS_AUD||"").trim();
  const email=String(env.ORGANIZER_EMAIL||"").trim().toLowerCase();
  if(!aud||!email)return false;
  // Cloudflare, not the caller, supplies this context for authenticated Worker invocations.
  if(ctx?.access){
   if(ctx.access.aud!==aud)return false;
   try{
    const identity=await ctx.access.getIdentity();
    if(typeof identity?.email==="string")return identity.email.trim().toLowerCase()===email;
   }catch{/* Fall back to validating the signed application token. */}
  }
  if(!/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(issuer)||!aud||!email)return false;
  const token=applicationToken(req);
  if(!token||token.length>16384)return false;
  const parts=token.split(".");
  if(parts.length!==3)return false;
  const [h,p,s]=parts;
  const header=decode(h),payload=decode(p),now=Math.floor(Date.now()/1000);
  if(header.alg!=="RS256"||typeof header.kid!=="string"||
     payload.iss!==issuer||!(payload.aud===aud||(Array.isArray(payload.aud)&&payload.aud.includes(aud)))||
     !Number.isFinite(payload.exp)||payload.exp<=now||
     (payload.nbf!==undefined&&(!Number.isFinite(payload.nbf)||payload.nbf>now))||
     typeof payload.email!=="string"||payload.email.toLowerCase()!==email)return false;
  const jwk=(await keys(issuer,header.kid)).find(k=>k.kty==="RSA"&&k.kid===header.kid);
  if(!jwk)return false;
  const publicKey=await crypto.subtle.importKey("jwk",jwk,algorithm,false,["verify"]);
  return await crypto.subtle.verify({name:algorithm.name},publicKey,bytes(s),new TextEncoder().encode(h+"."+p));
 }catch{return false}
}
