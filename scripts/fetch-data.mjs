// Fetch real CoinGecko data -> docs/data/data.json
// Usage: COINGECKO_PRO_API_KEY=... node scripts/fetch-data.mjs
//        COINGECKO_API_KEY=... node scripts/fetch-data.mjs   (demo key)
//        node scripts/fetch-data.mjs                          (keyless demo host)
// Keys come from environment variables ONLY. Never commit a key.
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const PRO=process.env.COINGECKO_PRO_API_KEY||"", DEMO=process.env.COINGECKO_API_KEY||"";
const BASE=PRO?"https://pro-api.coingecko.com/api/v3":"https://api.coingecko.com/api/v3";
const headers={Accept:"application/json"};
if(PRO)headers["x-cg-pro-api-key"]=PRO; else if(DEMO)headers["x-cg-demo-api-key"]=DEMO;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function cg(path){
  for(let a=0;a<4;a++){
    const res=await fetch(BASE+path,{headers});
    if(res.ok)return res.json();
    if(res.status===429&&a<3){await sleep(30000*(a+1));continue;}
    const e=new Error(`CoinGecko ${res.status} on ${path}: ${(await res.text()).slice(0,200)}`);e.status=res.status;throw e;
  }
}
// Stablecoins / wrapped / bridged assets are not "long-tail coins to follow".
const EXCLUDE=new Set(["usdt","usdc","usde","usds","dai","pyusd","fdusd","tusd","usdd","wbtc","cbbtc","weth","wbnb","steth","jitosol","msol","bsol","jupsol","hbsol","sol","wsol","usyc","paxg","xaut","ustb","jaaa","eurc","buidl","ousg","usdy","syrupusdc"]);
const pct=n=>n==null||!isFinite(n)?null:Math.round(n*100)/100;
async function main(){
  const now=new Date(); console.log(`Fetching at ${now.toISOString()} (key: ${PRO?"pro":DEMO?"demo":"none"})`);
  let raw=[];
  for(const page of [1,2,3,4,5,6]){
    const rows=await cg(`/coins/markets?vs_currency=usd&category=solana-ecosystem&order=market_cap_desc&per_page=100&page=${page}&sparkline=true&price_change_percentage=24h,7d`);
    console.log(`markets page ${page}: ${rows.length} rows`); raw.push(...rows);
    await sleep(PRO?600:6000);
  }
  const seen=new Set();
  let coins=raw.filter(m=>!seen.has(m.id)&&seen.add(m.id))
    .filter(m=>m.current_price>0&&m.market_cap>0&&!EXCLUDE.has((m.symbol||"").toLowerCase())&&!/usd|dollar|treasury|yield|money market/i.test(m.name+" "+m.symbol))
    .filter(m=>m.market_cap<1_000_000_000&&m.market_cap>500_000) // long tail: skip giants & dust
    // 50 largest long-tail coins + 30 biggest 24h movers from the wider scan,
    // so the alert feed reflects the whole long tail, not just its top end.
    .filter((m,i,arr)=>i<50||[...arr].sort((a,b)=>Math.abs(b.price_change_percentage_24h_in_currency??0)-Math.abs(a.price_change_percentage_24h_in_currency??0)).slice(0,30).includes(m))
    .slice(0,80)
    .map(m=>{
      const spark=(m.sparkline_in_7d?.price||[]).filter((_,i,a)=>i%4===0||i===a.length-1);
      const volRatio=m.market_cap?m.total_volume/m.market_cap:null;
      return {id:m.id,symbol:(m.symbol||"").toUpperCase(),name:m.name,image:m.image,
        rank:m.market_cap_rank,price:m.current_price,market_cap:m.market_cap,
        volume_24h:m.total_volume,change_24h:pct(m.price_change_percentage_24h_in_currency??m.price_change_percentage_24h),
        change_7d:pct(m.price_change_percentage_7d_in_currency),
        high_24h:m.high_24h,low_24h:m.low_24h,ath_change_pct:pct(m.ath_change_percentage),
        volume_to_mcap:pct(volRatio),sparkline_7d:spark.map(v=>Number(v.toPrecision(6))),
        coingecko_url:`https://www.coingecko.com/en/coins/${m.id}`};
    });
  console.log(`kept ${coins.length} long-tail coins`);
  // 7-day price history for the biggest movers (detail-card verification series)
  const movers=[...coins].filter(c=>c.change_24h!=null).sort((a,b)=>Math.abs(b.change_24h)-Math.abs(a.change_24h));
  for(const c of movers.slice(0,8)){
    try{const ch=await cg(`/coins/${c.id}/market_chart?vs_currency=usd&days=7&interval=daily`);
      c.history_7d=(ch.prices||[]).map(([ts,p])=>({ts,price:p}));}
    catch(e){console.log(`history failed ${c.id}: ${e.message.slice(0,100)}`);c.history_7d=[];}
    await sleep(PRO?600:6000);
  }
  let trending=null,note=null;
  if(PRO||DEMO){
    try{const p=await cg("/onchain/networks/solana/trending_pools?include=base_token,quote_token,dex&page=1");
      trending=(p.data||[]).slice(0,10).map(x=>{const a=x.attributes||{};return{
        name:a.name,dex:x.relationships?.dex?.data?.id??null,
        price_usd:a.base_token_price_usd?Number(a.base_token_price_usd):null,
        volume_24h_usd:a.volume_usd?.h24?Number(a.volume_usd.h24):null,
        price_change_24h:a.price_change_percentage?.h24?Number(a.price_change_percentage.h24):null,
        url:`https://www.geckoterminal.com/solana/pools/${x.id}`};});
      console.log(`trending pools: ${trending.length}`);}
    catch(e){note="Trending pools unavailable with this API plan.";console.log("pools:",e.message.slice(0,120));}
  } else note="Trending pools need a CoinGecko API key.";
  const alerts=coins.filter(c=>Math.abs(c.change_24h??0)>=10)
    .sort((a,b)=>Math.abs(b.change_24h)-Math.abs(a.change_24h)).map(c=>c.id);
  const busy=coins.filter(c=>(c.volume_to_mcap??0)>=0.25)
    .sort((a,b)=>b.volume_to_mcap-a.volume_to_mcap).map(c=>c.id);
  const data={generated_at:now.toISOString(),
    generated_at_label:now.toLocaleString("en-US",{dateStyle:"medium",timeStyle:"short",timeZone:"UTC"})+" UTC",
    source:PRO?"CoinGecko Pro API (pro-api.coingecko.com/api/v3)":"CoinGecko API (api.coingecko.com/api/v3)",
    attribution:"Data: CoinGecko",
    method:"Solana-ecosystem category, stablecoins/wrapped assets and coins over $1B market cap excluded; the 50 largest remaining plus the 30 biggest 24h movers from a 600-coin scan of the category. 'Busy trading' = 24h volume at least 25% of market cap. 'Big mover' = price moved 10% or more in 24h.",
    coins,alert_ids:alerts,busy_ids:busy,trending_pools:trending,trending_pools_note:note};
  const out=join(dirname(fileURLToPath(import.meta.url)),"..","docs","data");
  mkdirSync(out,{recursive:true});writeFileSync(join(out,"data.json"),JSON.stringify(data,null,2));
  console.log(`wrote data.json: ${coins.length} coins, ${alerts.length} big movers, ${busy.length} busy`);
}
main().catch(e=>{console.error("FAILED:",e.message);process.exit(1);});
