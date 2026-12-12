const $=s=>document.querySelector(s);
let DATA=null,filter="all",query="",sort="mcap";
const KEY="long-tail-watch.watchlist.v1";
let watch=new Set(JSON.parse(localStorage.getItem(KEY)||"[]"));
// Shareable watchlist: ?watch=bonk,popcat merges into the saved list.
const shared=new URLSearchParams(location.search).get("watch");
if(shared){shared.split(",").map(s=>s.trim()).filter(Boolean).forEach(id=>watch.add(id));save();}
function save(){localStorage.setItem(KEY,JSON.stringify([...watch]));}
const fmt$=n=>n==null?"—":n>=1?"$"+n.toLocaleString("en-US",{maximumFractionDigits:2}):"$"+n.toPrecision(3);
const fmtBig=n=>n==null?"—":"$"+Intl.NumberFormat("en-US",{notation:"compact",maximumFractionDigits:2}).format(n);
const pct=n=>n==null?"—":(n>0?"+":"")+n.toFixed(2)+"%";
const cls=n=>n==null?"flat":n>0.05?"up":n<-0.05?"down":"flat";
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function sparkSVG(c,h=44){
  const p=c.sparkline_7d||[]; if(p.length<2)return"";
  const min=Math.min(...p),max=Math.max(...p),r=(max-min)||1;
  const pts=p.map((v,i)=>`${(i/(p.length-1)*100).toFixed(1)},${(h-3-((v-min)/r)*(h-6)).toFixed(1)}`).join(" ");
  const col=(c.change_7d??0)>=0?"#0a9d58":"#d93025";
  return `<svg class="spark" viewBox="0 0 100 ${h}" preserveAspectRatio="none" aria-label="7 day price chart"><polyline points="${pts}" fill="none" stroke="${col}" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>`;
}
function plain(c){
  const d=c.change_24h,w=c.change_7d;
  const today=d==null?"":Math.abs(d)>=10?`${c.name} made a big move today: ${d>0?"up":"down"} ${Math.abs(d).toFixed(1)}% in 24 hours.`
    :Math.abs(d)>=3?`${c.name} is ${d>0?"climbing":"slipping"} today, ${d>0?"up":"down"} ${Math.abs(d).toFixed(1)}% in 24 hours.`
    :`${c.name} is having a quiet day, moving just ${pct(d)} in 24 hours.`;
  const week=w==null?"":` Over the past week it's ${w>=0?"up":"down"} ${Math.abs(w).toFixed(1)}%.`;
  const busy=(c.volume_to_mcap??0)>=0.25?` Trading looks unusually busy: ${fmtBig(c.volume_24h)} changed hands today, about ${Math.round(c.volume_to_mcap*100)}% of the coin's whole value.`:` About ${fmtBig(c.volume_24h)} of it traded in the last day.`;
  const size=` Altogether the coin is worth about ${fmtBig(c.market_cap)} — that's the "market cap", the price of one coin times how many exist.`;
  return today+week+busy+size;
}
function badges(c){
  let b=""; if(Math.abs(c.change_24h??0)>=10)b+=`<span class="badge">🔔 Big mover ${pct(c.change_24h)}</span>`;
  if((c.volume_to_mcap??0)>=0.25)b+=`<span class="badge busy">🌊 Busy trading</span>`;
  return b;
}
function coinCard(c){
  const on=watch.has(c.id);
  return `<article class="coin" data-id="${esc(c.id)}" tabindex="0">
   <button class="star ${on?"on":""}" data-star="${esc(c.id)}" aria-label="${on?"Remove from":"Add to"} watchlist">${on?"★":"☆"}</button>
   <div class="top"><img src="${esc(c.image)}" alt="" loading="lazy"><div><div class="name">${esc(c.name)}</div><div class="sym">${esc(c.symbol)}${c.rank?" · #"+c.rank+" overall":""}</div></div></div>
   <div class="price">${fmt$(c.price)}</div>
   <div><span class="${cls(c.change_24h)}">${pct(c.change_24h)} today</span> · <span class="${cls(c.change_7d)}">${pct(c.change_7d)} this week</span></div>
   ${sparkSVG(c)}${badges(c)}
   <div class="rows">Total value <b>${fmtBig(c.market_cap)}</b><br>Traded today <b>${fmtBig(c.volume_24h)}</b></div></article>`;
}
function render(){
  const coins=DATA.coins;
  $("#meta").textContent=`Data: CoinGecko · Updated ${DATA.generated_at_label} · ${coins.length} long-tail Solana coins`;
  $("#footMeta").textContent=`Snapshot generated ${DATA.generated_at_label} via ${DATA.source}. ${DATA.method}`;
  const byId=Object.fromEntries(coins.map(c=>[c.id,c])); const movers=DATA.alert_ids.map(id=>byId[id]).filter(Boolean);
  const gainers=movers.filter(c=>c.change_24h>0).length;
  $("#stats").innerHTML=[
    [coins.length,"coins being watched"],[movers.length,"big movers today (±10%+)"],
    [gainers+" up · "+(movers.length-gainers)+" down","of those big movers"],
    [DATA.busy_ids.length,"with unusually busy trading"],[watch.size,"on your watchlist ★"]
  ].map(([v,l])=>`<div class="stat"><b>${v}</b><span>${l}</span></div>`).join("");
  $("#watchCount").textContent=watch.size?`(${watch.size})`:"";
  const alertCoins=[...movers,...DATA.busy_ids.filter(id=>!DATA.alert_ids.includes(id)).map(id=>byId[id]).filter(Boolean)].slice(0,9);
  $("#alertFeed").innerHTML=alertCoins.length?alertCoins.map(c=>
    `<button class="alert" data-id="${esc(c.id)}"><span class="t">${(c.change_24h??0)>=0?"📈":"📉"} ${esc(c.name)} (${esc(c.symbol)}) <span class="${cls(c.change_24h)}">${pct(c.change_24h)}</span></span><p>${esc(plain(c))}</p></button>`).join("")
    :`<p class="empty">No big movers right now — a calm day on Solana. Check back after the next data refresh.</p>`;
  let list=coins.filter(c=>{
    if(filter==="movers"&&!DATA.alert_ids.includes(c.id))return false;
    if(filter==="busy"&&!DATA.busy_ids.includes(c.id))return false;
    if(filter==="watch"&&!watch.has(c.id))return false;
    if(query&&!`${c.name} ${c.symbol} ${c.id}`.toLowerCase().includes(query))return false;
    return true;});
  const by={mcap:(a,b)=>b.market_cap-a.market_cap,move:(a,b)=>Math.abs(b.change_24h??0)-Math.abs(a.change_24h??0),
    gain:(a,b)=>(b.change_24h??-1e9)-(a.change_24h??-1e9),volume:(a,b)=>b.volume_24h-a.volume_24h,
    week:(a,b)=>(b.change_7d??-1e9)-(a.change_7d??-1e9)};
  list.sort(by[sort]);
  $("#count").textContent=`Showing ${list.length} of ${coins.length} coins. Star ☆ a coin to keep it on your watchlist.`;
  $("#grid").innerHTML=list.map(coinCard).join("");
  const empty=$("#empty");
  if(!list.length){empty.hidden=false;empty.textContent=filter==="watch"&&!query?"Your watchlist is empty. Tap the ☆ on any coin and it will live here — saved in this browser.":"No coins match that search. Try a name or ticker like BONK.";}
  else empty.hidden=true;
  const pools=DATA.trending_pools;
  $("#poolList").innerHTML=pools?.length?pools.map(p=>
    `<a class="alert" href="${esc(p.url)}" target="_blank" rel="noopener" style="text-decoration:none;color:inherit"><span class="t">${esc(p.name||"Pool")}</span> <span class="${cls(p.price_change_24h)}">${pct(p.price_change_24h)}</span><p>${esc(p.dex||"DEX")} · ${fmtBig(p.volume_24h_usd)} traded in 24h · price ${fmt$(p.price_usd)}</p></a>`).join("")
    :`<p class="empty">${esc(DATA.trending_pools_note||"Trending pools unavailable in this snapshot.")}</p>`;
}
function openCoin(id){
  const c=DATA.coins.find(x=>x.id===id); if(!c)return;
  const on=watch.has(c.id);
  $("#modalBody").innerHTML=`<div class="top" style="display:flex;gap:12px;align-items:center"><img src="${esc(c.image)}" width="48" height="48" style="border-radius:50%" alt=""><div><h3>${esc(c.name)}</h3><div class="sym">${esc(c.symbol)}${c.rank?" · #"+c.rank+" by size overall":""}</div></div></div>
  <div class="price">${fmt$(c.price)} <span class="${cls(c.change_24h)}" style="font-size:16px">${pct(c.change_24h)} today</span></div>
  ${sparkSVG(c,90)}<p class="hint">Price over the last 7 days (${pct(c.change_7d)}).</p>
  <p class="plain">${esc(plain(c))}</p>${badges(c)}
  <div class="rows">Total value (market cap) <b>${fmtBig(c.market_cap)}</b><br>Traded in last 24h <b>${fmtBig(c.volume_24h)}</b><br>Highest today <b>${fmt$(c.high_24h)}</b><br>Lowest today <b>${fmt$(c.low_24h)}</b><br>Vs its all-time high <b>${pct(c.ath_change_pct)}</b></div>
  <p><button class="tabs" style="border:0;background:none;padding:0"><button data-star="${esc(c.id)}">${on?"★ On your watchlist — tap to remove":"☆ Add to my watchlist"}</button></button>
  &nbsp;<a href="${esc(c.coingecko_url)}" target="_blank" rel="noopener">See it on CoinGecko ↗</a></p>`;
  $("#modal").hidden=false;
}
document.addEventListener("click",e=>{
  const star=e.target.closest("[data-star]");
  if(star){const id=star.dataset.star;watch.has(id)?watch.delete(id):watch.add(id);save();render();
    if(!$("#modal").hidden)openCoin(id);e.stopPropagation();return;}
  const card=e.target.closest("[data-id]"); if(card)openCoin(card.dataset.id);
  if(e.target.id==="modal"||e.target.id==="close")$("#modal").hidden=true;
});
document.addEventListener("keydown",e=>{if(e.key==="Escape")$("#modal").hidden=true;
  if(e.key==="Enter"&&e.target.matches?.(".coin"))openCoin(e.target.dataset.id);});
$("#search").addEventListener("input",e=>{query=e.target.value.trim().toLowerCase();render();});
$("#sort").addEventListener("change",e=>{sort=e.target.value;render();});
document.querySelectorAll(".tabs button[data-filter]").forEach(b=>b.addEventListener("click",()=>{
  filter=b.dataset.filter;document.querySelectorAll(".tabs button[data-filter]").forEach(x=>x.classList.toggle("on",x===b));render();}));
fetch("data/data.json").then(r=>r.json()).then(d=>{DATA=d;render();
  const open=new URLSearchParams(location.search).get("coin"); if(open)openCoin(open);
  const view=new URLSearchParams(location.search).get("view")||location.hash.slice(1);
  if(view&&document.getElementById(view))requestAnimationFrame(()=>window.scrollTo(0,document.getElementById(view).offsetTop-10));
}).catch(()=>{$("#meta").textContent="Couldn't load data.json — run npm run fetch first.";});
