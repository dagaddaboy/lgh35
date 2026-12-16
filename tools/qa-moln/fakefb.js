// Minimal in-memory stand-in for the Firebase compat SDK (app/auth/firestore) used by index.html.
(function(){
  const store=new Map(); // path -> data
  const listeners=[];    // {col, cb}
  const parent=p=>p.split('/').slice(0,-1).join('/');
  const snapOf=(col,changes)=>{const docs=[...store.entries()].filter(([p])=>parent(p)===col)
      .map(([p,d])=>({id:p.split('/').pop(),data:()=>JSON.parse(JSON.stringify(d))}));
    return {docs,size:docs.length,forEach:f=>docs.forEach(f),docChanges:()=>changes||docs.map(doc=>({type:'added',doc}))};};
  const notify=(path,type)=>{const col=parent(path);for(const L of listeners)if(L.col===col){
      const d=store.get(path);const doc={id:path.split('/').pop(),data:()=>JSON.parse(JSON.stringify(d||{}))};
      setTimeout(()=>L.cb(snapOf(col,[{type,doc}])),0);}};
  const docRef=path=>({id:path.split('/').pop(),path,
    set:async d=>{const had=store.has(path);store.set(path,JSON.parse(JSON.stringify(d)));notify(path,had?'modified':'added');},
    update:async d=>{store.set(path,Object.assign({},store.get(path)||{},JSON.parse(JSON.stringify(d))));notify(path,'modified');},
    delete:async()=>{store.delete(path);notify(path,'removed');}});
  const colRef=col=>({doc:id=>docRef(col+'/'+(id||Math.random().toString(36).slice(2))),
    onSnapshot:(cb)=>{const L={col,cb};listeners.push(L);setTimeout(()=>cb(snapOf(col)),0);return ()=>{const i=listeners.indexOf(L);if(i>=0)listeners.splice(i,1);};}});
  const db={collection:colRef,doc:docRef,batch:()=>{const ops=[];return {set:(r,d)=>ops.push(()=>r.set(d)),update:(r,d)=>ops.push(()=>r.update(d)),delete:r=>ops.push(()=>r.delete()),commit:async()=>{for(const o of ops)await o();}};}};
  const user={email:'qa@example.test',displayName:'QA'};
  const auth={onAuthStateChanged:cb=>{setTimeout(()=>cb(user),0);return ()=>{};},signInWithPopup:async()=>({user}),signInWithRedirect:()=>{},signOut:async()=>{}};
  const authFn=()=>auth;authFn.GoogleAuthProvider=function(){};
  window.firebase={initializeApp:()=>({}),firestore:()=>db,auth:authFn,
    __seed:seed=>{for(const L of seed.layouts){store.set('lgh35_layouts/'+L.id,{name:L.name,order:L.order||0});
      for(const [iid,it] of Object.entries(L.items))store.set('lgh35_layouts/'+L.id+'/items/'+iid,it);}}};
})();
