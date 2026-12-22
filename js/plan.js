// Trainingslogik aus dem ersten Dashboard: Wochenziele, Wochenplan und Begründungen. Reine Funktionen.
export const DAY=864e5,WD=['So','Mo','Di','Mi','Do','Fr','Sa'],WL=['Sonntag','Montag','Dienstag','Mittwoch','Donnerstag','Freitag','Samstag'];
export const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
export const dt=s=>{const[a,b,c]=s.split('-').map(Number);return new Date(a,b-1,c,12)};
export const add=(s,n)=>{const d=dt(s);d.setDate(d.getDate()+n);return iso(d)};
export const diff=(a,b)=>Math.round((dt(b)-dt(a))/DAY),wd=s=>dt(s).getDay(),mon=s=>add(s,-((wd(s)+6)%7));
export const fmt=s=>dt(s).toLocaleDateString('de-DE',{day:'numeric',month:'long'});
export const DEF={start:'2026-12-21',fb:'2027-01-25',sp:'2027-02-15',days:[2,4],match:0,hf:195,t:[{k:4,z:80,i:1},{k:3,z:60,i:0},{k:3,z:40,i:0}],off:{},feel:null,sleep:480,steps:10000,client:''};
export const N={k:'Kraft',z:'Zone 2',i:'Intervalle',f:'Fußballtraining',s:'Spiel'},MIN={k:70,z:40,i:40,f:90,s:90};
export const phase=(d,S)=>d<S.fb?0:d<S.sp?1:2;
export const fixed=(d,S)=>{const p=phase(d,S);return p===2&&wd(d)===S.match?'s':p>0&&S.days.includes(wd(d))?'f':null};
export function target(m,S){const p=phase(add(m,3),S),t={...S.t[p],p};if(p===0)t.z=Math.min(t.z+10*Math.max(0,Math.round(diff(mon(S.start),m)/7)),Math.max(t.z,120));
  t.f=[0,1,2,3,4,5,6].filter(n=>fixed(add(m,n),S)).length;t.zn=Math.max(1,Math.round(t.z/45));t.zl=Math.max(20,Math.ceil(t.z/t.zn/5)*5);return t}
export function plan(today,S,log,feel){
  const m=mon(today),t=target(m,S),W=[0,1,2,3,4,5,6].map(n=>add(m,n)),ds=W.filter(d=>d>=today),drop={k:0,z:0,i:0};
  const by=d=>log.filter(x=>x.d===d),P={};
  for(const d of W){P[d]=[];const f=fixed(d,S);if(f&&d>=today&&!by(d).some(x=>x.t==='f'||x.t==='s'))P[d].push({t:f,min:90})}
  const wk=log.filter(x=>x.d>=m&&x.d<=add(m,6)),c={k:wk.filter(x=>x.t==='k').length,i:wk.filter(x=>x.t==='i').length,z:wk.filter(x=>x.t==='z').reduce((a,x)=>a+x.min,0),f:wk.filter(x=>x.t==='f'||x.t==='s').length};
  const has=(d,ty,foc)=>[...by(d),...(P[d]||[])].some(x=>x.t===ty&&(!foc||x.foc===foc)),leg=d=>has(d,'k','Unterkörper')||has(d,'k','Ganzkörper');
  const match=d=>has(d,'s')||fixed(d,S)==='s',any=d=>by(d).length+(P[d]||[]).length>0,free=()=>W.filter(d=>!any(d)&&d>=today).length;
  const put=(ty,cost,mk)=>{let best=null,bc=8;ds.forEach((d,n)=>{let x=cost(d,n)+n*.1;if((P[d]||[]).length+by(d).length>=2)x+=50;if(d===today&&by(d).some(y=>ty!=='z'||y.t!=='k'))x+=4;if(x<bc){bc=x;best=d}});if(best)P[best].push(mk(best));return best};
  const fr=d=>any(d)?0:free()<=1?4:1.2;
  for(let n=c.k;n<t.k;n++)if(!put('k',(d)=>(has(d,'k')||S.off[d]||(d===today&&feel===0)?99:0)+(match(d)?20:0)+(has(d,'f')?2:0)+(has(add(d,-1),'k')?1:0)+(has(add(d,1),'k')?1:0)+(has(add(d,-1),'k')&&has(add(d,-2),'k')?2:0)+(!any(d)&&free()<=1?4:0),()=>({t:'k',min:MIN.k})))drop.k++;
  let last=[...log].filter(x=>x.t==='k'&&x.d<=today).sort((a,b)=>a.d<b.d?-1:1).pop()?.foc||'Oberkörper';
  for(const d of ds)for(const x of P[d])if(x.t==='k'){x.foc=last==='Oberkörper'?'Unterkörper':'Oberkörper';if(x.foc==='Unterkörper'&&(match(add(d,1))||has(d,'f')))x.foc='Oberkörper';last=x.foc}
  for(let n=c.i;n<t.i;n++)if(!put('i',d=>(has(d,'i')||match(d)||match(add(d,1))||(d===today&&feel===0)?99:0)+(d===today&&feel===.5?6:0)+(leg(d)?9:has(d,'k')?1.5:0)+(leg(add(d,-1))?2:0)+(leg(add(d,1))?2:0)+(has(add(d,-1),'i')?9:0)+(match(add(d,-1))?5:0)+(has(d,'f')?6:0)+fr(d),()=>({t:'i',min:MIN.i})))drop.i++;
  let rem=t.z-c.z;while(rem>=10){const l=Math.min(t.zl,Math.max(20,Math.ceil(rem/5)*5));if(!put('z',d=>(has(d,'z')||match(d)?99:0)+(has(d,'k')?.5:0)+(has(d,'i')?6:0)+(has(d,'f')?4:0)+(match(add(d,1))?1:0)+(d===today&&feel===0?-1:0)+fr(d),()=>({t:'z',min:l}))){drop.z=rem;break}rem-=l}
  return{m,W,P,t,c,drop,by}}
export const lab=x=>x.t==='k'?x.foc||'Kraft':x.t==='z'?x.min+' min Zone 2':N[x.t];
export function why(today,S,log,feel,R,src){
  const a=[],{t,c,P,drop}=R,td=P[today],h=ty=>td.some(x=>x.t===ty),nx=ty=>R.W.find(d=>d>today&&P[d].some(x=>x.t===ty)),n=v=>v===1?'eine':v;
  if(feel===0)a.push((src==='fitbit'?'Deine Erholungswerte sprechen für Pause':'Du fühlst dich platt')+', deshalb heute höchstens locker.');
  if(h('k'))a.push(`Kraft: ${c.k} von ${t.k} Einheiten geschafft.`);
  if(h('z'))a.push(`Zone 2: diese Woche noch ${t.z-c.z} min offen.`);
  if(h('i'))a.push('Intervalle passen heute am besten, weil genug Abstand zum Beintraining ist.');
  else if(nx('i')&&feel!==0)a.push(`Intervalle kommen am ${WL[wd(nx('i'))]}, damit deine Beine dafür frischer sind.`);
  const z=R.W.find(d=>d>today&&P[d].length);if(!td.length&&z)a.push(`Weiter geht es am ${WL[wd(z)]} mit ${P[z].map(lab).join(' und ')}.`);
  const o=[drop.k&&drop.k+'× Kraft',drop.i&&drop.i+'× Intervalle',drop.z&&drop.z+' min Zone 2'].filter(Boolean);
  if(o.length)a.push(`Passt nicht mehr sinnvoll in die Woche: ${o.join(', ')}. Nicht nachholen, nächste Woche normal weiter.`);
  if(!td.length&&!o.length&&!z)a.push('Dein Wochenziel ist erreicht.');
  return a}
