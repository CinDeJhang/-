// Original soundtrack: CC0 1.0, https://creativecommons.org/publicdomain/zero/1.0/
// No third-party recordings or samples. Full declaration: MUSIC_LICENSE.md.
const TEMPO=100,BEAT=60/TEMPO,BARS=16,DURATION=BARS*4*BEAT;
const chords=[[60,64,67,71],[57,60,64,67],[53,57,60,64],[55,59,62,67]];
const melody=[
 [76,79,83,79,74,76,71,74],[72,76,79,76,71,72,67,71],
 [69,72,76,79,76,72,69,67],[71,74,79,74,76,74,71,67],
 [79,76,74,71,74,76,79,83],[76,72,71,67,71,72,76,79],
 [72,69,67,64,67,69,72,76],[74,71,67,62,67,71,74,79],
 [83,79,76,74,76,79,76,71],[79,76,72,71,72,76,72,67],
 [76,72,69,67,69,72,76,72],[79,74,71,67,71,74,76,74],
 [76,74,71,67,71,74,76,79],[72,71,67,64,67,71,72,76],
 [69,72,76,72,67,69,72,76],[71,74,79,74,71,67,62,67]
];
const hz=note=>440*2**((note-69)/12);
async function renderTrack(OfflineContext){
 const offline=new OfflineContext(1,Math.ceil(DURATION*22050),22050);
 const filter=offline.createBiquadFilter();filter.type='lowpass';filter.frequency.value=2400;filter.Q.value=.5;filter.connect(offline.destination);
 function note(pitch,start,length,level,type='sine'){
  const oscillator=offline.createOscillator(),gain=offline.createGain();oscillator.type=type;oscillator.frequency.value=hz(pitch);
  gain.gain.setValueAtTime(0,start);gain.gain.linearRampToValueAtTime(level,start+.018);gain.gain.exponentialRampToValueAtTime(Math.max(.0001,level*.25),start+length*.45);gain.gain.linearRampToValueAtTime(0,start+length);
  oscillator.connect(gain);gain.connect(filter);oscillator.start(start);oscillator.stop(start+length+.01);
 }
 for(let bar=0;bar<BARS;bar++){
  const start=bar*4*BEAT,chord=chords[bar%4];
  // Warm sustained harmony, a gentle bass pulse, and a soft bell melody.
  chord.slice(0,3).forEach(pitch=>note(pitch,start,4*BEAT-.015,.026,'triangle'));
  for(let beat=0;beat<4;beat++)note(chord[beat%2?2:0]-24,start+beat*BEAT,BEAT*.82,.07);
  melody[bar].forEach((pitch,index)=>{const t=start+index*BEAT/2;note(pitch,t,BEAT*.46,.085);note(pitch+12,t,BEAT*.32,.012)});
 }
 return offline.startRendering();
}
export function startBackgroundMusic({ready=()=>true}={}){
 const Context=window.AudioContext||window.webkitAudioContext,OfflineContext=window.OfflineAudioContext||window.webkitOfflineAudioContext;
 let enabled=true,volume=.22,context,gain,source,trackPromise,starting=false;
 try{enabled=localStorage.getItem('dajia-music-enabled')!=='false';const stored=localStorage.getItem('dajia-music-volume');if(stored!==null&&Number.isFinite(Number(stored)))volume=Math.max(0,Math.min(1,Number(stored)))}catch{}
 for(const dialog of document.querySelectorAll('dialog')){
  const toggle=document.createElement('button');toggle.type='button';toggle.className='music-toggle quiet';
  const head=dialog.querySelector('.course-menu')||dialog.querySelector('.lesson-head');
  if(head)head.append(toggle);else if(dialog.id==='character-modal')dialog.querySelector('.privacy').before(toggle);else dialog.querySelector('.primary')?.before(toggle);
 }
 const buttons=[...document.querySelectorAll('.music-toggle')],slider=document.querySelector('#music-volume'),label=document.querySelector('#music-volume-label');
 function sync(waiting=false){for(const button of buttons){button.textContent=!Context||!OfflineContext?'音樂暫不支援':waiting?'♫ 點擊播放音樂':enabled?'♫ 音樂：開':'♫ 音樂：關';button.disabled=!Context||!OfflineContext;button.setAttribute('aria-pressed',String(enabled));button.setAttribute('aria-label',enabled?'關閉背景音樂':'開啟背景音樂')}if(slider){slider.value=Math.round(volume*100);slider.disabled=!Context||!OfflineContext}if(label)label.textContent=`音量 ${Math.round(volume*100)}%`}
 async function start(){
  if(!enabled||!ready()||document.hidden||!Context||!OfflineContext)return;
  try{
   if(!context){context=new Context();gain=context.createGain();gain.gain.value=volume;gain.connect(context.destination)}
   // Resume synchronously during a user gesture, before awaiting the offline render.
   const resumed=context.resume().catch(()=>false);
   if(!source&&!starting){starting=true;try{trackPromise??=renderTrack(OfflineContext);const buffer=await trackPromise;if(enabled&&!document.hidden){source=context.createBufferSource();source.buffer=buffer;source.loop=true;source.connect(gain);source.start()}}finally{starting=false}}
   await resumed;if(!enabled||document.hidden)await context.suspend();sync(enabled&&context.state!=='running');
  }catch{trackPromise=undefined;sync(true)}
 }
 function store(){try{localStorage.setItem('dajia-music-enabled',String(enabled));localStorage.setItem('dajia-music-volume',String(volume))}catch{}}
 buttons.forEach(button=>button.addEventListener('click',()=>{enabled=!enabled;store();sync();if(enabled)void start();else if(context)void context.suspend().catch(()=>{})}));
 slider?.addEventListener('input',()=>{volume=Number(slider.value)/100;if(gain)gain.gain.setTargetAtTime(volume,context.currentTime,.04);store();sync()});
 document.addEventListener('pointerdown',()=>{if(context?.state!=='running')void start()},{passive:true});
 document.addEventListener('keydown',()=>{if(context?.state!=='running')void start()});
 document.addEventListener('visibilitychange',()=>{if(document.hidden){if(context)void context.suspend().catch(()=>{})}else void start()});
 sync();return {start};
}
