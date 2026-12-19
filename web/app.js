'use strict';
const $ = sel => document.querySelector(sel);
const $$ = sel => [...document.querySelectorAll(sel)];
const esc = v => String(v ?? '—').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const number = (x,d=0) => Number(x).toLocaleString('en-IN',{minimumFractionDigits:d,maximumFractionDigits:d});
const money = x => '₹'+number(x);
const pct = (v,t) => t ? number(100*v/t,1)+'%' : '—';
const compact = x => x>=1e7 ? '₹'+number(x/1e7,2)+' Cr' : x>=1e5 ? '₹'+number(x/1e5,2)+' L' : money(x);
const icons = {
 home:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 box:'m3 7 9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5m-9 5v10M7.5 4.5l9 5',
 users:'M15 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M12.5 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M16 4a4 4 0 0 1 0 7.5M17 15q5 0 5 6',
 code:'m7 7-5 5 5 5M17 7l5 5-5 5M14 4l-4 16',
 calendar:'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2M7 3v4m10-4v4M3 10h18m-14 4h2m3 0h2m-7 3h2',
 down:'m6 9 6 6 6-6',filter:'M3 7h3m4 0h11M3 17h11m4 0h3M10 7a2 2 0 1 0-4 0 2 2 0 1 0 4 0M18 17a2 2 0 1 0-4 0 2 2 0 1 0 4 0',
 download:'M12 3v12m-5-5 5 5 5-5M4 16v3q0 2 2 2h12q2 0 2-2v-3',
 money:'M5 4h14M5 9h14M6 4h4a5 5 0 0 1 0 10H6l9 7',
 bag:'M4 8h16l1 13H3zM8 10V7a4 4 0 0 1 8 0v3',
 receipt:'M5 3h14v18l-3-2-4 2-4-2-3 2zM9 8h6m-6 4h4',
 arrow:'M4 12h16m-6-6 6 6-6 6', up:'M5 18 18 5M6 5h12v12',
 fall:'M5 5l13 13M6 18h12V6', search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0M16 16l5 5',
 chip:'M6 6h12v12H6zM9 3v3m6-3v3M9 18v3m6-3v3M3 9h3m-3 6h3m12-6h3m-3 6h3M10 10h4v4h-4z',
 chair:'M6 13V6a3 3 0 0 1 3-3h6a3 3 0 0 1 3 3v7M6 13a2 2 0 1 0-4 0v5h20v-5a2 2 0 0 0-4 0zM5 18v3m14-3v3',
 shirt:'M8 3 2 6l2 6 3-1v10h10V11l3 1 2-6-6-3q-4 6-8 0z',
 sports:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2v20M5 5q8 7 0 14M19 5q-8 7 0 14',
 beauty:'M12 2C9 8 5 11 5 15a7 7 0 0 0 14 0c0-4-4-7-7-13M9 15q0 3 3 3',
 copy:'M8 8h12v13H8zM4 16V3h11', close:'m6 6 12 12m0-12L6 18',
 info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v6m0-10v.5'
};
const icon=(n,s=17)=>'<svg width="'+s+'" height="'+s+'" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" fill="none" aria-hidden="true"><path d="'+icons[n]+'"/></svg>';
const tabs={overview:['Overview','home'],products:['Products','box'],customers:['Customers','users'],sql:['SQL library','code']};
const colors=['#078572','#6379e5','#f1ad4d','#9a68d6','#ee7f70'];
const cats=['Electronics','Fashion','Home','Sports','Beauty'];
const symbols=['chip','shirt','chair','sports','beauty'];
const months='Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
let data,customers,products,current,prior,universe,report,active='overview',timer;
let span=12,region='',channel='',metric='revenue',q='',sort='revenue',desc=true,page=0,segment='',sqlGroup='',sqlSearch='';
const monthId=s=>Number(s.slice(0,4))*12+Number(s.slice(5,7))-1;
const monthLabel=n=>months[n%12]+' '+Math.floor(n/12);
let latest;
const range=(end,n=span)=>n===1?monthLabel(end):monthLabel(end-n+1)+' – '+monthLabel(end);
function showToast(text){
  clearTimeout(timer);$('#toast').textContent=text;$('#toast').hidden=false;
  timer=setTimeout(()=>$('#toast').hidden=true,2500);
}
function csv(filename,rows){
  const cell=x=>{
    let s=String(x??'');
    if(typeof x==='string' && /^[\s]*[=+@-]/.test(s)) s="'"+s;
    return '"'+s.replaceAll('"','""')+'"';
  };
  const text=rows.map(r=>r.map(cell).join(',')).join('\r\n');
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob(['\uFEFF',text],{type:'text/csv;charset=utf-8;'}));
  a.download=filename+'.csv';
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
}
function modal(title,body){
  $('#modal-title').textContent=title;$('#modal-body').innerHTML=body;
  $('#modal').showModal();$('#modal-body').scrollTop=0;
}
function about(){
  modal('About this dataset',`
   <p>This demo uses simulated orders from December 2024 through November 2026. All amounts are in Indian rupees. The source is a MySQL database with 17,637 orders across 16 Indian cities.</p>
   <h3>What counts as a sale?</h3><p>Only delivered orders with captured payments count. Full returns, cancelled orders and pending payments are excluded. Net revenue includes line discounts. The data model excludes shipping and tax.</p>
   <h3>How are the numbers calculated?</h3><p>Orders count successful checkouts. Customers count distinct buyers. Average order value divides revenue by orders. Gross profit subtracts the catalogue cost of units sold. Ratings are averaged over reviewed lines only.</p>
   <h3>How do filters work?</h3><p>The date control selects the most recent complete months in this snapshot. Deltas compare the preceding period of equal length with the same filters. A repeat buyer has two or more purchases in the selected period. Product and customer search boxes narrow the table and its export only. The SQL library always uses the full database.</p>
   <h3>Where is the data stored?</h3><p>The dashboard uses a saved MySQL snapshot. Filters run in the browser. The SQL library shows the original queries and their saved results.</p>`);
}
function emptyBucket(label){
  return {label,orders:0,revenue:0,unique:new Set(),customers:0,aov:0};
}
function aggregate(end){
  const from=end-span+1;
  const buckets=Array.from({length:span===1?new Date(Math.floor(end/12),end%12+1,0).getDate():span},
    (_,i)=>emptyBucket(span===1?String(i+1):months[(from+i)%12]));
  const totals=emptyBucket('Total'), skus=new Map(), buyers=new Map(), cities=new Map(), category=new Map();
  const sales=[];
  for(const order of data.orders){
    const [oid,day,cid,ch,lines]=order, m=monthId(day), customer=customers.get(cid);
    if(m<from || m>end || region && customer.region!==region || channel && ch!==channel) continue;
    const bucket=buckets[span===1?Number(day.slice(8))-1:m-from];
    if(!buyers.has(cid)) buyers.set(cid,{...customer,orders:0,revenue:0,history:[],last:day});
    const b=buyers.get(cid);
    let value=0;
    for(const [sku,qty,amount,rating] of lines){
      const p=products.get(sku);
      if(!skus.has(sku))skus.set(sku,{...p,units:0,revenue:0,profit:0,orders:0,reviewCount:0,stars:0});
      const a=skus.get(sku);
      a.units+=qty;a.orders++;a.revenue+=amount;a.profit+=amount-qty*p.cost;
      if(rating){a.stars+=rating;a.reviewCount++;}
      category.set(p.category,(category.get(p.category)||0)+amount);
      value+=amount;
    }
    for(const a of [bucket,totals]){a.orders++;a.revenue+=value;a.unique.add(cid);}
    cities.set(customer.city,(cities.get(customer.city)||0)+value);
    b.orders++;b.revenue+=value;b.last=day;b.history.push([oid,day,ch,value]);
    sales.push([oid,day,cid,customer.city,customer.region,ch,value]);
  }
  for(const a of [totals,...buckets]){a.customers=a.unique.size;a.aov=a.orders?a.revenue/a.orders:0;}
  for(const a of skus.values())a.rating=a.reviewCount?a.stars/a.reviewCount:null;
  for(const b of buyers.values()){b.aov=b.revenue/b.orders;b.segment=b.orders>1?'Repeat':'One-time';}
  return {...totals,buckets,sales,skus:[...skus.values()],buyers:[...buyers.values()],cities:[...cities].sort((a,b)=>b[1]-a[1]),category};
}
const metrics=[
 ['revenue','Net revenue','money',compact],['orders','Orders','bag',number],
 ['customers','Customers','users',number],['aov','Avg. order value','receipt',money]
];
function options(values,selected){
  return values.map(([v,label])=>`<option value="${esc(v)}" ${String(v)===String(selected)?'selected':''}>${esc(label)}</option>`).join('');
}
function select(id,opts,value,label,leading=''){
  return `<label class="select ${leading?'with-icon':''}">${leading?icon(leading):''}<select aria-label="${label}" id="${id}">${options(opts,value)}</select>${icon('down',14)}</label>`;
}
const search=(id,ph,value)=>`<label class="search">${icon('search')}<input type="search" id="${id}" placeholder="${ph}" aria-label="${ph}" value="${esc(value)}"></label>`;
function heading(){
  const label={overview:'Sales overview',products:'Product performance',customers:'Customer insights',sql:'SQL library'}[active];
  const subtitle=active==='sql'?'55 MySQL queries and their saved results · Full dataset':range(latest)+'  ·  '+(region||'All regions')+'  ·  '+(channel||'All channels');
  $('#heading').innerHTML=`<div><h1>${label}</h1><p>${esc(subtitle)}</p></div>
  ${active==='sql'?'':`<div class="actions">
   ${select('period',[[12,'Last 12 months'],[6,'Last 6 months'],[3,'Last 3 months'],[1,'Last month']],span,'Date range','calendar')}
   <details id="filters"><summary class="btn">${icon('filter')}Filters ${region||channel?'<em>'+[region,channel].filter(Boolean).length+'</em>':''}</summary>
   <form class="popup" id="apply-filters">
    <label>Region${select('region',[['','All regions'],...['South','West','East','North'].map(x=>[x,x])],region,'Region')}</label>
    <label>Sales channel${select('channel',[['','All channels'],...['Mobile app','Website','Marketplace'].map(x=>[x,x])],channel,'Channel')}</label>
    <div class="actions"><button type="button" class="link" id="reset">Reset</button><button class="btn primary">Apply filters</button></div>
   </form></details>
   <button class="btn primary" id="export">${icon('download')}Export CSV</button>
  </div>`}`;
  if(active==='sql')return;
  $('#period').onchange=e=>{span=+e.target.value;page=0;render();};
  $('#apply-filters').onsubmit=e=>{e.preventDefault();region=$('#region').value;channel=$('#channel').value;page=0;render();};
  $('#reset').onclick=()=>{region=channel='';page=0;render();};
  $('#export').onclick=exportReport;
}
function linePath(pts){
  // Cubic Hermite segments with a flat tangent at extrema preserve the data range.
  const slope=pts.map((p,i)=>{
    if(i===0)return pts[1][1]-p[1];
    if(i===pts.length-1)return p[1]-pts[i-1][1];
    const a=p[1]-pts[i-1][1],b=pts[i+1][1]-p[1];
    return a*b<=0 ? 0 : 2*a*b/(a+b);
  });
  let path='M'+pts[0].join(' ');
  for(let i=1;i<pts.length;i++){
    const [x,y]=pts[i-1],[xx,yy]=pts[i], w=(xx-x)/3;
    path+=' C'+[x+w,y+slope[i-1]/3,xx-w,yy-slope[i]/3,xx,yy].join(' ');
  }
  return path;
}
function spark(key,color){
  const vals=current.buckets.map(b=>b[key]),lo=Math.min(...vals),hi=Math.max(...vals);
  const pts=vals.map((v,i)=>[i*91/(vals.length-1)+2,29-(v-lo)/(hi-lo||1)*25]);
  const line=linePath(pts);
  return `<svg class="spark" viewBox="0 0 96 38" aria-hidden="true"><defs><linearGradient id="s-${key}" x2="0" y2="1"><stop stop-color="${color}" stop-opacity=".23"/><stop offset="1" stop-color="${color}" stop-opacity=".01"/></linearGradient></defs>
   <path d="${line}V37H2Z" fill="url(#s-${key})"/><path d="${line}" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round"/></svg>`;
}
function cards(){
  return '<div class="kpis">'+metrics.map(([key,label,symbol,format],i)=>{
    const diff=prior[key]?100*(current[key]/prior[key]-1):null;
    return `<div class="panel kpi c${i}">
      <div class="khead"><span class="glyph">${icon(symbol,16)}</span>${label}</div>
      <div class="kvalue"><b title="${['revenue','aov'].includes(key)?money(current[key]):number(current[key])}">${format(current[key])}</b>${spark(key,colors[i])}</div>
      <div class="change"><span class="${diff<0?'neg':'pos'}">${diff===null?'New':icon(diff<0?'fall':'up',12)+number(Math.abs(diff),1)+'%'}</span>vs prior period</div>
    </div>`;
  }).join('')+'</div>';
}
function trend(){
  const fmt=metric==='revenue'||metric==='aov'?money:number;
  const label=metrics.find(m=>m[0]===metric)[1];
  const w=$('#graph').clientWidth,h=235,l=54,r=13,t=13,b=34,W=w-l-r,H=h-t-b;
  const peak=Math.max(1,...[...current.buckets,...prior.buckets].map(v=>v[metric]));
  const base=10**Math.floor(Math.log10(peak/4));
  const step=Math.max(1,Math.ceil(peak/(4*base))*base);
  const max=4*step;
  const y=n=>t+(1-n/max)*H,x=(i,n)=>l+W*i/(n-1);
  const n=Math.max(current.buckets.length,prior.buckets.length);
  const path=arr=>linePath(arr.map((v,i)=>[x(i,n),y(v[metric])]));
  const curr=path(current.buckets),prev=path(prior.buckets);
  const short=v=>(fmt===money?'₹':'')+(v>=1e5?+(v/1e5).toFixed(2)+'L':v>=1000?+(v/1000).toFixed(1)+'k':v);

  $('#graph').innerHTML=`<svg width="100%" height="${h}" role="img" aria-label="${label} for this and the previous period">
    <defs><linearGradient id="area" x2="0" y2="1"><stop stop-color="#14a38a" stop-opacity=".21"/><stop offset="1" stop-color="#14a38a" stop-opacity=".015"/></linearGradient></defs>
    ${[0,1,2,3,4].map(i=>`<line x1="${l}" y1="${y(i*step)}" x2="${w-r}" y2="${y(i*step)}" stroke="#e3e9ec" stroke-dasharray="${i?'4 4':'0'}"/><text x="${l-12}" text-anchor="end" y="${y(i*step)+4}">${short(i*step)}</text>`).join('')}
    ${current.buckets.map((v,i)=>i%Math.ceil(n/(w<440?6:12))===0?`<text x="${x(i,n)}" y="${h-6}" text-anchor="middle">${v.label}</text>`:'').join('')}
    <path d="${curr}V${t+H}H${l}Z" fill="url(#area)"/>
    <path d="${prev}" stroke="#a6b1c3" stroke-width="2" stroke-dasharray="5 5" stroke-linecap="round" fill="none"/>
    <path d="${curr}" stroke="#078572" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" fill="none"/>
    ${current.buckets.map((v,i)=>`<circle cx="${x(i,n)}" cy="${y(v[metric])}" r="${n>12?2:3.5}" fill="#078572" stroke="white" stroke-width="1.4"/>`).join('')}
    </svg><div id="guide" hidden></div><div id="tip" hidden></div>`;
  const chart=$('#graph');
  function highlight(i){
    const a=current.buckets[i],p=prior.buckets[i],here=x(i,n);
    $('#guide').hidden=false;$('#guide').style.left=here+'px';
    $('#tip').hidden=false;$('#tip').style.left=Math.max(0,Math.min(w-186,here-90))+'px';
    const name=(end,item)=>span===1?item.label+' '+monthLabel(end):monthLabel(end-span+1+i);
    const row=(end,item)=>item?'<div>'+name(end,item)+' <b>'+fmt(item[metric])+'</b></div>':'';
    $('#tip').innerHTML='<b>'+label+'</b>'+row(latest,a)+row(latest-span,p);
  }
  chart.onpointermove=e=>highlight(Math.max(0,Math.min(n-1,Math.round((e.clientX-chart.getBoundingClientRect().left-l)/W*(n-1)))));
  chart.onpointerleave=()=>{$('#tip').hidden=true;$('#guide').hidden=true;};
}
function donut(){
  let offset=0;
  const portions=cats.map((name,i)=>[name,current.category.get(name)||0,i]).sort((a,b)=>b[1]-a[1]);
  const slices=portions.map(([name,value,i])=>{
    const p=value/(current.revenue||1)*100;
    const arc=`<circle cx="90" cy="90" r="71" pathLength="100" fill="none" stroke="${colors[i]}" stroke-width="24" stroke-dasharray="${Math.max(0,p-.43)} 100" stroke-dashoffset="${-offset}" transform="rotate(-90 90 90)"><title>${name} · ${money(value)}</title></circle>`;
    offset+=p;return arc;
  }).join('');
  return `<section class="panel mix"><div class="section-title"><h2>Revenue by category</h2></div>
  <div class="mix-body"><div class="donut"><svg viewBox="0 0 180 180">${slices}</svg><div><small>Total sales</small><b>${compact(current.revenue)}</b></div></div>
  <div class="legend">${portions.map(([name,value,i])=>`<button data-category="${name}" title="View ${name} products · ${money(value)}"><i style="background:${colors[i]}"></i>${name}<strong>${pct(value,current.revenue)}</strong></button>`).join('')}</div></div></section>`;
}
function itemName(item,isProduct=true){
  const cat=cats.indexOf(item.category);
  return `<span class="name"><span class="glyph c${isProduct?cat:1}">${icon(isProduct?symbols[cat]:'users',17)}</span>${esc(item.name)}</span>`;
}
function table(headers,rows,className=''){
  return `<div class="scroll"><table class="${className}"><thead><tr>${headers.map(h=>'<th>'+h+'</th>').join('')}</tr></thead>
  <tbody>${rows.map(r=>'<tr>'+r.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join('')}</tbody></table></div>`;
}
function overview(){
  const top=[...current.skus].sort((a,b)=>b.revenue-a.revenue).slice(0,5);
  $('#content').innerHTML=cards()+`
    <div class="analytics">
      <section class="panel trend">
       <div class="section-title"><h2>Sales trend</h2>${select('metric',metrics.map(m=>m.slice(0,2)),metric,'Trend metric')}</div>
       <div class="key"><span title="${range(latest)}">Current period</span><span title="${range(latest-span)}">Prior period</span></div>
       <div id="graph"></div>
      </section>
      ${donut()}
    </div>
    <div class="analytics lower">
     <section class="panel"><div class="section-title"><h2>Top products</h2><a href="#products" class="link">View all ${icon('arrow',15)}</a></div>
       ${table(['Product','Category','Units','Revenue'],top.map(p=>[
          `<button class="detail" data-sku="${p.id}">${itemName(p)}</button>`,esc(p.category),number(p.units),'<b>'+money(p.revenue)+'</b>']))}
     </section>
     <section class="panel city"><div class="section-title"><h2>Top cities</h2><span>By revenue</span></div>
      <div class="city-list">${current.cities.slice(0,5).map(([name,value])=>`<div><span>${esc(name)}</span><b title="${money(value)}">${compact(value)}</b><div class="track"><i style="width:${100*value/current.cities[0][1]}%"></i></div></div>`).join('')}</div>
     </section>
    </div>`;
  $('#metric').onchange=e=>{metric=e.target.value;trend();};
  $$('[data-category]').forEach(b=>b.onclick=()=>{segment=b.dataset.category;location.hash='products';});
  bindDetails();
  trend();
}
function mini(label,value,detail=''){
  return `<div class="panel mini"><p>${label}</p><b>${value}</b><small>${detail}</small></div>`;
}
function bindDetails(){
  $$('[data-sku]').forEach(b=>b.onclick=()=>{
    const p=current.skus.find(a=>a.id===+b.dataset.sku);
    const rows=data.orders.filter(o=>o[4].some(l=>l[0]===p.id)&&current.unique.has(o[2])&&
      monthId(o[1])>latest-span&&monthId(o[1])<=latest&&(!channel||o[3]===channel));
    const byChannel={};
    for(const o of rows){
      const l=o[4].find(l=>l[0]===p.id);
      const result=byChannel[o[3]]??=[0,0];
      result[0]+=l[1];result[1]+=l[2];
    }
    modal(p.name,`<p>${esc(p.category)} · ${range(latest)} · ${number(p.orders)} orders</p>
      <div class="summary">${mini('Revenue',money(p.revenue))}${mini('Margin',pct(p.profit,p.revenue))}</div>
      <h3>Channel breakdown</h3>
      ${table(['Channel','Units','Revenue'],Object.entries(byChannel).map(([k,a])=>[esc(k),number(a[0]),money(a[1])]))}
      <p>${p.reviewCount?number(p.rating,2)+' / 5 from '+p.reviewCount+' verified reviews':'No reviews for these purchases.'}</p>`);
  });
  $$('[data-cid]').forEach(b=>b.onclick=()=>{
    const a=current.buyers.find(x=>x.id===+b.dataset.cid);
    modal(a.name,`<p>${esc(a.city)} · ${esc(a.region)} · ${range(latest)}</p>
      <div class="summary">${mini('Period spend',money(a.revenue))}${mini('Avg. order value',money(a.aov))}</div>
      <h3>Purchase history</h3>
      ${table(['Order','Date','Channel','Value'],[...a.history].reverse().map(o=>['#'+o[0],esc(o[1]),esc(o[2]),money(o[3])]))}`);
  });
}
const columns={
 products:[['name','Product'],['category','Category'],['units','Units'],['orders','Orders'],['revenue','Revenue'],['profit','Gross profit'],['rating','Rating']],
 customers:[['name','Customer'],['city','City'],['segment','Type'],['orders','Orders'],['revenue','Spend'],['aov','Avg. order'],['last','Last order']]
};
function explore(){
  const product=active==='products',a=current;
  const profit=a.skus.reduce((s,p)=>s+p.profit,0),repeat=a.buyers.filter(c=>c.orders>1).length;
  const summary=product?
    mini('Products sold',a.skus.length,'Distinct products')+mini('Units sold',number(a.skus.reduce((s,p)=>s+p.units,0)),'All successful orders')+
    mini('Gross profit',compact(profit),'After product costs')+mini('Gross margin',pct(profit,a.revenue),'Share of revenue'):
    mini('Customers',number(a.customers),'Unique buyers')+mini('Repeat customers',number(repeat),'At least two purchases')+
    mini('Repeat rate',pct(repeat,a.customers),'Within this time range')+mini('Spend per buyer',money(a.revenue/(a.customers||1)),'Average for this period');
  const groups=product?cats:['Repeat','One-time'];
  $('#content').innerHTML=`
   <div class="kpis">${summary}</div><section class="panel records">
   <div class="tools"><h2>${product?'Product catalogue':'Customer directory'}</h2>
   ${search('search',product?'Search products':'Search name or city',q)}
   ${select('group',[['',product?'All categories':'All buyers'],...groups.map(x=>[x,x])],segment,'Table filter')}</div>
   <div id="list"></div></section>`;
  $('#search').oninput=e=>{q=e.target.value;page=0;renderTable();};
  $('#group').onchange=e=>{segment=e.target.value;page=0;renderTable();};
  renderTable();
}
function renderTable(){
  const product=active==='products',cols=columns[active],size=12;
  universe=(product?current.skus:current.buyers).filter(item=>
      (!segment||item[product?'category':'segment']===segment)&&
      (item.name+' '+(item.city||item.category)).toLowerCase().includes(q.toLowerCase().trim()));
  universe.sort((a,b)=>{
    if(a[sort]==null||b[sort]==null)return Number(a[sort]==null)-Number(b[sort]==null);
    return (typeof a[sort]==='string'?a[sort].localeCompare(b[sort]):a[sort]-b[sort])*(desc?-1:1)||a.id-b.id;
  });
  const total=universe.length,start=size*page;
  const labels=cols.map(([key,label])=>`<button class="sort" data-key="${key}">${label} <span>${key===sort?(desc?'↓':'↑'):'↕'}</span></button>`);
  const items=universe.slice(start,start+size).map(item=>cols.map(([key])=>{
    const val=item[key];
    if(key==='name')return `<button class="detail" data-${product?'sku':'cid'}="${item.id}">${itemName(item,product)}</button>`;
    if(key==='revenue')return '<b>'+money(val)+'</b>';
    if(key==='aov'||key==='profit')return money(val);
    if(key==='rating')return val?'<span class="star">★</span> '+number(val,2):'—';
    if(key==='segment')return `<span class="tag ${val==='Repeat'?'good':''}">${esc(val)}</span>`;
    return typeof val==='number'?number(val):esc(val);
  }));
  $('#list').innerHTML=table(labels,items,'directory')+
   (total?`<div class="pagination"><span>${number(start+1)}–${number(Math.min(total,start+size))} of ${number(total)}</span>
    <button class="btn" id="prev" ${page===0?'disabled':''}>Previous</button><button class="btn" id="next" ${start+size>=total?'disabled':''}>Next</button></div>`:'<div class="empty">No matching rows. Try a different search or filter.</div>');
  $$('.sort').forEach(b=>b.onclick=()=>{const key=b.dataset.key;desc=sort===key?!desc:typeof universe[0]?.[key]==='number';sort=key;page=0;renderTable();});
  if(total){
    $('#prev').onclick=()=>{page--;renderTable();};
    $('#next').onclick=()=>{page++;renderTable();};
  }
  bindDetails();
}
function exportReport(){
  if(active==='overview'){
    csv('CartScope-orders',[['Order ID','Order date','Customer ID','City','Region','Channel','Net revenue (INR)'],...current.sales]);
  }else{
    const cols=columns[active];
    csv('CartScope-'+active,[['ID',...cols.map(c=>c[1])],...universe.map(item=>[item.id,...cols.map(([key])=>{
      const v=item[key];return typeof v==='number'?Math.round(v*100)/100:v;
    })])]);
  }
}
function sqlLibrary(){
  const groups=[...new Set(data.reports.map(r=>r.group))];
  $('#content').innerHTML=`<div class="library"><section class="panel library-index">
  <div class="finder">${search('sql-search','Search SQL or title',sqlSearch)}
  ${select('sql-group',[['','All topics'],...groups.map(x=>[x,x])],sqlGroup,'Topic')}</div>
  <div id="results"></div></section><section class="panel query" id="query"></section></div>`;
  $('#sql-search').oninput=e=>{sqlSearch=e.target.value;queryList();};
  $('#sql-group').onchange=e=>{sqlGroup=e.target.value;queryList();};
  queryList();
}
function queryList(){
  const matches=data.reports.filter(r=>(!sqlGroup||r.group===sqlGroup)&&
    ('q'+r.id+' '+r.title+' '+r.sql).toLowerCase().includes(sqlSearch.trim().toLowerCase()));
  if(!matches.length){
    $('#results').innerHTML='<p class="empty">No matching queries</p>';
    $('#query').innerHTML='<p class="empty">Clear the search or try another topic.</p>';return;
  }
  if(!matches.includes(report))report=matches[0];
  $('#results').innerHTML=matches.map(r=>`<button data-query="${r.id}"><span>${r.id}</span>${esc(r.title)}</button>`).join('');
  $$('[data-query]').forEach(b=>b.onclick=()=>{
    report=matches.find(r=>r.id===b.dataset.query);showQuery();
    if(innerWidth<780)$('#query').scrollIntoView({block:'start'});
  });
  showQuery();
}
function showQuery(){
  const r=report;
  $$('[data-query]').forEach(b=>b.classList.toggle('chosen',b.dataset.query===r.id));
  const sql=esc(r.sql).replace(/\b(SELECT|LEFT JOIN|INNER JOIN|CROSS JOIN|JOIN|WITH|ON|AS|AND|OR|FROM|WHERE|CASE|ELSE|THEN|WHEN|END|IN|NOT|NULL|LIMIT|ORDER BY|GROUP BY|PARTITION BY|OVER|HAVING|ASC|DESC|DISTINCT|BETWEEN|INTERVAL)\b/g,'<strong>$1</strong>');
  $('#query').innerHTML=`<div class="query-head"><span>Query ${r.id} · ${esc(r.group)}</span><h2>${esc(r.title)}</h2></div>
   <div class="code"><div>MySQL <button id="copy">${icon('copy',15)} Copy SQL</button></div><pre><code>${sql}</code></pre></div>
   <div class="section-title"><h3>Saved result · ${r.rows.length} ${r.rows.length===1?'row':'rows'}</h3>
   <button class="link" id="download">${icon('download',15)}Export CSV</button></div>
   ${table(r.columns.map(esc),r.rows.map(row=>row.map(esc)),'result-grid')}`;
  $('#copy').onclick=async()=>{
    try{await navigator.clipboard.writeText(r.sql);showToast('SQL copied');}
    catch{const range=document.createRange();range.selectNodeContents($('#query code'));
      window.getSelection().removeAllRanges();window.getSelection().addRange(range);
      showToast('Query selected. Press Ctrl+C or Cmd+C to copy.');}
  };
  $('#download').onclick=()=>csv('CartScope-Q'+r.id,[r.columns,...r.rows]);
}
function render(){
  $$('nav a').forEach(a=>a.classList.toggle('active',a.hash==='#'+active));
  heading();
  if(active==='sql'){sqlLibrary();return;}
  current=aggregate(latest);
  if(active==='overview'){prior=aggregate(latest-span);overview();}
  else explore();
}
function navigate(){
  const route=location.hash.slice(1);
  const next=Object.hasOwn(tabs,route)?route:'overview';
  if(!(active==='overview'&&next==='products'&&cats.includes(segment)))segment='';
  active=next;q='';sort='revenue';desc=true;page=0;
  render();window.scrollTo(0,0);
}
async function start(){
  const binary=atob($('#payload').textContent.trim());
  const bytes=Uint8Array.from(binary,c=>c.charCodeAt(0));
  const readable=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'));
  data=await new Response(readable).json();
  products=new Map(data.products.map(([id,name,category,cost])=>[id,{id,name,category,cost}]));
  customers=new Map(data.customers.map(([id,name,city,region])=>[id,{id,name,city,region}]));
  latest=data.orders.reduce((m,o)=>Math.max(m,monthId(o[1])),0);
  $('nav').innerHTML=Object.entries(tabs).map(([name,[label,symbol]])=>
    `<a href="#${name}">${icon(symbol,16)}${label}</a>`).join('');
  $('#definitions').onclick=$('#help').onclick=about;
  $('#close').onclick=()=>$('#modal').close();
  document.addEventListener('click',e=>{if($('#filters')&&!$('#filters').contains(e.target))$('#filters').open=false;});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('#filters'))$('#filters').open=false;});
  window.onhashchange=navigate;
  window.onresize=()=>{if(active==='overview'&&$('#graph'))trend();};
  navigate();
}
start().catch(error=>{
  console.error(error);
  $('#content').innerHTML='<p class="empty">Could not open the sales data. Try a recent version of Chrome, Edge, Safari or Firefox.</p>';
});
