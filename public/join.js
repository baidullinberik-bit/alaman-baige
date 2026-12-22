const socket=io();const $=id=>document.getElementById(id);const params=new URLSearchParams(location.search);const code=params.get('room');let gender='male',joined=false;
document.querySelectorAll('[data-gender]').forEach(b=>b.onclick=()=>{document.querySelectorAll('[data-gender]').forEach(x=>x.classList.remove('selected'));b.classList.add('selected');gender=b.dataset.gender;});
$('join').onclick=()=>{if(!code){$('error').textContent='QR код немесе бөлме коды жарамсыз.';return;}socket.emit('player:join',{code,name:$('name').value,gender});};
socket.on('join:error',m=>$('error').textContent=m);socket.on('joined',d=>{joined=true;$('setup').classList.add('hidden');$('controller').classList.remove('hidden');$('hello').textContent=`Қош келдіңіз, ${$('name').value||'шабандоз'}!`;});
socket.on('state',s=>{if(!joined)return;$('race-status').textContent=s.status==='lobby'?'Жарыстың басталуын күтіңіз…':s.status==='racing'?`ЖАРЫС БАСТАЛДЫ! Қалған уақыт: ${s.timeLeft} сек.`:`Жарыс аяқталды! Жеңімпаз: ${s.players[0]?.name||'—'}`;$('tap').style.opacity=s.status==='racing'?'1':'.55';});
$('tap').addEventListener('pointerdown',e=>{e.preventDefault();socket.emit('player:tap');});
