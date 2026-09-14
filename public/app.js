import {STATIONS, observation, temperature, windText, isStale} from './weather.js';
const local = new Intl.DateTimeFormat('en-US',{timeZone:'America/Chicago',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false});
const utc = new Intl.DateTimeFormat('en-GB',{timeZone:'UTC',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false});
const observedTime = new Intl.DateTimeFormat('en-US',{timeZone:'America/Chicago',month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'});
function tick(){const now=new Date();document.querySelector('#local-clock').textContent=local.format(now);document.querySelector('#utc-clock').textContent=utc.format(now)+' Z';}
tick();setInterval(tick,1000);
let unit='F', busy=false;
try { unit=localStorage.getItem('n7vwl-unit')==='C'?'C':'F'; } catch {}
const readings=new Map(), errors=new Set();
function render(){
  document.querySelector('#units').textContent=unit==='F'?'°F / °C':'°C / °F';
  document.querySelector('#units').setAttribute('aria-label',`Switch weather to ${unit==='F'?'Celsius':'Fahrenheit'}`);
  for(const station of STATIONS){
    const card=document.querySelector(`[data-station="${station}"]`), o=readings.get(station);
    if(!o){card.querySelector('.weather-temp').textContent='—';card.querySelector('.weather-desc').textContent=errors.has(station)?'Observation temporarily unavailable':'Loading latest observation…';card.querySelector('.weather-time').textContent=`NWS · ${station} · ${errors.has(station)?'Try refresh or visit weather.gov':'Awaiting observation'}`;continue;}
    const stale=isStale(o);card.classList.toggle('stale',stale||errors.has(station));
    const temp=card.querySelector('.weather-temp');temp.textContent=temperature(o.c,unit);const suffix=document.createElement('span');suffix.textContent='°'+unit;temp.append(suffix);
    card.querySelector('.weather-desc').textContent=o.description;
    const details=card.querySelectorAll('.weather-details b');details[0].textContent=windText(o,unit);details[1].textContent=o.humidity===null?'—':Math.round(o.humidity)+'%';
    card.querySelector('.weather-time').textContent=`NWS · ${station} · ${observedTime.format(new Date(o.timestamp))}${stale?' · Delayed observation':''}${errors.has(station)?' · Refresh unavailable':''}`;
  }
}
async function refresh(){
  if(busy)return;busy=true;errors.clear();const button=document.querySelector('#refresh'), status=document.querySelector('#weather-state');button.disabled=true;status.textContent='Updating observations';
  await Promise.all(STATIONS.map(async station=>{try{const response=await fetch(`https://api.weather.gov/stations/${station}/observations/latest`,{headers:{Accept:'application/geo+json'},signal:AbortSignal.timeout(12000)});if(!response.ok)throw new Error('Weather unavailable');readings.set(station,observation(await response.json(),station));}catch{errors.add(station);}}));
  render();status.textContent=errors.size===3?'Weather connection unavailable':errors.size?'Some observations unavailable':[...readings.values()].some(o=>isStale(o))?'Some observations delayed':'Latest NWS observations';button.disabled=false;busy=false;
}
document.querySelector('#units').addEventListener('click',()=>{unit=unit==='F'?'C':'F';try{localStorage.setItem('n7vwl-unit',unit);}catch{}render();});
document.querySelector('#refresh').addEventListener('click',refresh);
render();refresh();setInterval(()=>{if(!document.hidden)refresh();else render();},600000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden){tick();render();}});
