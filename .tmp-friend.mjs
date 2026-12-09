import WebSocket from 'ws';
const look = {
  skin: 7, hairStyle: 'curly', hairColor: 8, hat: 'crown', hatColor: 4,
  outfit: 'dress', outfitColor: 5, shoes: 'maryjanes', shoeColor: 1, accessory: 'balloonBlue'
};
const ws = new WebSocket('ws://localhost:8787/ws');
ws.on('open', () => ws.send(JSON.stringify({ t: 'join', visitor: { name: 'Maple', look } })));
ws.on('message', (raw) => {
  const msg = JSON.parse(String(raw));
  if (msg.t === 'hello') {
    setTimeout(() => ws.send(JSON.stringify({ t: 'move', x: 1300, y: 1640, dir: 'up', moving: true })), 200);
    setTimeout(() => ws.send(JSON.stringify({ t: 'move', x: 1300, y: 1560, dir: 'up', moving: true })), 500);
    setTimeout(() => ws.send(JSON.stringify({ t: 'move', x: 1300, y: 1480, dir: 'up', moving: true })), 800);
    setTimeout(() => ws.send(JSON.stringify({ t: 'move', x: 1300, y: 1460, dir: 'left', moving: false })), 1100);
    setTimeout(() => ws.send(JSON.stringify({ t: 'chat', text: 'hi Ginger! this park is lovely 🌷' })), 1500);
    setTimeout(() => ws.send(JSON.stringify({ t: 'emote', emote: 'wave' })), 1900);
  }
});
setTimeout(() => { ws.close(); process.exit(0); }, 9000);
