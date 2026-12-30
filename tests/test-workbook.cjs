// Content, saved-state and page rendering checks. Runs in plain Node, no browser needed.
require('node:child_process').execFileSync(process.execPath, ['scripts/assemble-workbook.cjs'], {stdio:'inherit'});
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const makeEl=(id='')=>({id,innerHTML:'',textContent:'',value:'',hidden:false,open:false,dataset:{},clientWidth:360,clientHeight:640,offsetWidth:360,offsetHeight:540,scrollTop:0,scrollLeft:0,children:[],style:{setProperty(){}},classList:{add(){},remove(){},toggle(){}},setAttribute(k,v){this[k]=String(v)},addEventListener(){},querySelector(){return null},querySelectorAll(){return []},scrollTo(){},showModal(){this.open=true},close(){this.open=false},getBoundingClientRect(){return{left:0,width:360}}});
const html=fs.readFileSync('src/main/assets/index.html','utf8');
const js=html.split('<script>')[1].split('</script>')[0];
function open(storage,bridge){const els=new Map();const document={addEventListener(){},documentElement:makeEl(),getElementById(id){if(!els.has(id))els.set(id,makeEl(id));return els.get(id)},querySelectorAll(){return []},createElement(){return makeEl()}};
  const ctx=vm.createContext({console,window:{addEventListener(){},AndroidWorkbook:bridge,innerWidth:360,innerHeight:700},document,localStorage:storage,setTimeout:()=>1,clearTimeout(){},requestAnimationFrame(){},cancelAnimationFrame(){},performance:{now:()=>0},URL,Blob,Date});
  vm.runInContext(js,ctx);return {run:s=>vm.runInContext(s,ctx),el:id=>document.getElementById(id)}}
let exported=null,nativeSaved=null,ready=0;const store={},colours=[];
const bridge={saveNotes(t){exported=t},getState(){return nativeSaved},saveState(j){nativeSaved=j;return true},ready(){ready++},tick(){},setPageColour(hex,light){colours.push([hex,light])}};
const app=open({getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=v}},bridge),{run,el}=app;
assert.equal(ready,1);assert.equal(colours.length,1);
assert(!/__[A-Z]+__/.test(html),'unreplaced marker');assert(!/https?:[^"]*\.(woff2|webp|css|js)/.test(html),'external asset');

// Content is complete and the art direction matches it.
assert.equal(run('looks.length'),24);assert.equal(run('art.length'),24);
assert.equal(run('months.every(m=>looks.filter(l=>l.when===m).length===2)'),true);
assert.equal(run('looks.every(l=>l.items.every(k=>itemInfo[k])&&l.sources.every(k=>sources[k]))'),true);
assert.equal(run('new Set([...PHOTOS.r,...PHOTOS.e]).size'),48);
for(let i=0;i<24;i++)assert(run(`(looks[${i}].editor+looks[${i}].translation+looks[${i}].fit).toLowerCase().includes(art[${i}][3].toLowerCase().replace(/\\.$/,""))`),'pull quote is not from story '+(i+1));
assert.equal(run('art.concat(seasonArt).every(a=>{const [x,y]=[luminance(a[0]),luminance(a[1])].sort((p,q)=>q-p);return (x+.05)/(y+.05)>=3})'),true);

assert.equal(run('Object.values(PHOTOS.x).length'),6);for(const i of [4,13,15,19,24])assert(run(`lookPage(${i})`).includes('data-photo="x'+(i-1)+'"'),'editorial photo missing in story '+i);assert(run('coverPage()').includes('data-photo="x0"'));

// Running order and pages.
assert.equal(run('pages.length'),33);
for(let i=1;i<=24;i++){const page=run(`lookPage(${i})`);for(const part of ['name','editor','translation','fit','trend'])assert(page.includes(run(`esc(looks[${i-1}].${part})`)),part+' missing in story '+i);assert(page.includes('data-note="'+i+'"'));assert.equal((page.match(/data-item="/g)||[]).length,run(`looks[${i-1}].items.length`))}
for(let i=0;i<33;i++)assert(run(`pageHTML(${i})`).length>200);
assert.equal(run('coverLook(new Date(2026,11,29)).name'),'The Milanese');
for(let m=0;m<12;m++)assert.equal(run(`coverLook(new Date(2027,${m},10)).when`),run(`months[${m}]`));

// Saving, wardrobe, notes, export, loupe.
run('toggleSave(1);setOwned("espressoPolo",true);state.notes[1]="Try this";persist()');
assert.equal(run('isSaved(1)'),true);assert.equal(JSON.parse(nativeSaved).notes[1],'Try this');assert.equal(JSON.parse(store['ollie-style-workbook-2027-v1']).notes[1],'Try this');
run('tocFilter="Saved"');assert.equal(run('visibleLooks().length'),1);run('tocFilter="Sport"');assert.equal(run('visibleLooks().every(l=>l.family==="Sport")'),true);
run('wardrobeFilter="saved"');assert.equal(run('wardrobeItems().length'),4);run('wardrobeFilter="core"');assert.equal(run('wardrobeItems().length'),10);
run('wardrobeFilter="owned"');assert.equal(run('wardrobeItems().length'),5);run('wardrobeFilter="all";query="velvet"');assert.equal(run('wardrobeItems().length'),1);
{const before=run('JSON.stringify(state.owned)');run('state.owned=[]');assert.equal(run('ownsLine(looks[0])'),'You own 0 of 4');
run('state.owned=looks[10].items.slice(1)');assert.equal(run('closest()[0].id'),11);assert.equal(run('bestBuys()[0].k'),run('looks[10].items[0]'));assert(run('outfits()').includes('Completes The Open Collar'));
run('state.owned=[...looks[10].items]');assert(run('outfits()').includes('Ready to wear')&&run('ownsLine(looks[10])').startsWith('You own every piece'));
run('state.owned=wardrobeIDs()');assert.equal(run('bestBuys().length'),0);assert(run('outfits()').includes('Ready to wear'));run('state.owned='+before)}
run('exportNotes()');assert(exported.includes('Try this')&&exported.includes('The Milanese')&&exported.includes('[x] Espresso merino'));
run('openLoupe(3,"e");setZoom(200)');assert.equal(el('loupe').open,true);assert.equal(el('loupeValue').textContent,'200%');run('setZoom(9000)');assert.equal(el('loupeValue').textContent,'400%');
assert.equal(run('window.magazineBack()'),true);assert.equal(el('loupe').open,false);assert.equal(run('window.magazineBack()'),false);

// State from version 1 carries over; bad or missing storage is survivable.
let migrated=null;const old=JSON.stringify({saved:[5,5,999],owned:['indigoJeans','invalid'],notes:{5:'Old note',25:'invalid'}});
open({getItem:k=>k==='ollie-style-workbook-2027-v1'?old:null,setItem(){}},{getState:()=>null,saveState:s=>{migrated=JSON.parse(s);return true},ready(){}});
assert.deepStrictEqual(migrated,{saved:[5],owned:['indigoJeans'],notes:{5:'Old note'}});
const boom=()=>{throw Error('localStorage unavailable')};const kept=nativeSaved;
const fallback=open({getItem:boom,setItem:boom},{getState:()=>kept,saveState:s=>{nativeSaved=s;return true},ready(){}});
assert.equal(fallback.run('state.notes[1]'),'Try this');fallback.run('state.notes[1]="Fallback save";persist()');assert.equal(JSON.parse(nativeSaved).notes[1],'Fallback save');
assert.equal(open({getItem:()=>'{bad json',setItem(){}},{getState:()=>'{bad json',ready(){}}).run('state.saved.length'),0);
console.log('PASS content, quotes, contrast, 33 pages, monthly cover, saving, wardrobe, export, loupe, version 1 state and storage fallbacks.');
