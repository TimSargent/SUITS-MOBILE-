// Public, read-only availability probe. Fixed queries, zero returned rows, no identifiers or credentials in response.
export const healthRevision='2026-12-10.1';
export async function probeMultiplayer(db){
 try{
  const profiles=await db('suits_profiles?select=user_id,snapshot&limit=0');
  const matches=await db('suits_pvp_matches?select=id,status,version,state&limit=0');
  if(!Array.isArray(profiles)||profiles.length||!Array.isArray(matches)||matches.length)throw Error('Unexpected health response');
  return {status:200,body:{ok:true,revision:healthRevision}};
 }catch{return {status:503,body:{ok:false,revision:healthRevision}}}
}
