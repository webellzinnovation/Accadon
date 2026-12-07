import {createPublicKey,createVerify,type JsonWebKey as NodeJWK} from 'node:crypto';

export type GoogleClaims={sub:string;email:string;name:string;email_verified:boolean};

const JWKS_URL=()=>process.env.GOOGLE_JWKS_URL||'https://www.googleapis.com/oauth2/v3/certs';
let cache:{keys:{kid:string;jwk:NodeJWK}[];fetchedAt:number}|null=null;
const CACHE_MS=60*60*1000;

const b64url=(s:string)=>Buffer.from(s.replace(/-/g,'+').replace(/_/g,'/'),'base64');

async function jwks(){
 if(cache&&Date.now()-cache.fetchedAt<CACHE_MS)return cache.keys;
 const res=await fetch(JWKS_URL());
 if(!res.ok)throw new Error('JWKS unavailable');
 const body=await res.json() as {keys?:({kid:string}&NodeJWK)[]};
 cache={keys:(body.keys||[]).filter(k=>k.kid).map(k=>({kid:k.kid,jwk:k})),fetchedAt:Date.now()};
 return cache.keys;
}

/** Verify a Google ID token (RS256 JWT) against Google's JWKS and the configured client id. */
export async function verifyGoogleIdToken(token:string,clientId:string):Promise<GoogleClaims>{
 const parts=token.split('.');
 if(parts.length!==3)throw new Error('Not a JWT');
 const header=JSON.parse(b64url(parts[0]).toString('utf8')) as {alg?:string;kid?:string};
 if(header.alg!=='RS256'||!header.kid)throw new Error('Unexpected token header');
 const claims=JSON.parse(b64url(parts[1]).toString('utf8')) as Record<string,unknown>;
 const keys=await jwks();
 const key=keys.find(k=>k.kid===header.kid);
 if(!key){cache=null;const retry=(await jwks()).find(k=>k.kid===header.kid);if(!retry)throw new Error('Unknown signing key');return verifyWith(retry.jwk)}
 return verifyWith(key.jwk);

 function verifyWith(jwk:NodeJWK):GoogleClaims{
  const verifier=createVerify('RSA-SHA256');
  verifier.update(parts[0]+'.'+parts[1]);
  if(!verifier.verify(createPublicKey({key:jwk,format:'jwk'}),b64url(parts[2])))throw new Error('Bad signature');
  const iss=String(claims.iss||'');
  if(iss!=='accounts.google.com'&&iss!=='https://accounts.google.com')throw new Error('Bad issuer');
  const aud=claims.aud;
  if((Array.isArray(aud)?!aud.includes(clientId):aud!==clientId))throw new Error('Wrong audience');
  if(typeof claims.exp!=='number'||claims.exp*1000<Date.now()-30000)throw new Error('Token expired');
  if(claims.email_verified!==true)throw new Error('Email not verified');
  const email=String(claims.email||'').toLowerCase();
  if(!claims.sub||!email)throw new Error('Missing claims');
  return{sub:String(claims.sub),email,name:String(claims.name||email.split('@')[0]).slice(0,100),email_verified:true};
 }
}
