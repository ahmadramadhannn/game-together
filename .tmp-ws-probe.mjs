import WebSocket from 'ws';
const ws = new WebSocket('ws://localhost:5199/ws');
const timer = setTimeout(() => { console.log('TIMEOUT'); process.exit(0); }, 6000);
ws.on('open', () => {
  console.log('OPEN via vite proxy');
  ws.send(JSON.stringify({ t: 'join', visitor: { name: 'Probe', look: {} } }));
});
ws.on('message', (raw) => {
  const msg = JSON.parse(String(raw));
  console.log('MSG', msg.t, msg.t === 'hello' ? { selfId: msg.selfId, people: msg.people.length } : '');
  if (msg.t === 'hello') { clearTimeout(timer); ws.close(); setTimeout(() => process.exit(0), 200); }
});
ws.on('error', (err) => { console.log('ERR', err.message); clearTimeout(timer); process.exit(1); });
ws.on('close', (code, reason) => { console.log('CLOSE', code, String(reason)); });
