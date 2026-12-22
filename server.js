const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const QRCode = require('qrcode');
const crypto = require('crypto');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });
const PORT = process.env.PORT || 3000;
app.set('trust proxy', 1);
const rooms = new Map();
const HORSES = [
  { id: 'bay', name: 'Торы', color: '#9a542c', emoji: '🐎' },
  { id: 'black', name: 'Қара', color: '#26252a', emoji: '🐎' },
  { id: 'chestnut', name: 'Жирен', color: '#b75d2b', emoji: '🐎' },
  { id: 'white', name: 'Ақбоз', color: '#d7d4c9', emoji: '🐎' },
  { id: 'dun', name: 'Құла', color: '#b69a68', emoji: '🐎' },
  { id: 'darkbay', name: 'Күрең', color: '#63351f', emoji: '🐎' }
];
const makeCode = () => String(crypto.randomInt(1000, 10000));
const publicPlayer = p => ({ id: p.id, name: p.name, gender: p.gender, horse: p.horse, progress: Math.round(p.progress), taps: p.taps, place: p.place });
function getRoom(code) { return rooms.get(String(code)); }
function snapshot(room) {
  const players = [...room.players.values()].sort((a,b) => b.progress - a.progress);
  players.forEach((p,i) => p.place = i + 1);
  return { code: room.code, status: room.status, timeLeft: room.timeLeft, players: players.map(publicPlayer), horses: HORSES };
}
function broadcast(room) { io.to(room.code).emit('state', snapshot(room)); }
function startRace(room) {
  if (room.status === 'racing') return;
  room.status = 'racing'; room.timeLeft = 120; room.players.forEach(p => { p.progress = 0; p.taps = 0; });
  broadcast(room);
  room.timer = setInterval(() => {
    room.timeLeft -= 1;
    room.players.forEach(p => {
      // Gentle forward drift plus a short-lived boost from recent taps.
      const boost = Math.min(1.7, p.tapPower * 0.11);
      p.progress = Math.min(100, p.progress + 0.10 + boost);
      p.tapPower *= 0.82;
    });
    if (room.timeLeft <= 0 || [...room.players.values()].some(p => p.progress >= 100)) {
      room.status = 'finished'; clearInterval(room.timer);
      const winner = [...room.players.values()].sort((a,b) => b.progress-a.progress)[0];
      room.winner = winner ? winner.name : null;
    }
    broadcast(room);
  }, 1000);
}
app.use(express.static(path.join(__dirname, 'public')));
app.get('/join', (req, res) => res.sendFile(path.join(__dirname, 'public', 'join.html')));
app.get('/api/new-room', async (req,res) => {
  let code = makeCode(); while (rooms.has(code)) code = makeCode();
  const room = { code, status: 'lobby', timeLeft: 120, players: new Map(), timer: null, winner: null };
  rooms.set(code, room);
  const joinUrl = `${req.protocol}://${req.get('host')}/join?room=${code}`;
  const qr = await QRCode.toDataURL(joinUrl, { margin: 1, width: 280, color: { dark: '#17120b', light: '#ffffff' } });
  res.json({ code, joinUrl, qr, state: snapshot(room) });
});
app.get('/api/room/:code', (req,res) => { const room = getRoom(req.params.code); if (!room) return res.status(404).json({error:'Бөлме табылмады'}); res.json(snapshot(room)); });
app.get('/health', (req,res) => res.json({ok:true, app:'ALAMAN BAIGE'}));

io.on('connection', socket => {
  socket.on('host:join', ({code}) => { const room = getRoom(code); if (!room) return; socket.join(room.code); socket.emit('state', snapshot(room)); });
  socket.on('player:join', ({code, name, gender, horseId}) => {
    const room = getRoom(code); if (!room || room.status !== 'lobby') return socket.emit('join:error', 'Бұл бөлмеге қазір қосылу мүмкін емес.');
    const horse = HORSES[crypto.randomInt(0, HORSES.length)];
    const player = { id: socket.id, name: String(name || 'Қонақ').trim().slice(0,22) || 'Қонақ', gender: gender === 'female' ? 'female' : 'male', horse, progress: 0, taps: 0, tapPower: 0, place: room.players.size+1 };
    room.players.set(socket.id, player); socket.data.room = room.code; socket.join(room.code); socket.emit('joined', {id: socket.id, code: room.code}); broadcast(room);
  });
  socket.on('player:tap', () => { const room = getRoom(socket.data.room); if (!room || room.status !== 'racing') return; const p = room.players.get(socket.id); if (!p) return; p.taps += 1; p.tapPower = Math.min(15, p.tapPower + 1); });
  socket.on('host:start', ({code}) => { const room = getRoom(code); if (room && room.players.size) startRace(room); });
  socket.on('host:reset', ({code}) => { const room = getRoom(code); if (!room) return; if (room.timer) clearInterval(room.timer); room.status='lobby'; room.timeLeft=120; room.winner=null; room.players.clear(); broadcast(room); });
  socket.on('disconnect', () => { const room = getRoom(socket.data.room); if (room && room.status === 'lobby') { room.players.delete(socket.id); broadcast(room); } });
});
server.listen(PORT, () => console.log(`ALAMAN BAIGE running on ${PORT}`));
