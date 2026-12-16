// Smoke test for lgh35: node run.js <repoDir> <pkgsDir> <out.json> [--pt]
const {chromium}=require('playwright');
const fs=require('fs'),path=require('path');
const [repo,pkgs,out]=process.argv.slice(2);const doPT=process.argv.includes('--pt');
const fakefb=fs.readFileSync(path.join(__dirname,'fakefb.js'),'utf8');
const seed=fs.readFileSync(path.join(repo,'seed.json'),'utf8');
const mime=f=>f.endsWith('.js')?'text/javascript':f.endsWith('.json')?'application/json':f.endsWith('.html')?'text/html':'application/octet-stream';
(async()=>{
  const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
  const page=await browser.newPage({viewport:{width:1280,height:800}});
  const errors=[],warnings=[],blocked=[],cdn=new Set();
  page.on('console',m=>{const t=m.text();if(m.type()==='error')errors.push(t);else if(m.type()==='warning')warnings.push(t);});
  page.on('pageerror',e=>errors.push('pageerror: '+e.message));
  await page.route('**/*',async route=>{const u=new URL(route.request().url());
    if(u.host==='lgh.test'){let f=path.join(repo,decodeURIComponent(u.pathname));if(u.pathname==='/')f=path.join(repo,'index.html');
      if(!fs.existsSync(f))return route.fulfill({status:404,body:''});
      let body=fs.readFileSync(f);
      if(f.endsWith('index.html')){let s=body.toString();const end=s.lastIndexOf('})();\n</script>');
        if(end<0)throw new Error('appsrc end not found');
        s=s.slice(0,end)+'window.__qa={walls,fixed,ctx,furn,lamps,doors,boxes:()=>STATIC_BOXES,renderer,scene,setLamp,applyEve,startRender,stopRender,R,setQuality,getComposer:()=>composer,getGtao:()=>gtao};\n'+s.slice(end);body=s;}
      return route.fulfill({status:200,contentType:mime(f),body});}
    if(u.host==='www.gstatic.com'&&u.pathname.includes('firebase-app-compat'))return route.fulfill({contentType:'text/javascript',body:fakefb+'\nfirebase.__seed('+seed+');'});
    if(u.host==='www.gstatic.com'&&u.pathname.includes('/firebasejs/'))return route.fulfill({contentType:'text/javascript',body:''});
    if(u.host==='cdn.jsdelivr.net'&&u.pathname.startsWith('/npm/')){const rest=u.pathname.slice(5);const m=rest.match(/^((?:@[^/]+\/)?[^@/]+@[^/]+)\/(.*)$/);
      const f=m&&path.join(pkgs,m[1],m[2]);cdn.add(m?m[1]:rest);
      if(f&&fs.existsSync(f))return route.fulfill({status:200,contentType:mime(f),body:fs.readFileSync(f),headers:{'access-control-allow-origin':'*'}});
      blocked.push('404 '+u.href);return route.fulfill({status:404,body:'',headers:{'access-control-allow-origin':'*'}});}
    if(u.host==='fonts.googleapis.com')return route.fulfill({contentType:'text/css',body:''});
    blocked.push('aborted '+u.href);return route.abort();});
  await page.goto('http://lgh.test/index.html');
  await page.waitForFunction(()=>window.__qa,null,{timeout:120000});
  // wait for furniture to arrive and settle
  let prev=-1;for(let i=0;i<60;i++){const n=await page.evaluate(()=>{let c=0;__qa.furn.traverse(o=>{if(o.isMesh)c++;});return c;});if(n>0&&n===prev)break;prev=n;await page.waitForTimeout(1000);}
  await page.waitForTimeout(2500);
  const res=await page.evaluate(()=>{const q=__qa,v=new THREE.Vector3();q.scene.updateMatrixWorld(true);
    const fp=g=>{let tri=0,sx=0,sy=0,sz=0;g.traverse(o=>{if(!o.isMesh||!o.geometry)return;const p=o.geometry.attributes.position;if(!p)return;
        const ix=o.geometry.index;tri+=(ix?ix.count:p.count)/3;for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);sx+=v.x;sy+=v.y;sz+=v.z;}});
      return {tri,sx:+sx.toFixed(2),sy:+sy.toFixed(2),sz:+sz.toFixed(2)};};
    return {revision:THREE.REVISION,fp:{walls:fp(q.walls),fixed:fp(q.fixed),ctx:fp(q.ctx),furn:fp(q.furn)},lamps:q.lamps.size,doors:q.doors.length,boxCount:q.boxes().length,
      boxesHash:q.boxes().map(b=>b.map(x=>x.toFixed(4)).join(',')).join(';').length,
      composer:!!q.getComposer(),gtao:!!q.getGtao(),toneMapping:q.renderer.toneMapping,dayPrograms:q.renderer.info.programs.length};});
  // GTAO visibility override: count objects hidden during the normal pass
  res.gtaoHidesTransparent=await page.evaluate(()=>{const g=__qa.getGtao();if(!g)return null;const fn=g._overrideVisibility||g.overrideVisibility,rs=g._restoreVisibility||g.restoreVisibility;
    let before=0,during=0,after=0;__qa.scene.traverse(o=>{if(o.visible)before++;});fn.call(g);__qa.scene.traverse(o=>{if(o.visible)during++;});rs.call(g);__qa.scene.traverse(o=>{if(o.visible)after++;});return {before,during,after};});
  await page.screenshot({path:out.replace(/\.json$/,'-day.png')});
  await page.evaluate(()=>__qa.applyEve(true));await page.waitForTimeout(3000);
  res.nightPrograms=await page.evaluate(()=>__qa.renderer.info.programs.length);
  await page.evaluate(()=>{const L=[...__qa.lamps.values()][0];__qa.setLamp(L,true);});await page.waitForTimeout(2500);
  await page.evaluate(()=>{const L=[...__qa.lamps.values()][0];__qa.setLamp(L,false);});await page.waitForTimeout(2500);
  res.programsAfterLampToggle=await page.evaluate(()=>__qa.renderer.info.programs.length);
  await page.screenshot({path:out.replace(/\.json$/,'-night.png')});
  await page.evaluate(()=>__qa.applyEve(false));await page.waitForTimeout(1500);
  if(doPT){await page.evaluate(()=>__qa.startRender());const t0=Date.now();
    try{await page.waitForFunction(()=>__qa.R.pt&&__qa.R.pt.samples>=1,null,{timeout:240000});}catch(e){errors.push('pathtracer: no sample within 240 s');}
    res.pt={samples:await page.evaluate(()=>__qa.R.pt?__qa.R.pt.samples:null),secs:(Date.now()-t0)/1000};
    await page.screenshot({path:out.replace(/\.json$/,'-pt.png')});await page.evaluate(()=>__qa.stopRender());await page.waitForTimeout(1000);}
  res.errors=errors;res.warnings=[...new Set(warnings)];res.blocked=blocked;res.cdn=[...cdn].sort();
  fs.writeFileSync(out,JSON.stringify(res,null,1));console.log(JSON.stringify(res,null,1));await browser.close();
})().catch(e=>{console.error(e);process.exit(1);});
