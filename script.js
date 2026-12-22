const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const secs=$$('.sec'), units=secs.map(s=>[...s.querySelectorAll('.n')]), total=units.flat().length;
const synth=window.speechSynthesis;
const store={get(){try{return JSON.parse(localStorage.getItem('setuVB'))||{}}catch{return{}}},set(o){try{localStorage.setItem('setuVB',JSON.stringify({...this.get(),...o}))}catch{}}};
let s=0,u=0,part=0,state='stop',token=0,voices=[],current;

function view(id){
  $$('.view').forEach(v=>v.hidden=v.id!==id);
  $('#player').hidden=id!=='reader';
  if(id!=='reader'){stop(false);$('#resume').hidden=!store.get().pos}
  $('#results').hidden=true; scrollTo(0,0);
}
function open(i,j=0,scroll=false){
  view('reader'); s=i;u=j;part=0;
  secs.forEach((x,k)=>x.hidden=k!==i);
  $('#crumb').textContent=secs[i].dataset.ch;
  $('#pageNo').textContent=`${i+1} / ${secs.length}`;
  $('#prevPage').disabled=!i; $('#nextPage').disabled=i===secs.length-1;
  $$('#side button').forEach(b=>b.classList.toggle('on',+b.dataset.i===i));
  update();
  if(scroll&&j)units[i][j].scrollIntoView({block:'center'});
}
function update(){
  const done=units.slice(0,s).flat().length+u+1, pct=Math.round(done/total*100);
  $('#bar i').style.width=pct+'%';
  $('#nowTitle').textContent=secs[s].dataset.title;
  $('#nowPos').textContent=`Bagian ${u+1} dari ${units[s].length}. Progres buku ${pct}%`;
  $('#seek').max=units[s].length-1; $('#seek').value=u;
  $('#play').textContent=state==='play'?'❚❚ Jeda':state==='pause'?'▶ Lanjutkan':'▶ Putar';
  store.set({pos:[s,u]});
}
function mark(){
  $$('.speaking').forEach(e=>e.classList.remove('speaking'));
  if(state!=='stop'){const e=units[s][u];e.classList.add('speaking');e.scrollIntoView({block:'center',behavior:'smooth'})}
}
function speechText(e){
  let t=e.textContent;
  if(e.tagName==='TR'){
    const heads=[...e.closest('table').querySelectorAll('th')];
    t=[...e.cells].map((c,i)=>c.textContent&&heads[i].textContent!=='No.'?`${heads[i].textContent}: ${c.textContent}`:'').filter(Boolean).join('; ')+'.';
  }
  return t.replace(/km²/g,'square kilometres').replace(/(\d)–(\d)/g,'$1 to $2').replace(/https?:\/\/\S+/g,'web link');
}
// Kalimat pendek mencegah Chrome memutus suara di tengah paragraf panjang
function chunks(t){
  return t.split(/(?<!\b(?:Mr|Drs|Jl|No))(?<=[.!?]”?)\s+/).flatMap(x=>x.length>220?x.match(/.{1,200}(?:\s|$)|\S+/g):[x]);
}
function speak(){
  const t=++token, list=chunks(speechText(units[s][u]));
  const busy=synth.speaking||synth.pending; synth.cancel();
  const go=()=>{
    if(t!==token)return;
    current=new SpeechSynthesisUtterance(list[part]||list[0]);
    const v=voices.find(v=>v.name===$('#voice').value);
    if(v)current.voice=v;
    current.lang=v?v.lang:'en-US'; current.rate=+$('#rate').value;
    current.onend=()=>{if(t===token)next(list.length)};
    current.onerror=e=>{if(t!==token||['interrupted','canceled'].includes(e.error))return;state='pause';update();$('#msg').textContent='Suara gagal diputar ('+e.error+'). Pilih suara lain atau coba di Chrome/Edge.'};
    synth.speak(current);
  };
  busy?setTimeout(go,80):go(); // tanpa jeda pada klik pertama (penting untuk iOS)
}
function next(n){
  if(++part<n)return speak();
  part=0;
  if(u<units[s].length-1)u++;
  else if(s<secs.length-1)open(s+1);
  else return stop();
  update();mark();speak();
}
function play(){
  if(!synth){$('#msg').textContent='Browser ini belum mendukung Text-to-Speech. Gunakan Chrome, Edge, atau Safari.';return}
  $('#msg').textContent='';
  // Jeda = batalkan lalu ulangi dari kalimat yang sama (pause() bawaan tidak andal di semua browser)
  if(state==='play'){state='pause';token++;synth.cancel();update();return}
  state='play';update();mark();speak();
}
function stop(reset=true){
  token++;synth?.cancel();state='stop';part=0;
  if(reset){u=0;update()}
  mark();
}
function jump(j){
  u=Math.max(0,Math.min(j,units[s].length-1));part=0;
  if(state==='stop')state='pause';
  update();mark();
  if(state==='play')speak();
}
function go(i,j=0){stop(false);open(i,j,true)}

// Daftar isi
let group,n=0;
secs.forEach((x,i)=>{
  if(x.dataset.ch!==group){group=x.dataset.ch;$('#toc').insertAdjacentHTML('beforeend',`<h3>${group}</h3>`);$('#side').insertAdjacentHTML('beforeend',`<h4>${group}</h4>`)}
  for(const box of ['#toc','#side']){const b=document.createElement('button');b.textContent=x.dataset.title;b.dataset.i=i;b.onclick=()=>go(i);$(box).append(b)}
});
const words=units.flat().reduce((a,e)=>a+e.textContent.split(/\s+/).length,0);
$('#stats').textContent=`3 bab, ${secs.length} bagian, sekitar ${Math.ceil(words/150)} menit narasi pada kecepatan 1x.`;

// Pencarian
$('#q').oninput=()=>{
  const q=$('#q').value.trim().toLowerCase(), box=$('#results');
  box.innerHTML='';box.hidden=q.length<2;
  if(box.hidden)return;
  units.forEach((list,i)=>list.forEach((e,j)=>{
    const t=e.tagName==='TR'?[...e.cells].map(c=>c.textContent).join(' | '):e.textContent, k=t.toLowerCase().indexOf(q);
    if(k<0)return;
    const b=document.createElement('button'),h=document.createElement('b'),m=document.createElement('mark');
    h.textContent=secs[i].dataset.title;m.textContent=t.slice(k,k+q.length);
    b.append(h,document.createElement('br'),'…'+t.slice(Math.max(0,k-40),k),m,t.slice(k+q.length,k+q.length+60)+'…');
    b.onclick=()=>{go(i,j);e.scrollIntoView({block:'center'});e.classList.add('found');setTimeout(()=>e.classList.remove('found'),3000)};
    box.append(b);
  }));
  if(!box.children.length)box.textContent='Tidak ditemukan. Teks buku berbahasa Inggris.';
};

// Suara. Browser tidak memberi data gender, jadi ditebak dari nama suara
const F=/female|zira|jenny|aria|samantha|karen|moira|tessa|victoria|susan|hazel|sonia|libby|natasha|michelle|ana\b|emma|ava/i;
const M=/\bmale|david|mark\b|guy|daniel|alex\b|fred|george|ryan|thomas|william|christopher|eric|brian|andrew|rishi/i;
const gender=v=>F.test(v.name)?'f':M.test(v.name)?'m':'';
function loadVoices(){
  if(!synth)return;
  const all=synth.getVoices(), en=all.filter(v=>v.lang.startsWith('en'));
  voices=en.length?en:all;
  for(const o of $('#gender').options)o.disabled=!!o.value&&!voices.some(v=>gender(v)===o.value);
  const g=$('#gender').value, list=voices.filter(v=>!g||gender(v)===g);
  $('#voice').replaceChildren(...list.map(v=>new Option(v.name,v.name)));
  const saved=store.get().voice;if(list.some(v=>v.name===saved))$('#voice').value=saved;
}
const restart=()=>{store.set({rate:$('#rate').value,gender:$('#gender').value,voice:$('#voice').value});if(state==='play')speak()};
$('#rate').onchange=$('#voice').onchange=restart;
$('#gender').onchange=()=>{store.set({gender:$('#gender').value,voice:''});loadVoices();restart()};

$('#play').onclick=play;$('#stop').onclick=()=>stop();
$('#prevP').onclick=()=>jump(u-1);$('#nextP').onclick=()=>jump(u+1);
$('#seek').oninput=e=>jump(+e.target.value);
$('#prevPage').onclick=()=>go(s-1);$('#nextPage').onclick=()=>go(s+1);
$$('[data-go]').forEach(b=>b.onclick=e=>{e.preventDefault();view(b.dataset.go)});
$('#start').onclick=()=>go(0);
$('#resume').onclick=()=>{const[i,j]=store.get().pos;go(i,j)};
$('#theme').onclick=()=>store.set({dark:document.documentElement.classList.toggle('dark')});
// Klik paragraf untuk memulai narasi dari sana
$('#book').onclick=e=>{const el=e.target.closest('.n'),j=units[s].indexOf(el);if(j>=0&&!getSelection().toString())jump(j)};
// Simpan posisi baca saat menggulir
addEventListener('scroll',()=>{
  if($('#reader').hidden||state!=='stop')return;
  const j=units[s].findIndex(e=>e.getBoundingClientRect().bottom>150);
  if(j>=0&&j!==u){u=j;update()}
},{passive:true});
addEventListener('beforeunload',()=>synth?.cancel());

const p=store.get();
document.documentElement.classList.toggle('dark',p.dark??matchMedia('(prefers-color-scheme:dark)').matches);
if(p.rate)$('#rate').value=p.rate;
if(p.gender)$('#gender').value=p.gender;
$('#resume').hidden=!p.pos;
loadVoices();if(synth)synth.onvoiceschanged=loadVoices;
