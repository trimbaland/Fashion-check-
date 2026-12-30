// Drives the assembled magazine in a phone-sized Chromium. Needs Playwright.
const assert=require('assert'),path=require('path');const {chromium}=require('playwright');
const shots=process.env.SHOTS;
(async()=>{const b=await chromium.launch();
 async function phone(w,h){const c=await b.newContext({viewport:{width:w,height:h},deviceScaleFactor:shots?2:1,isMobile:true,hasTouch:true});const p=await c.newPage();p.errors=[];p.on('pageerror',e=>p.errors.push(e.message));p.on('console',m=>{if(m.type()==='error')p.errors.push(m.text())});await p.goto('file://'+path.resolve('src/main/assets/index.html'));await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(300);return p}
 const snap=(p,n)=>shots?p.screenshot({path:shots+'/'+n+'.png'}):0;
 async function swipe(p,x1,y1,x2,y2,hold){const s=await p.context().newCDPSession(p),pt=(x,y)=>[{x,y}];await s.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:pt(x1,y1)});for(let i=1;i<=12;i++){await s.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:pt(x1+(x2-x1)*i/12,y1+(y2-y1)*i/12)});await p.waitForTimeout(14)}if(hold)await hold();await s.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await p.waitForTimeout(700)}
 const at=p=>p.evaluate(()=>current);
 await Promise.all([[360,700],[412,870],[320,560]].map(async([w,h])=>{const p=await phone(w,h);
  for(const mode of [{size:1,paper:'day'},{size:1.3,paper:'night'}]){await p.evaluate(m=>setReading(m),mode);for(let i=0;i<33;i++){await p.evaluate(i=>{goTo(i,false);return new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))},i);const bad=await p.evaluate(()=>{const s=leaf(current).querySelector('.sheet'),out=[];if(s.scrollWidth>s.clientWidth+1)out.push('sideways overflow');s.querySelectorAll('.title .fit,.mast .fit').forEach(e=>{const r=e.getBoundingClientRect();if(r.left<-1||r.right>innerWidth+1||r.top<-1||r.bottom>innerHeight)out.push('headline clipped: '+e.textContent)});s.querySelectorAll('*').forEach(e=>{const c=getComputedStyle(e);if(c.fontFamily.includes('Bodoni')&&!(+(/opsz" (\d+)/.exec(c.fontVariationSettings)||[])[1]<=16))out.push('hairline lettering: '+e.className)});s.querySelectorAll('.prose,.cap,.for,.deck,small,.piece b,.piece .n').forEach(e=>{const h=c=>'#'+c.match(/\d+/g).slice(0,3).map(v=>(+v).toString(16).padStart(2,'0')).join('');if(contrast(h(getComputedStyle(e).color),h(getComputedStyle(s).backgroundColor))<4.5)out.push('faint text: '+e.className)});s.querySelectorAll('img').forEach(e=>{if(!e.src)out.push('missing photo')});return out});assert.deepStrictEqual(bad,[],`page ${i} at ${w}px, ${mode.paper}`)}}
  assert.deepStrictEqual(p.errors,[]);await p.context().close()}));
 const p=await phone(360,700);
 await swipe(p,310,350,100,352,()=>snap(p,'turn'));assert.equal(await at(p),1,'swipe turns one page');
 await swipe(p,60,350,300,350);assert.equal(await at(p),0,'swipe back');
 // Turning back must work every time, wherever the finger lands.
 for(let n=0;n<8;n++){await p.evaluate(()=>goTo(6,false));await swipe(p,40+n*8,120+n*60,240+n*8,130+n*60);assert.equal(await at(p),5,'swipe back '+n)}
 await p.evaluate(()=>goTo(6,false));await swipe(p,200,350,170,351,()=>p.waitForTimeout(120));assert.equal(await at(p),6,'a nudge falls back');assert.equal(await p.evaluate(()=>pos),6);
 await p.evaluate(()=>goTo(4,false));await swipe(p,180,560,180,160);assert.equal(await at(p),4);assert(await p.evaluate(()=>leaf(4).querySelector('.sheet').scrollTop)>200,'story scrolls down');
 await p.tap('#fold');await p.waitForTimeout(700);assert.equal(await p.textContent('#fold'),'Saved');assert(await p.evaluate(()=>leaf(4).querySelector('.ear i').offsetWidth)>40);await snap(p,'saved');
 const r=await p.locator('#riffle').boundingBox();await swipe(p,r.x+30,r.y+20,r.x+r.width*.62,r.y+20,async()=>{if(shots)await p.waitForTimeout(300);await snap(p,'riffle')});assert(await at(p)>14,'riffle jumps');
 await p.evaluate(()=>goTo(4,false));await p.tap('.leaf[data-leaf="4"] .figure',{position:{x:180,y:300}});await p.waitForTimeout(200);assert(await p.evaluate(()=>loupe.open));
 await p.touchscreen.tap(180,250);await p.waitForTimeout(80);await p.touchscreen.tap(180,250);await p.waitForTimeout(150);assert.equal(await p.textContent('#loupeValue'),'240%');await snap(p,'loupe');
 await p.tap('#loupeEditorial');await p.waitForTimeout(150);assert(await p.evaluate(()=>loupeImg.naturalWidth>0&&loupeImg.src===PHOTOS.x[0]));assert(await p.evaluate(()=>[...loupe.querySelectorAll('.loupe-bar button')].every(e=>{const r=e.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight})),'zoom buttons fit');await snap(p,'loupe-editorial');
 assert.equal(await p.evaluate(()=>magazineBack()),true);assert.equal(await p.evaluate(()=>loupe.open),false);
 await p.fill('#note1','Try a 40 regular');await p.locator('.leaf[data-leaf="4"] [data-item]').first().tap();
 await p.tap('#toContents');await p.waitForTimeout(200);assert.equal(await at(p),1);await p.tap('[data-toc="Saved"]');await p.waitForTimeout(100);assert.equal(await p.locator('.leaf[data-leaf="1"] .toc').count(),1);await snap(p,'contents-saved');
 await p.reload();await p.waitForTimeout(400);assert.deepStrictEqual(await p.evaluate(()=>[state.saved,state.notes[1],state.owned.includes('espressoPolo')]),[[1],'Try a 40 regular',true]);
 await p.evaluate(()=>goTo(31,false));await p.tap('#openSettings');await p.tap('[data-paper="night"]');await p.tap('[data-size="1.15"]');await p.tap('#closeSettings');await p.reload();await p.waitForTimeout(400);assert.deepStrictEqual(await p.evaluate(()=>[reading,document.documentElement.className,getComputedStyle(document.body).getPropertyValue('--type')]),[{size:1.15,paper:'night'},'night','1.15']);
 assert.deepStrictEqual(p.errors,[]);
 console.log('PASS 33 pages at three phone sizes, page turns, scrolling, corner fold, riffle, loupe, notes, reading settings and reload.');await b.close()})().catch(e=>{console.error(e);process.exit(1)});
