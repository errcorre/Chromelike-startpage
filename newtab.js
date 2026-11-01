const $ = s => document.querySelector(s);
const DEF = {bgColor:'#3a3b3a',bgUrl:'',blur:0,dim:0,cols:10,size:46,cell:112,rowgap:30,lab:13,showLabels:true,hasFile:false};
const DEFSITES = [
  {name:'youtube',url:'https://www.youtube.com'},
  {name:'soundcloud',url:'https://soundcloud.com'},
  {name:'osu',url:'https://osu.ppy.sh'}
];
let cfg = Object.assign({}, DEF, JSON.parse(localStorage.getItem('cfg')||'{}'));
let sites = JSON.parse(localStorage.getItem('sites')||'null') || DEFSITES;
let editing = false, editIdx = -1, dragIdx = -1, bgObjUrl = null;

const saveCfg = () => localStorage.setItem('cfg', JSON.stringify(cfg));
const saveSites = () => localStorage.setItem('sites', JSON.stringify(sites));

const db = () => new Promise((res,rej)=>{const r=indexedDB.open('startpage',1);r.onupgradeneeded=()=>r.result.createObjectStore('f');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)});
async function idbPut(k,v){const d=await db();return new Promise(r=>{const t=d.transaction('f','readwrite');t.objectStore('f').put(v,k);t.oncomplete=r})}
async function idbGet(k){const d=await db();return new Promise(r=>{const q=d.transaction('f').objectStore('f').get(k);q.onsuccess=()=>r(q.result)})}
async function idbDel(k){const d=await db();return new Promise(r=>{const t=d.transaction('f','readwrite');t.objectStore('f').delete(k);t.oncomplete=r})}

async function applyBg(){
  const bg=$('#bg'), vid=$('#bgVideo');
  if(bgObjUrl){URL.revokeObjectURL(bgObjUrl);bgObjUrl=null}
  document.body.style.background=cfg.bgColor;
  bg.style.backgroundImage='none'; vid.style.display='none'; vid.removeAttribute('src');
  let blob = cfg.hasFile ? await idbGet('bg') : null;
  if(blob){
    bgObjUrl = URL.createObjectURL(blob);
    if(blob.type.startsWith('video')){vid.src=bgObjUrl;vid.style.display='block';vid.play().catch(()=>{})}
    else bg.style.backgroundImage=`url("${bgObjUrl}")`;
  } else if(cfg.bgUrl){
    bg.style.backgroundImage=`url("${cfg.bgUrl}")`;
  }
  bg.style.filter=`blur(${cfg.blur}px)`;
  $('#dim').style.opacity=cfg.dim/100;
}
function applyLayout(){
  const r=document.documentElement.style;
  r.setProperty('--cols',cfg.cols);r.setProperty('--size',cfg.size+'px');
  r.setProperty('--cell',cfg.cell+'px');r.setProperty('--rowgap',cfg.rowgap+'px');r.setProperty('--lab',cfg.lab+'px');
  document.body.classList.toggle('nolabels',!cfg.showLabels);
}

const norm = u => /^[a-z][a-z0-9+.-]*:/i.test(u) ? u : 'https://'+u;
const favicon = u => chrome.runtime.getURL('/_favicon/')+'?pageUrl='+encodeURIComponent(u)+'&size=64';

function tile(s,i){
  const a=document.createElement('a');
  a.className='tile'; a.href=s.url; a.draggable=editing;
  const ico=document.createElement('div'); ico.className='ico';
  const img=document.createElement('img'); img.src=s.icon||favicon(s.url); img.draggable=false;
  img.onerror=()=>{ico.innerHTML='';const l=document.createElement('span');l.textContent=(s.name||'?')[0].toUpperCase();ico.appendChild(l)};
  ico.appendChild(img);
  const lab=document.createElement('span'); lab.className='lab'; lab.textContent=s.name;
  a.append(ico,lab);
  a.addEventListener('click',e=>{if(editing){e.preventDefault();openDlg(i)}});
  a.addEventListener('dragstart',e=>{dragIdx=i;e.dataTransfer.effectAllowed='move'});
  a.addEventListener('dragover',e=>{if(editing&&dragIdx>=0){e.preventDefault();a.classList.add('over')}});
  a.addEventListener('dragleave',()=>a.classList.remove('over'));
  a.addEventListener('drop',e=>{e.preventDefault();if(dragIdx<0||dragIdx===i)return;const [m]=sites.splice(dragIdx,1);sites.splice(i,0,m);dragIdx=-1;saveSites();render()});
  a.addEventListener('dragend',()=>{dragIdx=-1;render()});
  return a;
}
function render(){
  const g=$('#grid'); g.innerHTML='';
  sites.forEach((s,i)=>g.appendChild(tile(s,i)));
  if(editing){
    const a=document.createElement('div');a.className='tile add';
    a.innerHTML='<div class="ico">+</div><span class="lab">добавить</span>';
    a.onclick=()=>openDlg(-1);
    g.appendChild(a);
  }
}

function openDlg(i){
  editIdx=i; const s=i>=0?sites[i]:{name:'',url:'',icon:''};
  $('#dlgTitle').textContent=i>=0?'Изменить сайт':'Новый сайт';
  $('#sName').value=s.name;$('#sUrl').value=s.url;$('#sIcon').value=s.icon||'';
  $('#sDel').style.display=i>=0?'':'none';
  $('#dlg').showModal();
}
$('#siteForm').addEventListener('submit',()=>{
  const url=$('#sUrl').value.trim(); if(!url)return;
  const nu=norm(url);
  const o={name:$('#sName').value.trim()||new URL(nu).hostname.replace(/^www\./,''),url:nu,icon:$('#sIcon').value.trim()};
  if(editIdx>=0)sites[editIdx]=o;else sites.push(o);
  saveSites();render();
});
$('#sCancel').onclick=()=>$('#dlg').close();
$('#sDel').onclick=()=>{sites.splice(editIdx,1);saveSites();render();$('#dlg').close()};

function setEditing(v){editing=v;document.body.classList.toggle('editing',v);$('#panel').classList.toggle('hidden',!v);render()}
$('#gear').onclick=()=>setEditing(!editing);
$('#closePanel').onclick=()=>setEditing(false);

const sliders=[['blur','blur'],['dimR','dim'],['cols','cols'],['size','size'],['cell','cell'],['rowgap','rowgap'],['lab','lab']];
const vlabel={blur:'blurV',dim:'dimV',cols:'colsV',size:'sizeV',cell:'cellV',rowgap:'rowgapV',lab:'labV'};
sliders.forEach(([id,key])=>{
  const el=$('#'+id); el.value=cfg[key]; $('#'+vlabel[key]).textContent=cfg[key];
  el.oninput=()=>{cfg[key]=+el.value;$('#'+vlabel[key]).textContent=el.value;saveCfg();applyLayout();applyBgLight()};
});
function applyBgLight(){$('#bg').style.filter=`blur(${cfg.blur}px)`;$('#dim').style.opacity=cfg.dim/100}
$('#bgColor').value=cfg.bgColor;
$('#bgColor').oninput=e=>{cfg.bgColor=e.target.value;saveCfg();document.body.style.background=cfg.bgColor};
$('#showLabels').checked=cfg.showLabels;
$('#showLabels').onchange=e=>{cfg.showLabels=e.target.checked;saveCfg();applyLayout()};
$('#bgUrl').value=cfg.bgUrl;
$('#bgUrl').onchange=async e=>{cfg.bgUrl=e.target.value.trim();cfg.hasFile=false;await idbDel('bg');saveCfg();applyBg()};
$('#pickFile').onclick=()=>$('#file').click();
$('#file').onchange=async e=>{
  const f=e.target.files[0]; if(!f)return;
  await idbPut('bg',f); cfg.hasFile=true; cfg.bgUrl=''; $('#bgUrl').value=''; saveCfg(); applyBg();
};
$('#removeBg').onclick=async()=>{await idbDel('bg');cfg.hasFile=false;cfg.bgUrl='';$('#bgUrl').value='';saveCfg();applyBg()};

$('#exportBtn').onclick=()=>{
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([JSON.stringify({cfg:{...cfg,hasFile:false},sites},null,2)],{type:'application/json'}));
  a.download='startpage-backup.json';a.click();
};
$('#importBtn').onclick=()=>$('#importFile').click();
$('#importFile').onchange=async e=>{
  const f=e.target.files[0]; if(!f)return;
  try{const d=JSON.parse(await f.text());
    if(d.sites)sites=d.sites; if(d.cfg)cfg=Object.assign({},DEF,d.cfg,{hasFile:cfg.hasFile});
    saveCfg();saveSites();location.reload();}catch{alert('Битый файл')}
};

applyLayout(); applyBg(); render();
