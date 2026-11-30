const members=['Martin','Jan','Jakub'];
const groupApi='https://mealprep-tri-profily.rajni12942967.chatgpt.site/profiles';
let groupKey=new URLSearchParams(location.hash.slice(1)).get('skupina')||localStorage.getItem('mealprep-group');
if(groupKey)localStorage.setItem('mealprep-group',groupKey);
let groupRows={},profileName=null,pendingSave=Promise.resolve(),groupMessage='',loaded=false;
const headers=()=>({Authorization:'Bearer '+groupKey});
async function fetchGroup(){
  const response=await fetch(groupApi,{headers:headers(),cache:'no-store'});
  if(!response.ok)throw Error('Skupinu se nepodařilo načíst.');
  return await response.json();
}
function home(){
  profileName=null;
  document.getElementById('nav').innerHTML='';
  const cards=members.map(name=>{
    const data=groupRows[name]?.state;
    const history=[...(data?.weights||[])].sort((a,b)=>a.date.localeCompare(b.date));
    const last=history.at(-1)?.kg||data?.profile?.weight;
    const cycles=data?.cycles||[];
    const active=cycles.find(c=>c.id===data?.current&&!c.completedAt)||cycles.find(c=>!c.completedAt);
    const recipes=[...RECIPES,...(data?.custom||[])];
    const label=id=>esc(data?.overrides?.[id]?.name||recipes.find(r=>r.id===id)?.name||'');
    const meals=[];
    if(active){
      const c=active;
      meals.push(`<div class="group-period"><strong>Aktuální cyklus ${cycles.indexOf(c)+1} · ${c.days||3} ${dayWord(c.days||3)}</strong><dl class="week-meals">${[['Snídaně',c.breakfast],['Oběd',c.l],['Svačiny',c.snacks],['Večeře',c.d]].filter(([,v])=>v&&(!Array.isArray(v)||v.length)).map(([k,v])=>'<dt>'+k+'</dt><dd>'+[].concat(v).map(label).join(', ')+'</dd>').join('')}</dl></div>`);
    }
    const graph=history.length?chart(history,[],data.target.goal):'<p class="muted">Graf se zobrazí po prvním měření.</p>';
    return `<article class="card"><div class="row spread"><h2>${name}</h2><button ${!loaded?'disabled':''} onclick="enterMember('${name}')">Otevřít profil</button></div><h3>${last?esc(last)+' kg':'Váha zatím nezadaná'}</h3>${graph}${meals.join('')||'<p class="muted">Žádný aktivní cyklus.</p>'}</article>`;
  }).join('');
  document.getElementById('main').innerHTML=`<h1>Společný přehled</h1><p class="muted">Aktuální cyklus a vývoj váhy každého z vás.</p><p role="status">${esc(groupMessage)}</p><section class="group-grid">${cards}</section>`;
}
async function refreshGroup(){
  if(profileName)return;
  if(!groupKey){groupMessage='Pro přístup otevři společný odkaz s klíčem skupiny.';home();return}
  try{const rows=await fetchGroup();if(profileName)return;groupRows=rows;loaded=true;groupMessage=''}catch{if(profileName)return;loaded=false;groupMessage='Připojení ke skupině se nezdařilo. Zkouším to znovu.'}
  home();
}
async function enterMember(name){
  if(!loaded||!members.includes(name))return;
  profileName=name;
  let record=groupRows[name]?.state;
  if(!record&&name==='Martin'&&localStorage.getItem(KEY)&&confirm('Přenést původní jídelníček a váhu z tohoto telefonu do sdíleného profilu Martin?'))record=JSON.parse(localStorage.getItem(KEY));
  S=structuredClone(record||defaults);
  if(!record&&name!=='Martin'){
    S.cycles=[];
    S.current=null;
    S.week=Array(7).fill('out');
  }
  normalize();
  if(!record)for(const c of S.cycles)planCycle(c);
  S.page='cycle';render();
  if(!groupRows[name])save();
}
function syncMember(){
  const name=profileName,body=JSON.stringify(S);
  if(!name)return;
  const draftKey='mealprep-draft-'+name;
  localStorage.setItem(draftKey,body);
  pendingSave=pendingSave.then(async()=>{
    if(!profileName||profileName!==name)return;
    const response=await fetch(groupApi+'/'+name,{method:'PUT',headers:{...headers(),'Content-Type':'application/json','If-Match':groupRows[name]?.version||'new'},body});
    if(!response.ok)throw Error(response.status===409?'Profil se změnil na jiném telefonu. Otevři ho z přehledu znovu.':'Uložení se nezdařilo. Změny máš v tomto telefonu.');
    groupRows[name]={state:JSON.parse(body),version:(await response.json()).version};
    if(localStorage.getItem(draftKey)===body)localStorage.removeItem(draftKey);
    groupMessage='';
  }).catch(e=>{groupMessage=e.message;document.getElementById('group-status').textContent=groupMessage});
}
async function groupHome(){await pendingSave;profileName=null;home();await refreshGroup()}
