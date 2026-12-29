// Version-coherent shell: install only a complete, matching release.
// Keep a playing document alive; activating a worker never reloads a page.
const RELEASE='V9.8.0',prefix='zura-dlms-'+self.registration.scope+'-';
const CACHE=prefix+'v9.8.0-hardware-preflight-v980';
const FILES=['./index.html','./manifest.webmanifest','./icon-192.png','./icon-512.png'];
const scope=new URL(self.registration.scope),NAV_TIMEOUT=4500;
async function installRelease(){
 try{
  const c=await caches.open(CACHE);
  await c.addAll(FILES.map(f=>new Request(new URL(f,scope).href,{cache:'reload'})));
  const index=await c.match('./index.html'),manifest=await c.match('./manifest.webmanifest');
  if(!index||!manifest)throw Error('App shell incomplete');
  const h=await index.text(),m=JSON.parse(await manifest.text());
  if(!h.includes('DLMS 2×2 · '+RELEASE)||!h.includes('href="./manifest.webmanifest"')||!m.name?.includes(RELEASE)||m.start_url!=='./'||m.scope!=='./')throw Error('App shell version mismatch');
  await self.skipWaiting();
 }catch(e){await caches.delete(CACHE);throw e;}
}
self.addEventListener('install',event=>event.waitUntil(installRelease()));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(prefix)&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
async function appNavigation(r){
 const c=await caches.open(CACHE),cached=await c.match('./index.html');
 if(cached)return cached;
 // Exceptional cache eviction: try network with a bounded wait, but don't store an unverified shell.
 const controller=new AbortController();let timer;
 try{
  const res=await Promise.race([fetch(r,{signal:controller.signal,cache:'no-store'}),new Promise((_,reject)=>{timer=setTimeout(()=>{controller.abort();reject(Error('navigation timeout'));},NAV_TIMEOUT);})]);
  if(res.ok)return res;throw Error('navigation failed');
 }finally{clearTimeout(timer);}
}
self.addEventListener('fetch',event=>{
 const r=event.request,url=new URL(r.url);
 if(r.method!=='GET'||url.origin!==self.location.origin||!r.url.startsWith(self.registration.scope))return;
 if(r.mode==='navigate'){
  if(url.pathname===scope.pathname||url.pathname===new URL('./index.html',scope).pathname)event.respondWith(appNavigation(r));
  return;
 }
 if(FILES.some(f=>new URL(f,scope).href===r.url))event.respondWith(caches.open(CACHE).then(c=>c.match(r).then(cached=>cached||fetch(r))));
});
