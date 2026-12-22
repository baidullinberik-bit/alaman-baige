const socket = io();
const $ = id => document.getElementById(id);
let code = null;
async function boot(){
  const r = await fetch('/api/new-room'); const data = await r.json(); code = data.code;
  $('qr').src = data.qr; $('room-code').textContent = code;
  socket.emit('host:join',{code}); render(data.state);
}
function render(s){
  $('count').textContent=s.players.length; $('timer').textContent=`${String(Math.floor(s.timeLeft/60)).padStart(2,'0')}:${String(s.timeLeft%60).padStart(2,'0')}`;
  $('start').disabled = !s.players.length || s.status!=='lobby';
  $('start').textContent=s.status==='racing'?'БӘЙГЕ ӨТІП ЖАТЫР':'ЖАРЫСТЫ БАСТАУ';
  $('camera-label').textContent=s.status==='lobby'?'БӘЙГЕ БАСТАЛУҒА ДАЙЫН':s.status==='racing'?'АЛДЫҢҒЫ ТОПҚА КАМЕРА':'МӘРЕГЕ ЖЕТТІК!';
  const sorted=s.players;
  $('players').innerHTML=sorted.length?sorted.slice(0,20).map((p,i)=>`<div class="player-row"><span class="place">${i+1}</span><span class="player-name">${p.gender==='female'?'👩':'👨'} ${escapeHtml(p.name)} · ${p.horse.name}</span><span class="progress">${p.progress}%</span></div>`).join(''):'<p class="empty">Қатысушылар QR код арқылы қосылады…</p>';
  if(s.status==='finished'){$('winner').classList.remove('hidden');$('winner').textContent=`🏆 ЖЕҢІМПАЗ: ${s.players[0]?.name||'—'} 🏆`;}else $('winner').classList.add('hidden');
}
function escapeHtml(v){return String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
socket.on('state',render);$('start').onclick=()=>socket.emit('host:start',{code});$('reset').onclick=()=>location.reload();boot();
