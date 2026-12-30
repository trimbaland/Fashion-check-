// The magazine: page order, page rendering, page turning, and the reader's saved state.
const $=id=>document.getElementById(id);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const native=window.AndroidWorkbook;
const callNative=(name,...args)=>{try{if(native&&typeof native[name]==="function")return native[name](...args)}catch(e){}};

/* ---- Art direction: [seamless paper colour, ink, opener layout, pull quote taken word for word from the story] ---- */
const art=[
 ["#cf6a34","#fff4e2","behind","The new formality is less about wearing a suit and more about inheriting its composure."],
 ["#d8c23c","#14150c","side","Pick one unmistakable utility piece: a simple olive field jacket."],
 ["#1f4535","#f6ead2","close","One memorable texture against simple, quietly confident pieces."],
 ["#b3121d","#ffffff","behind","It is a strong evening uniform, not a theme party."],
 ["#eeabb3","#4a0c1d","side","Rather than dressing in one loud colour, give burgundy a neutral canvas."],
 ["#27774d","#fff6dd","behind","The polo is where you can show your arms."],
 ["#7db3dc","#0f2238","behind","This is luxury as a state of being rather than an occasion."],
 ["#e58f70","#2a1109","close","Keep the overshirt open to create a vertical line, and let the T-shirt fit the arms naturally."],
 ["#4a2a1a","#f7e08c","behind","This season's surprise is that denim can look almost like tailoring."],
 ["#1d49c4","#fff04d","close","The feeling of the catwalk without needing neon nylon or enormous trousers."],
 ["#11504d","#f8e8cb","side","Undo one or two buttons, not all of them."],
 ["#f3dc83","#17233d","behind","The blazer shoulder should follow your real shoulder, not extend dramatically past it."],
 ["#3a78b8","#ffffff","scene","The cloth is the event, not the branding."],
 ["#f27058","#2b0b06","side","A muscular leg deserves to be seen."],
 ["#f6b93f","#46190a","close","A knit which catches daylight has more visual interest than a flat T-shirt."],
 ["#ff8438","#0d1542","behind","Open the collar and keep the outfit free of loud prints."],
 ["#c9222b","#fff3df","side","Relaxed polish rather than an actual sports outfit."],
 ["#ada0db","#18102d","behind","Let a little neckline and the texture of the fabric make the outfit feel sensual."],
 ["#74202c","#f6d9ab","stride","Choose the one that makes the rest of your wardrobe feel elevated."],
 ["#d39a3a","#1d1709","behind","Nothing else needs to change merely because the season changes."],
 ["#a6bccd","#2a140d","side","A fabric with depth and warmth is a safer investment than the fleeting silhouette of a single show."],
 ["#c8ccd1","#121215","behind","Mix matte wool and knit to create depth."],
 ["#b7dbec","#7a1424","close","One new knit at most."],
 ["#0f4632","#f5dbab","behind","A rich, tactile evening jacket can remain relevant even if more fleeting runway ideas change."]
];
const seasonArt=[["#cf6a34","#fff4e2",[1,3,5]],["#7db3dc","#0f2238",[7,11,12]],["#f6b93f","#46190a",[14,16,15]],["#74202c","#f6d9ab",[20,24,19]]];
const months=["January","February","March","April","May","June","July","August","September","October","November","December"];
const laws=[["Defined shoulder","Natural shoulder seams and sleeves that frame your arms."],["Clean waist","Skim the torso; choose shorter, less bulky outerwear."],["Room to move","Mid-to-high rise, athletic straight trousers and a clean hem."],["Build, don’t replace","Repeat the core colours, fabrics and pieces all year."]];
const weather=["On cold or wet days, add your brown puffer or a warm coat and use boots instead of loafers.","For a chilly UK spring day, add a fine merino knit under the jacket. For a warmer city break, remove the outer layer.","On a cooler September evening, add the navy Harrington or olive overshirt from spring.","On a very cold day, layer a wool coat or your puffer over the outfit and use weatherproof boots."];
const isSans=l=>l.family==="Utility"||l.family==="Sport";

/* ---- Saved state: same key and format as version 1, so an update keeps everything ---- */
const storageKey="ollie-style-workbook-2027-v1",placeKey="ollie-magazine-place",readingKey="ollie-magazine-reading",turnedKey="ollie-magazine-turned";
let reading={size:1,paper:"day"};
try{const v=JSON.parse(localStorage.getItem(readingKey));if(v)reading={size:[1,1.15,1.3].includes(v.size)?v.size:1,paper:v.paper==="night"?"night":"day"}}catch(e){}
let state={saved:[],owned:[...ownedInitial],notes:{}};
function decodeState(raw){try{const s=JSON.parse(raw);if(!s||!Array.isArray(s.saved)||!Array.isArray(s.owned)||!s.notes||typeof s.notes!=="object"||Array.isArray(s.notes))return null;const notes={};for(const [k,v] of Object.entries(s.notes)){const id=Number(k);if(Number.isInteger(id)&&id>=1&&id<=24&&typeof v==="string")notes[id]=v}return {saved:[...new Set(s.saved.filter(x=>Number.isInteger(x)&&x>=1&&x<=24))],owned:[...new Set(s.owned.filter(x=>typeof x==="string"&&Object.prototype.hasOwnProperty.call(itemInfo,x)))],notes}}catch(e){return null}}
let nativeState=null,browserState=null;
nativeState=decodeState(callNative("getState"));
try{browserState=decodeState(localStorage.getItem(storageKey))}catch(e){}
state=nativeState||browserState||state;
function persist(){const json=JSON.stringify(state);let ok=false;try{localStorage.setItem(storageKey,json);ok=true}catch(e){}return !!callNative("saveState",json)||ok}
const isSaved=id=>state.saved.includes(id);
function toggleSave(id){state.saved=isSaved(id)?state.saved.filter(x=>x!==id):[...state.saved,id];const ok=persist();callNative("tick",true);syncSave();refresh("contents","wardrobe");if(!ok)toast("Saved for this session only")}
function setOwned(id,on){state.owned=on?[...new Set([...state.owned,id])]:state.owned.filter(x=>x!==id);persist();callNative("tick",false);document.querySelectorAll('[data-item="'+id+'"]').forEach(e=>{e.checked=on});const t=$("tally");if(t)t.innerHTML=tally();refresh("contents");const o=$("outfits");if(o)o.innerHTML=outfits();document.querySelectorAll("[data-owns]").forEach(e=>{e.textContent=ownsLine(looks[e.dataset.owns-1])})}
let toastTimer;function toast(s){$("toast").textContent=s;$("toast").classList.add("visible");clearTimeout(toastTimer);toastTimer=setTimeout(()=>$("toast").classList.remove("visible"),2200)}

/* ---- The running order ---- */
const pages=[{type:"cover"},{type:"contents"},{type:"letter"}];
seasons.forEach((s,i)=>{pages.push({type:"season",season:i});looks.filter(l=>l.season===i).forEach(l=>pages.push({type:"look",id:l.id}))});
pages.push({type:"wardrobe"},{type:"colophon"});
const pageOf=id=>pages.findIndex(p=>p.type==="look"&&p.id===id);
const pageNamed=t=>pages.findIndex(p=>p.type===t);
// The cover star is this month's look. Until 2027 starts, the magazine is on its January issue.
function coverLook(now=new Date()){const m=now.getFullYear()<2027?0:now.getMonth();return looks.find(l=>l.when===months[m])}
const cover=coverLook();
function pageColours(p){if(p.type==="look")return art[p.id-1];if(p.type==="season")return seasonArt[p.season];if(p.type==="cover")return art[cover.id-1];return reading.paper==="night"?["#151317","#f1edf0"]:["#ffffff","#111012"]}
function pageTitle(p){return p.type==="look"?looks[p.id-1].name:p.type==="season"?seasons[p.season].name:{cover:"Cover",contents:"Contents",letter:"The cut",wardrobe:"My wardrobe",colophon:"Behind the pages"}[p.type]}

/* ---- Page rendering ---- */
let tocFilter="All",wardrobeFilter="core",query="",place=0;
const tocFilters=["All","Saved","Tailoring","Utility","Heritage","Sport","Colour"];
const arrow='<svg width="30" height="10" viewBox="0 0 30 10" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M0 5h28M24 1l4 4-4 4"/></svg>';
const img=(id,kind,alt)=>'<img data-photo="'+kind+(id-1)+'" alt="'+esc(alt)+'" decoding="async">';
const shot=id=>PHOTOS.x[id-1];
const altFor=(l,kind)=>l.name+(kind==="x"?": editorial portrait":kind==="r"?": runway version. "+l.runway:": everyday version");
const thumb=id=>'<span class="thumb" style="background-image:var(--thumbs);background-position:'+((id-1)%6*20)+'% '+(Math.floor((id-1)/6)*100/3)+'%"></span>';
function titleHTML(l,axis="x"){const m=/^The (.+)$/.exec(l.name),rest=m?m[1]:l.name,lines=axis==="x"&&rest.length>8?rest.split(" "):[rest];
  return '<h2 class="title'+(isSans(l)?" sans":"")+'">'+(m?'<span class="the">The</span> ':"")+lines.map(w=>'<span class="fit" data-axis="'+axis+'">'+esc(w)+'</span>').join(" ")+'</h2>'}
function figure(id,kind="r"){const l=looks[id-1];return '<button class="figure" data-zoom="'+id+'" data-variant="'+kind+'" aria-label="Look closer at '+esc(altFor(l,kind))+'">'+img(id,kind,altFor(l,kind))+'</button>'}

function coverPage(){const l=cover;return '<div class="studio cover'+(l.id===1?" portrait":"")+'"><h1 class="mast"><span class="fit" data-axis="x">OLLIE</span></h1><div class="figure">'+img(l.id,l.id===1?"x":"r",altFor(l,l.id===1?"x":"r"))+'</div><div class="veil"></div><div class="issue label"><b>'+l.when+'</b>2027</div><div class="lines">'+titleHTML(l)+'<p>'+esc(l.trend)+', and twenty-three more looks for the year ahead</p><button class="turnme" data-go="1">Open the magazine '+arrow+'</button></div><div class="sheen" id="sheen"></div></div>'}

function visibleLooks(){return looks.filter(l=>tocFilter==="All"||(tocFilter==="Saved"?isSaved(l.id):l.family===tocFilter))}
function contentsPage(){const list=visibleLooks();const p=place>2&&pages[place]&&pages[place].type==="look"?pages[place]:null;
  return '<div class="wrap"><h2 class="big">Contents</h2>'+(p?'<button class="resume" data-go="'+place+'">Pick up at <b>'+esc(pageTitle(p))+'</b></button>':"")+(tocFilter==="All"?'<button class="resume wear" data-go="'+pageNamed("wardrobe")+'">'+(missing(closest()[0]).length?"Closest to ready: ":"Ready to wear: ")+'<b>'+esc(closest()[0].name)+'</b></button>':"")+
  '<div class="chips" role="group" aria-label="Filter the stories">'+tocFilters.map(f=>'<button class="chip" data-toc="'+f+'" aria-pressed="'+(f===tocFilter)+'">'+f+'</button>').join("")+'</div>'+
  (list.length?seasons.map((s,i)=>{const g=list.filter(l=>l.season===i);return g.length?'<button class="toc-season" data-go="'+pages.findIndex(p=>p.type==="season"&&p.season===i)+'"><span>'+s.name+'</span><span class="label">'+s.short+'</span></button>'+g.map(l=>'<button class="toc'+(isSaved(l.id)?" saved":"")+'" data-go="'+pageOf(l.id)+'">'+thumb(l.id)+'<span><b style="--len:'+longest(l.name)+'">'+esc(l.name)+'</b><small>'+l.when+'. '+esc(l.trend)+'</small></span><span class="pg">'+(pageOf(l.id)+1)+'</span></button>').join(""):""}).join(""):'<p class="none">No pages saved yet. Tap Save on any story and its corner folds down, then it waits for you here.</p>')+
  (tocFilter==="All"?'<button class="toc-season" data-go="'+pageNamed("wardrobe")+'"><span>My wardrobe</span><span class="label">'+(pageNamed("wardrobe")+1)+'</span></button><button class="toc-season" data-go="'+pageNamed("colophon")+'"><span>Behind the pages</span><span class="label">'+(pageNamed("colophon")+1)+'</span></button>':"")+'</div><div class="end"></div>'}

function letterPage(){return '<div class="wrap"><h2 class="big">The cut</h2><p class="deck" style="padding-top:22px">Modern Continental Masculinity.</p><p class="prose drop" style="--tone:var(--accent)">Twenty-four signature looks inspired by the runways, translated into a wearable wardrobe around you. Edited for Ollie: 173 cm, around 80 kg, muscular shoulders and thighs, real-life British weather and European escapes.</p><ol class="laws">'+laws.map(x=>'<li><b>'+esc(x[0])+'</b><p>'+esc(x[1])+'</p></li>').join("")+'</ol></div>'+nextTile(3)}

function seasonPage(i){const s=seasons[i],a=seasonArt[i];return '<div class="studio trio"><div class="opener-top label"><span>'+s.when+'</span></div><h2 class="title" style="z-index:0">'+s.name.split(" ").map(w=>'<span class="fit" data-axis="x">'+w+'</span>').join(" ")+'</h2>'+a[2].map(id=>figure(id)).join("")+'</div><div class="wrap"><p class="deck">'+esc(s.sub)+'</p><p class="for">'+esc(s.status)+'</p><p class="prose drop">'+esc(s.intro)+'</p><div style="margin-top:36px;border-top:2px solid var(--ink)">'+looks.filter(l=>l.season===i).map(l=>'<button class="toc" data-go="'+pageOf(l.id)+'">'+thumb(l.id)+'<span><b style="--len:'+longest(l.name)+'">'+esc(l.name)+'</b><small>'+l.when+'. '+esc(l.occasion)+'</small></span><span class="pg">'+(pageOf(l.id)+1)+'</span></button>').join("")+'</div></div><div class="end"></div>'}

function piece(k,uses){return '<label class="piece"><b>'+esc(itemInfo[k][0])+'</b><input type="checkbox" data-item="'+k+'" aria-label="I own: '+esc(itemInfo[k][0])+'"'+(state.owned.includes(k)?" checked":"")+'><span class="n">'+esc(itemInfo[k][2])+'</span><span class="uses">'+esc(uses)+'</span></label>'}
const usedIn=k=>looks.filter(l=>l.items.includes(k));
function sourceLinks(keys){return keys.map(k=>'<a href="'+esc(sources[k].url)+'" target="_self" rel="noopener">'+esc(sources[k].title)+'<small>'+esc(sources[k].date)+'</small></a>').join("")}
const longest=t=>Math.max(...t.split(/\s+/).map(w=>w.length));
function nextTile(n){const p=pages[n];if(!p)return "";const c=pageColours(p),id=p.type==="look"?p.id:p.type==="season"?seasonArt[p.season][2][2]:0;return '<button class="next'+(p.type==="look"?" pictured":"")+'" data-go="'+n+'" style="--nbg:'+c[0]+';--non:'+c[1]+';--len:'+longest(pageTitle(p))+'"><span class="label">Turn the page</span><span class="n">'+esc(pageTitle(p))+'</span>'+(id&&p.type==="look"?thumb(id):"")+'</button>'}

function lookPage(id){const l=looks[id-1],a=art[id-1],mode=a[2];
  const cap='<p class="opener-cap">'+esc(l.runway.split(" · ").join(", "))+'</p>',top='<div class="opener-top label"><span>'+l.when+'</span></div>';
  const plate=shot(id)&&!["scene","stride"].includes(mode)&&id!==1?'<button class="plate feature" data-zoom="'+id+'" data-variant="x" aria-label="Look closer at '+esc(altFor(l,"x"))+'">'+img(id,"x",altFor(l,"x"))+'</button>':"";
  const open=mode==="scene"?'<div class="scenery">'+img(id,"x",altFor(l,"x"))+'</div>'+top+titleHTML(l).replace("Tailor",'Ta<i class="parting"></i>ilor')+'<div class="scenery front">'+img(id,"f","")+'</div><button class="scene-tap" data-zoom="'+id+'" data-variant="x" aria-label="Look closer at '+esc(altFor(l,"x"))+'"></button>':mode==="stride"?top+titleHTML(l)+figure(id,"x"):mode==="close"?top+figure(id)+'<div class="slab">'+titleHTML(l)+cap+'</div>':top+titleHTML(l,mode==="side"?"y":"x")+figure(id)+cap;
  return '<article class="'+(isSans(l)?"sans-story":"")+'"><div class="studio '+mode+'">'+open+'</div>'+
  '<div class="wrap"><p class="deck">'+esc(l.trend)+'</p><p class="for">'+esc(l.occasion.split(" · ").join(", "))+'</p>'+(mode==="scene"||mode==="stride"?'<p class="cap">On the page: '+esc(l.runway.split(" · ").join(", ").replace(/^./,c=>c.toLowerCase()))+'</p>':"")+'<p class="prose drop">'+esc(l.editor)+'</p></div>'+
  plate+'<div class="pull"><p>'+esc(a[3])+'</p></div>'+
  '<button class="plate" data-zoom="'+id+'" data-variant="e" aria-label="Look closer at '+esc(l.name)+', everyday version">'+img(id,"e",altFor(l,"e"))+'</button>'+
  '<div class="wrap"><p class="cap">Your everyday edit: '+esc(l.items.map(k=>itemInfo[k][0]).join(", "))+'. Tap to look closer.</p><h3 class="head">How to wear it</h3><p class="prose">'+esc(l.translation)+'</p></div>'+
  (plate?"":'<div class="detail"><p class="cap">'+esc(itemInfo[l.items[0]][0])+'</p><div class="crop">'+img(id,"e","")+'</div></div>')+
  '<div class="wrap"><h3 class="head">Cut for you</h3><p class="prose">'+esc(l.fit)+'</p><p class="weather">'+esc(weather[l.season])+'</p>'+
  '<h3 class="head">The pieces</h3><p class="for" data-owns="'+id+'">'+ownsLine(l)+'</p><div class="pieces">'+l.items.map(k=>{const n=usedIn(k).length;return piece(k,n>1?"Works in "+n+" looks":"Only in this look")}).join("")+'</div><p class="cap">Search terms for M&amp;S, John Lewis, Uniqlo, Next or good second-hand, not guaranteed stock.</p>'+
  '<h3 class="head"><label for="note'+id+'">Notes in the margin</label></h3><textarea class="margin-note" id="note'+id+'" data-note="'+id+'" placeholder="Size to try, alterations, an occasion…">'+esc(state.notes[id]||"")+'</textarea>'+
  '<h3 class="head">On the runway</h3><div class="reads">'+sourceLinks(l.sources)+'</div><p class="cap">Portraits are AI visualisations based on your photos, not designer campaign photography.</p></div>'+nextTile(pageOf(id)+1)+'</article>'}

const coreIDs=["charcoalTrousers","indigoJeans","beigeJeans","ivoryPolo","brownLoafers","navyHarrington","stoneChinos","whiteTee","oliveField","brownPuffer"];
const wardrobeFilters={core:"Core ten",all:"Everything",missing:"To find",owned:"Owned",saved:"From saved looks",season:"This season"};
const wardrobeIDs=()=>[...new Set(looks.flatMap(l=>l.items))];
function wardrobeItems(){const test={core:k=>coreIDs.includes(k),all:()=>true,missing:k=>!has(k),owned:has,saved:k=>usedIn(k).some(l=>isSaved(l.id)),season:k=>usedIn(k).some(l=>l.season===cover.season)}[wardrobeFilter];
  return wardrobeIDs().filter(k=>test(k)&&itemInfo[k].join(" ").toLowerCase().includes(query.trim().toLowerCase())).sort((a,b)=>has(a)-has(b)||usedIn(b).length-usedIn(a).length||itemInfo[a][0].localeCompare(itemInfo[b][0]))}
function wardrobeList(){const items=wardrobeItems();return items.length?items.map(k=>{const u=usedIn(k);return piece(k,u.map(l=>l.name).join(", "))}).join(""):'<p class="none">Nothing here yet. Try Everything, or a different search.</p>'}
function tally(){const ids=wardrobeIDs(),n=ids.filter(k=>state.owned.includes(k)).length;return '<div><b>'+n+'</b><span>pieces owned</span></div><div><b>'+(ids.length-n)+'</b><span>to consider,<br>not a shopping list</span></div>'}
// What can be worn now, what is nearly there, and which single piece helps most.
const has=k=>state.owned.includes(k),missing=l=>l.items.filter(k=>!has(k));
function ownsLine(l){const n=missing(l).length;return n?"You own "+(l.items.length-n)+" of "+l.items.length:"You own every piece. Wear it."}
function closest(){return [...looks].sort((a,b)=>missing(a).length-missing(b).length||(b.season===cover.season)-(a.season===cover.season)||a.id-b.id).slice(0,Math.max(4,Math.min(8,looks.filter(l=>!missing(l).length).length)))}
function bestBuys(){return wardrobeIDs().filter(k=>!has(k)).map(k=>({k,uses:usedIn(k),done:usedIn(k).filter(l=>missing(l).length===1)})).sort((a,b)=>b.done.length-a.done.length||b.uses.length-a.uses.length||itemInfo[a.k][0].localeCompare(itemInfo[b.k][0])).slice(0,3)}
const names=a=>a.length<2?a.join(""):a.slice(0,-1).join(", ")+" and "+a.at(-1);
function outfits(){const list=closest(),ready=list.filter(l=>!missing(l).length).length,buys=bestBuys();
  return '<h3 class="head">'+(ready?"Ready to wear":"Closest to ready")+'</h3><div class="fits">'+list.map(l=>{const m=missing(l);return '<button class="toc" data-go="'+pageOf(l.id)+'">'+thumb(l.id)+'<span><b style="--len:'+longest(l.name)+'">'+esc(l.name)+'</b><small class="need">'+(m.length?"Needs "+esc(names(m.map(k=>itemInfo[k][0].replace(/^./,c=>c.toLowerCase())))):"You own every piece")+'</small><span class="meter" aria-hidden="true">'+[...l.items].sort((a,b)=>has(b)-has(a)).map(k=>'<i'+(has(k)?' class="has"':"")+'></i>').join("")+'</span></span><span class="pg">'+(pageOf(l.id)+1)+'</span></button>'}).join("")+'</div>'+
  (buys.length?'<h3 class="head">Best next pieces</h3><ol class="buys">'+buys.map(b=>'<li><span class="count">'+b.uses.length+'</span><div><b>'+esc(itemInfo[b.k][0])+'</b><small>'+(b.uses.length>1?"Looks it works in":"Look it works in")+(b.done.length?". Completes "+esc(names(b.done.map(l=>l.name))):"")+'</small></div></li>').join("")+'</ol>':"")}
function wardrobePage(){return '<div class="wrap"><h2 class="big">My wardrobe</h2><p class="prose">Mark what you already own. Start with the core ten and substitute similar items. Your dark brown Supima polo, light beige jeans, dark indigo jeans and brown puffer already anchor several outfits.</p><div class="tally" id="tally">'+tally()+'</div><div id="outfits">'+outfits()+'</div><h3 class="head">Every piece</h3><div class="chips" role="group" aria-label="Filter the pieces">'+Object.entries(wardrobeFilters).map(([k,v])=>'<button class="chip" data-ward="'+k+'" aria-pressed="'+(k===wardrobeFilter)+'">'+v+'</button>').join("")+'</div><input class="search" id="wardrobeSearch" type="search" placeholder="Search the pieces" aria-label="Search the pieces" value="'+esc(query)+'"><div class="pieces" id="wardrobeList">'+wardrobeList()+'</div></div><div class="end"></div>'}
function colophonPage(){return '<div class="wrap"><h2 class="big">Behind the pages</h2><p class="prose">Researched 29 December 2026. The runway-side portraits are original AI-generated editorial interpretations of reported runway trends, not photographs of real designer shows. Read the linked reports to see the actual collections. Late 2027 is a forward-looking wardrobe plan, not a claim about shows that have yet to happen.</p><p class="prose">Style is a practical expression of who you are. These are visual suggestions, not fit guarantees. Portraits are approximations of your photographs, and clothing descriptions are shopping criteria, not verified stock.</p><h3 class="head">Your copy</h3><p class="prose">Saved looks, pieces and notes stay private on this phone. Export them as a text file to keep or move them.</p><button class="wide solid" id="exportNotes">Export my notes</button><button class="wide" id="resetWorkbook">Reset my copy</button><h3 class="head">Further reading</h3><div class="reads">'+Object.keys(sources).map(k=>'<a href="'+esc(sources[k].url)+'" target="_self" rel="noopener">'+esc(sources[k].title)+'<small>'+esc(sources[k].date)+'. '+esc(sources[k].note)+'</small></a>').join("")+'</div><button class="wide" data-go="0">Back to the cover</button></div><div class="end"></div>'}
function pageHTML(i){const p=pages[i];return p.type==="look"?lookPage(p.id):p.type==="season"?seasonPage(p.season):{cover:coverPage,contents:contentsPage,letter:letterPage,wardrobe:wardrobePage,colophon:colophonPage}[p.type]()}

/* ---- The book ---- */
const book=$("book");let current=0,mounted=new Set();
book.innerHTML=pages.map((p,i)=>{const c=pageColours(p),next=pages[i+1]?pageColours(pages[i+1])[0]:"#ddd";return '<section class="leaf" data-leaf="'+i+'" aria-label="'+esc(pageTitle(p))+'" style="z-index:'+(pages.length-i)+';--pbg:'+c[0]+';--pon:'+c[1]+';--tone:'+c[0]+';--under:'+next+'"><div class="turn"><div class="sheet"></div>'+(p.type==="look"?'<button class="ear" data-save="'+p.id+'" aria-pressed="'+isSaved(p.id)+'" aria-label="Fold the corner to save '+esc(pageTitle(p))+'"><i></i></button>':"")+'<div class="shade"></div><div class="gleam"></div></div></section>'}).join("");
$("riffleTicks").innerHTML=pages.map(p=>'<i class="'+(p.type==="look"?"":"head")+'"></i>').join("");
$("riffle").setAttribute("aria-valuemax",pages.length);
document.documentElement.style.setProperty("--thumbs","url("+PHOTOS.thumbs+")");
const leaf=i=>book.querySelector('[data-leaf="'+i+'"]');
function dress(root){root.querySelectorAll("img[data-photo]").forEach(e=>{const k=e.dataset.photo;e.src=PHOTOS[k[0]][+k.slice(1)];e.decode?.().catch(()=>{})});fitTitles(root)}
// Reading settings: paper colour and text size.
function contrast(a,b){const [x,y]=[luminance(a),luminance(b)].sort((p,q)=>q-p);return (x+.05)/(y+.05)}
function dressLeaves(){const night=reading.paper==="night",paper=night?"#151317":"#ffffff",root=document.documentElement;root.classList.toggle("night",night);root.style.setProperty("--type",reading.size);
  pages.forEach((p,i)=>{const l=leaf(i);if(!l)return;const c=pageColours(p),tone=contrast(c[0],paper)>=3?c[0]:contrast(c[1],paper)>=3?c[1]:night?"#f1edf0":"#111012",next=pages[i+1]?pageColours(pages[i+1])[0]:c[0];Object.entries({pbg:c[0],pon:c[1],tone,under:next}).forEach(([k,v])=>l.style.setProperty("--"+k,v))})}
function setReading(change){Object.assign(reading,change);try{localStorage.setItem(readingKey,JSON.stringify(reading))}catch(e){}dressLeaves();
  const s=leaf(current)?.querySelector(".sheet"),at=s?s.scrollTop/(s.scrollHeight||1):0;[...mounted].forEach(i=>{unmount(i);mount(i)});if(s)s.scrollTop=at*s.scrollHeight;arrive(current,true);show(current);markReading()}
function markReading(){document.querySelectorAll("[data-size]").forEach(b=>b.setAttribute("aria-pressed",+b.dataset.size===reading.size));document.querySelectorAll("[data-paper]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.paper===reading.paper))}
// Display type is set to the exact width of the page, like a printed headline.
function fitTitles(root){root.querySelectorAll(".fit").forEach(e=>{const y=e.dataset.axis==="y",studio=e.closest(".studio"),h=studio.clientHeight;e.style.fontSize="100px";
    const len=y?e.offsetHeight:e.offsetWidth;if(!len)return;
    const room=y?h-190:e.parentElement.clientWidth;e.style.fontSize=Math.min(100*room/len,y?studio.clientWidth*.36:h*.2)+"px"});
  root.querySelectorAll(".stride .title").forEach(t=>{const f=[...t.querySelectorAll(".fit")],z=Math.min(...f.map(e=>parseFloat(e.style.fontSize)));f.forEach((e,i)=>{e.style.fontSize=z*(i?.88:1)+"px"})});
  root.querySelectorAll(".behind").forEach(s=>{const t=s.querySelector(".title"),last=t.lastElementChild;s.style.setProperty("--drop",(t.offsetTop+t.offsetHeight-last.offsetHeight*.42)+"px")});
  root.querySelectorAll(".cover").forEach(s=>{const h=s.querySelector(".mast").offsetHeight;s.style.setProperty("--covertop",(10+h*.5)+"px");s.style.setProperty("--issuetop",(26+h)+"px")})}
function mount(i){if(i<0||i>=pages.length||mounted.has(i))return;mounted.add(i);const s=leaf(i)?.querySelector(".sheet");if(!s)return;s.innerHTML=pageHTML(i);dress(s)}
function unmount(i){mounted.delete(i);const s=leaf(i)?.querySelector(".sheet");if(s)s.innerHTML=""}
function refresh(...types){pages.forEach((p,i)=>{if(types.includes(p.type)&&mounted.has(i)&&i!==current){unmount(i);mount(i)}})}
function around(i){for(const k of [i,i+1,i-1,i+2])mount(k);for(const k of [...mounted])if(Math.abs(k-i)>3)unmount(k)}
function arrive(i,quiet,later){const moved=i!==current;current=i;if(!later)around(i);const p=pages[i],c=pageColours(p);
  document.documentElement.style.setProperty("--bg",c[0]);document.documentElement.style.setProperty("--on",c[1]);callNative("setPageColour",c[0],luminance(c[0])>.4);
  pages.forEach((_,k)=>{const t=$("riffleTicks").children?.[k];if(t){t.classList.toggle("on",k===i);t.classList.remove("near")}});
  $("riffle").setAttribute("aria-valuenow",i+1);$("riffle").setAttribute("aria-valuetext",pageTitle(p));syncSave();
  if(moved&&!quiet)callNative("tick",false);
  if(moved&&!turned){turned=true;try{localStorage.setItem(turnedKey,"1")}catch(e){}}
  if(p.type==="look"){place=i;try{localStorage.setItem(placeKey,String(i))}catch(e){}refresh("contents")}
  tilt(p.type==="cover")}
function luminance(hex){const [r,g,b]=[1,3,5].map(k=>parseInt(hex.slice(k,k+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return .2126*r+.7152*g+.0722*b}
function syncSave(){const p=pages[current],b=$("fold");b.hidden=p.type!=="look";$("openSettings").hidden=p.type==="look";if(p.type==="look")b.textContent=isSaved(p.id)?"Saved":"Save";b.setAttribute("aria-pressed",p.type==="look"&&isSaved(p.id));document.querySelectorAll("[data-save]").forEach(e=>e.setAttribute("aria-pressed",isSaved(+e.dataset.save)))}
function goTo(i,smooth){i=Math.max(0,Math.min(pages.length-1,i));if(Math.abs(i-pos)<=1.01&&smooth!==false){settle(i);return}
  cancelAnimationFrame(frame);mount(i);const s=leaf(i)?.querySelector(".sheet");if(s)s.scrollTop=0;arrive(i);show(i)}

/* ---- Turning the page: the sheet swings on its left edge and the free edge stays under the finger ---- */
// pos 4.3 means page 4 is three tenths turned, with page 5 lying underneath.
let turned=false,pos=0,frame=0,drag=null,justDragged=false,seen=[];const DEPTH=1700;
const still=()=>window.matchMedia&&window.matchMedia("(prefers-reduced-motion:reduce)").matches;
function show(p){pos=p;const i=Math.floor(p+1e-4),f=Math.max(0,p-i),w=book.clientWidth,on=f>0?[i,i+1]:[i];on.forEach(mount);
  seen.filter(k=>!on.includes(k)).forEach(k=>leaf(k)?.classList.remove("seen"));seen=on;
  let a=Math.acos(1-f);for(let n=0;n<6;n++)a=Math.acos(Math.max(0,Math.min(1,(1-f)*(1-w*Math.sin(a)/DEPTH))));
  const dress=(k,angle,shade,gleam)=>{const l=leaf(k);if(!l)return;l.classList.add("seen");const [t]=l.children,[g,h]=[...t.children].slice(-2);t.style.transform=angle?"perspective("+DEPTH+"px) rotateY("+-angle+"rad)":"none";g.style.opacity=shade;h.style.opacity=gleam;h.style.transform="translateX("+(50-120*f)+"%)"};
  dress(i,f?a:0,f*.55,f?Math.sin(f*Math.PI)*.8:0);if(f)dress(i+1,0,(1-f)*.7,0);book.classList.toggle("turning",f>0)}
function settle(to){cancelAnimationFrame(frame);const from=pos,ms=still()?0:Math.max(160,Math.min(430,430*Math.sqrt(Math.abs(to-from))));if(to!==current)arrive(to,false,true);
  const t0=performance.now(),step=now=>{const t=ms?Math.min(1,Math.max(0,(now-t0)/ms)):1;show(t<1?from+(to-from)*(1-(1-t)**3):to);if(t<1)frame=requestAnimationFrame(step);else around(to)};step(t0)}
book.addEventListener("pointerdown",e=>{if(!e.isPrimary||e.button>0||e.target.closest(".chips,input,textarea"))return;justDragged=false;drag={id:e.pointerId,x:e.clientX,y:e.clientY,base:null,trail:[]}});
book.addEventListener("pointermove",e=>{if(!drag||e.pointerId!==drag.id)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  if(drag.base===null){if(Math.hypot(dx,dy)<8)return;if(Math.abs(dx)<=Math.abs(dy)){drag=null;return}cancelAnimationFrame(frame);drag.base=pos;drag.x=e.clientX;justDragged=true;try{book.setPointerCapture(e.pointerId)}catch(_){}return}
  const b=drag.base,low=Math.max(0,Math.ceil(b-1)),high=Math.min(pages.length-1,Math.floor(b+1));drag.trail.push([e.timeStamp,e.clientX]);if(drag.trail.length>5)drag.trail.shift();show(Math.max(low,Math.min(high,b-dx/book.clientWidth*1.1)))});
function letGo(e){if(!drag||e.pointerId!==drag.id)return;const d=drag;drag=null;if(d.base===null)return;const a=d.trail[0],z=d.trail.at(-1),v=a&&z[0]>a[0]&&e.timeStamp-z[0]<80?(z[1]-a[1])/(z[0]-a[0]):0,moved=pos-d.base;
  settle(v<-.25?Math.ceil(pos):v>.25?Math.floor(pos):Math.abs(moved)>.3?(moved>0?Math.ceil(pos):Math.floor(pos)):Math.round(pos))}
book.addEventListener("pointerup",letGo);book.addEventListener("pointercancel",letGo);
book.addEventListener("click",e=>{if(justDragged){justDragged=false;e.stopPropagation();e.preventDefault()}},true);
window.addEventListener("resize",()=>{mounted.forEach(i=>fitTitles(leaf(i)));show(Math.round(pos))});

book.addEventListener("click",e=>{const t=e.target.closest("button,[data-go]");if(!t)return;const d=t.dataset;
  if(d.go)goTo(+d.go);else if(d.save)toggleSave(+d.save);else if(d.zoom)openLoupe(+d.zoom,d.variant);
  else if(d.toc)rerender(()=>{tocFilter=d.toc});else if(d.ward)rerender(()=>{wardrobeFilter=d.ward});
  else if(t.id==="exportNotes")exportNotes();else if(t.id==="resetWorkbook")resetCopy(t)});
book.addEventListener("change",e=>{if(e.target.matches("[data-item]"))setOwned(e.target.dataset.item,e.target.checked)});
book.addEventListener("input",e=>{const n=e.target.dataset.note;if(n){state.notes[n]=e.target.value;persist()}else if(e.target.id==="wardrobeSearch"){query=e.target.value;$("wardrobeList").innerHTML=wardrobeList()}});
function rerender(change){const s=leaf(current).querySelector(".sheet"),top=s.scrollTop,x=s.querySelector(".chips").scrollLeft;change();s.innerHTML=pageHTML(current);dress(s);s.scrollTop=top;s.querySelector(".chips").scrollLeft=x}
$("openSettings").onclick=()=>{markReading();$("settings").showModal()};$("closeSettings").onclick=()=>$("settings").close();
$("settings").addEventListener("click",e=>{const d=e.target.dataset;if(e.target===$("settings")){if(e.clientY<$("settings").getBoundingClientRect().top)$("settings").close()}else if(d.size)setReading({size:+d.size});else if(d.paper)setReading({paper:d.paper})});
$("toContents").onclick=()=>goTo(pageNamed("contents"));
$("fold").onclick=()=>{const p=pages[current];if(p.type==="look"){leaf(current).querySelector(".sheet").scrollTo({top:0,behavior:"smooth"});toggleSave(p.id)}};

/* ---- Riffle: run a thumb along the bottom edge to flick through the issue ---- */
const riffle=$("riffle");let riffleAt=null;
function riffleTo(x){const r=riffle.getBoundingClientRect(),i=Math.max(0,Math.min(pages.length-1,Math.round((x-r.left)/r.width*(pages.length-1))));if(i===riffleAt)return;riffleAt=i;callNative("tick",false);
  [...$("riffleTicks").children].forEach((t,k)=>{t.classList.toggle("on",k===i);t.classList.toggle("near",Math.abs(k-i)===1||Math.abs(k-i)===2)});
  const p=pages[i],c=pageColours(p),id=p.type==="look"?p.id:p.type==="season"?seasonArt[p.season][2][2]:p.type==="cover"?cover.id:0,k=$("peek");
  k.style.setProperty("--pbg",c[0]);k.style.setProperty("--pon",c[1]);k.innerHTML=(id?thumb(id).replace("<span","<div").replace("</span>","</div>"):'<div class="plain">'+(i+1)+'</div>')+'<div>'+esc(pageTitle(p))+'</div>';
  k.style.left=Math.max(10,Math.min(window.innerWidth-158,x-74))+"px";k.classList.add("open")}
riffle.addEventListener("pointerdown",e=>{riffle.setPointerCapture(e.pointerId);riffleAt=null;riffleTo(e.clientX)});
riffle.addEventListener("pointermove",e=>{if(riffleAt!==null)riffleTo(e.clientX)});
const endRiffle=ok=>()=>{if(riffleAt===null)return;const i=riffleAt;riffleAt=null;$("peek").classList.remove("open");if(ok&&i!==current)goTo(i,false);else arrive(current,true)};
riffle.addEventListener("pointerup",endRiffle(true));riffle.addEventListener("pointercancel",endRiffle(false));
riffle.addEventListener("keydown",e=>{if(e.key==="ArrowRight")goTo(current+1);else if(e.key==="ArrowLeft")goTo(current-1);else return;e.preventDefault();e.stopPropagation()});
document.addEventListener("keydown",e=>{if($("loupe").open||$("settings").open||e.target.matches?.("input,textarea"))return;if(e.key==="ArrowRight")goTo(current+1);if(e.key==="ArrowLeft")goTo(current-1)});

/* ---- Gloss: light slides across the cover as the phone tilts ---- */
let tilting=false,base=null;
function onTilt(e){if(e.gamma===null||e.beta===null)return;if(!base)base={g:e.gamma,b:e.beta};const clamp=(v,m)=>Math.max(-m,Math.min(m,v)),g=clamp(e.gamma-base.g,28),b=clamp(e.beta-base.b,28),s=$("sheen");if(!s)return;
  if(Math.abs(g)>2)s.classList.add("live");s.style.setProperty("--gx",(g*2.6)+"%");const f=s.parentElement;f.style.setProperty("--tx",(g*-.22)+"px");f.style.setProperty("--ty",(b*-.16)+"px")}
function tilt(on){if(window.matchMedia&&window.matchMedia("(prefers-reduced-motion:reduce)").matches)return;if(on===tilting)return;tilting=on;base=null;if(on)window.addEventListener("deviceorientation",onTilt);else window.removeEventListener("deviceorientation",onTilt)}

/* ---- Loupe: pinch, double tap and drag to inspect the clothes ---- */
let zoomLook=1,zoomVariant="r",zoom=100,pan={x:0,y:0};const fingers=new Map();let pinch=null,lastTap=0,travelled=0;
function openLoupe(id,variant){zoomLook=id;zoomVariant=variant;zoom=100;pan={x:0,y:0};$("loupe").showModal();updateLoupe()}
function updateLoupe(){const l=looks[zoomLook-1],i=$("loupeImg"),src=PHOTOS[zoomVariant][zoomLook-1];if(i.src!==src)i.src=src;i.alt=altFor(l,zoomVariant);$("loupeTitle").textContent=l.name;
  const mx=i.offsetWidth*(zoom/100-1)/2,my=i.offsetHeight*(zoom/100-1)/2;pan.x=Math.max(-mx,Math.min(mx,pan.x));pan.y=Math.max(-my,Math.min(my,pan.y));
  i.style.setProperty("--s",zoom/100);i.style.setProperty("--x",pan.x+"px");i.style.setProperty("--y",pan.y+"px");$("loupe").style.background=zoomVariant==="e"?"#b5a690":art[zoomLook-1][0];$("loupeEditorial").hidden=!shot(zoomLook);$("loupeEditorial").setAttribute("aria-pressed",zoomVariant==="x");
  $("loupeRunway").setAttribute("aria-pressed",zoomVariant==="r");$("loupeEveryday").setAttribute("aria-pressed",zoomVariant==="e");$("loupeValue").textContent=Math.round(zoom)+"%";$("loupeOut").disabled=zoom<=100;$("loupeIn").disabled=zoom>=400}
function setZoom(z,cx=0,cy=0){const next=Math.max(100,Math.min(400,z)),k=next/zoom;pan={x:cx-(cx-pan.x)*k,y:cy-(cy-pan.y)*k};zoom=next;updateLoupe()}
const stage=$("loupeStage"),centre=e=>({x:e.clientX-window.innerWidth/2,y:e.clientY-window.innerHeight/2});
stage.addEventListener("pointerdown",e=>{stage.setPointerCapture(e.pointerId);fingers.set(e.pointerId,centre(e));travelled=0;if(fingers.size===2){const [a,b]=[...fingers.values()];pinch={d:Math.hypot(a.x-b.x,a.y-b.y)||1,z:zoom}}});
stage.addEventListener("pointermove",e=>{const old=fingers.get(e.pointerId);if(!old)return;const now=centre(e);fingers.set(e.pointerId,now);travelled+=Math.hypot(now.x-old.x,now.y-old.y);
  if(fingers.size===2&&pinch){const [a,b]=[...fingers.values()];setZoom(pinch.z*Math.hypot(a.x-b.x,a.y-b.y)/pinch.d,(a.x+b.x)/2,(a.y+b.y)/2)}else if(fingers.size===1){pan.x+=now.x-old.x;pan.y+=now.y-old.y;updateLoupe()}});
const lift=e=>{fingers.delete(e.pointerId);pinch=null;if(e.type==="pointerup"&&travelled<8&&!fingers.size){const t=Date.now();if(t-lastTap<320){const c=centre(e);setZoom(zoom>110?100:240,c.x,c.y);lastTap=0}else lastTap=t}};
stage.addEventListener("pointerup",lift);stage.addEventListener("pointercancel",lift);
stage.addEventListener("wheel",e=>{e.preventDefault();const c=centre(e);setZoom(zoom*(e.deltaY<0?1.12:.89),c.x,c.y)},{passive:false});
$("loupeEditorial").onclick=()=>{zoomVariant="x";updateLoupe()};$("loupeRunway").onclick=()=>{zoomVariant="r";updateLoupe()};$("loupeEveryday").onclick=()=>{zoomVariant="e";updateLoupe()};
$("loupeIn").onclick=()=>setZoom(zoom*1.4);$("loupeOut").onclick=()=>setZoom(zoom/1.4);$("loupeClose").onclick=()=>$("loupe").close();

/* ---- Your copy ---- */
function exportNotes(){const content=["OLLIE — MY 2027 STYLE WORKBOOK","Exported "+new Date().toLocaleDateString("en-GB"),"","SAVED LOOKS",...looks.filter(l=>isSaved(l.id)).map(l=>l.name+" — "+seasons[l.season].short),"","PIECES",...wardrobeIDs().map(k=>(state.owned.includes(k)?"[x] ":"[ ] ")+itemInfo[k][0]),"","NOTES",...looks.filter(l=>state.notes[l.id]?.trim()).map(l=>l.name+"\n"+state.notes[l.id])].join("\n");
  if(native&&typeof native.saveNotes==="function"){native.saveNotes(content);return}
  const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([content],{type:"text/plain;charset=utf-8"}));a.download="Ollie-2027-Style-Workbook-notes.txt";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);toast("Notes exported")}
let armed=0;
function resetCopy(b){if(Date.now()-armed>4000){armed=Date.now();b.textContent="Tap again to clear saves, pieces and notes";b.classList.add("hot");setTimeout(()=>{b.textContent="Reset my copy";b.classList.remove("hot")},4000);return}
  armed=0;state={saved:[],owned:[...ownedInitial],notes:{}};persist();syncSave();[...mounted].forEach(i=>{if(i!==current){unmount(i);mount(i)}});b.textContent="Reset my copy";b.classList.remove("hot");toast("Your copy is reset")}
// Android's back button: close the loupe, then go to the contents, then the cover, then leave.
window.magazineBack=()=>{for(const d of ["loupe","settings"])if($(d).open){$(d).close();return true}if(current>1){goTo(1,false);return true}if(current===1){goTo(0);return true}return false};

try{const p=Number(localStorage.getItem(placeKey));if(Number.isInteger(p)&&pages[p])place=p}catch(e){}
dressLeaves();arrive(0,true);show(0);
// Until the first page has been turned, the cover lifts a little to show that it can.
try{turned=!!localStorage.getItem(turnedKey)}catch(e){}
if(!turned&&!still())setTimeout(function lift(){if(turned||pos!==0||drag||current||$("settings").open)return;const t0=performance.now(),step=now=>{if(drag||current)return;const t=Math.min(1,Math.max(0,(now-t0)/1300));show(.13*Math.sin(Math.PI*t)**2);if(t<1)frame=requestAnimationFrame(step);else{show(0);setTimeout(lift,5000)}};frame=requestAnimationFrame(step)},2600);
if(document.fonts&&document.fonts.ready){const refit=()=>mounted.forEach(i=>fitTitles(leaf(i)));document.fonts.ready.then(refit);document.fonts.addEventListener?.("loadingdone",refit)}
// The native app waits for this handshake before hiding its startup screen.
if(nativeState||browserState)persist();
callNative("ready");
