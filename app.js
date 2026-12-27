const $ = id => document.getElementById(id);
const canvas = $('stage'), g = canvas.getContext('2d'), audio = $('audio');
const W = 1280, H = 720, rand = (a, b) => a + Math.random() * (b - a);

const snow = Array.from({ length: 260 }, () => ({ x: rand(0, W), y: rand(0, H), r: rand(1, 4) }));
const stars = Array.from({ length: 90 }, () => ({ x: rand(0, W), y: rand(0, 330), p: rand(0, 6) }));
const city = [];
for (let x = 0; x < W; ) {
  const w = rand(70, 140);
  city.push({ x, w, h: rand(120, 300), seed: Math.floor(rand(0, 99)) });
  x += w + 6;
}
let sparks = [], lines = [], times = [], syncing = false;
let ctx, analyser, output, data, recorder, average = 0, lastBurst = 0;

function setupAudio() {
  if (ctx) return ctx.resume();
  ctx = new AudioContext();
  analyser = ctx.createAnalyser();
  analyser.fftSize = 256;
  data = new Uint8Array(analyser.frequencyBinCount);
  const source = ctx.createMediaElementSource(audio);
  output = ctx.createMediaStreamDestination();
  source.connect(analyser);
  analyser.connect(ctx.destination);
  analyser.connect(output);
}

function band(from, to) {
  if (!analyser) return 0;
  let sum = 0;
  for (let i = from; i < to; i++) sum += data[i];
  return sum / (to - from) / 255;
}

function circle(x, y, r, color, glow = 0) {
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fillStyle = color;
  g.shadowColor = color;
  g.shadowBlur = glow;
  g.fill();
  g.shadowBlur = 0;
}

function sky(t, bass, high) {
  const fill = g.createLinearGradient(0, 0, 0, H);
  fill.addColorStop(0, '#070b24');
  fill.addColorStop(1, `hsl(${255 + bass * 80}, 55%, ${18 + bass * 18}%)`);
  g.fillStyle = fill;
  g.fillRect(0, 0, W, H);
  stars.forEach(s => circle(s.x, s.y, 1 + high * 2 + Math.sin(t * 2 + s.p) * .5, '#fff'));
  circle(1080, 130, 55 + bass * 14, '#fdf1c7', 40 + bass * 60);
}

function skyline(mid) {
  city.forEach(b => {
    const top = H - b.h;
    g.fillStyle = '#111739';
    g.fillRect(b.x, top, b.w, b.h);
    g.fillStyle = '#f4f7ff';
    g.fillRect(b.x, top, b.w, 7);
    for (let y = top + 24, row = 0; y < H - 60; y += 34, row++)
      for (let x = b.x + 12, col = 0; x < b.x + b.w - 18; x += 28, col++) {
        const lit = ((b.seed + row * 7 + col * 13) % 10) / 10 < .2 + mid;
        g.fillStyle = lit ? '#ffc862' : '#252d5c';
        g.fillRect(x, y, 13, 18);
      }
  });
}

function lights(t) {
  const colors = ['#ff4d5e', '#ffd166', '#4ade80', '#60a5fa', '#e879f9'];
  g.beginPath();
  for (let x = 0; x <= W; x += 10) g.lineTo(x, 28 + Math.abs(Math.sin(x / 130)) * 45);
  g.strokeStyle = '#2f6b4f';
  g.lineWidth = 3;
  g.stroke();
  for (let i = 0; i < 32; i++) {
    const x = 20 + i * 40, level = band(i * 2, i * 2 + 2) || .3 + .2 * Math.sin(t * 2 + i);
    circle(x, 40 + Math.abs(Math.sin(x / 130)) * 45, 7 + level * 7, colors[i % 5], level * 45);
  }
}

function phone(t, bass) {
  const ringing = t % 4 < 1.6;
  g.save();
  g.translate(150, 610);
  g.rotate(ringing ? Math.sin(t * 40) * (.05 + bass * .1) : 0);
  g.fillStyle = '#c92a3e';
  g.beginPath();
  g.roundRect(-70, -20, 140, 80, 24);
  g.fill();
  g.strokeStyle = '#e8495c';
  g.lineWidth = 24;
  g.lineCap = 'round';
  g.beginPath();
  g.arc(0, 15, 80, Math.PI * 1.2, Math.PI * 1.8);
  g.stroke();
  circle(0, 20, 24, '#fdf1c7');
  g.restore();
  if (ringing) {
    g.strokeStyle = '#fff8';
    g.lineWidth = 3;
    [110, 130].forEach(r => {
      g.beginPath();
      g.arc(150, 610, r, Math.PI * 1.3, Math.PI * 1.7);
      g.stroke();
    });
  }
}

function weather(t, bass) {
  snow.forEach(f => {
    f.y += f.r * (.4 + bass * 3);
    f.x += Math.sin(t + f.r * 5) * (.4 + bass * 2);
    if (f.y > H) { f.y = -5; f.x = rand(0, W); }
    circle(f.x, f.y, f.r, '#ffffffcc');
  });
  if (bass > average * 1.3 && bass > .5 && t - lastBurst > .6) {
    lastBurst = t;
    const x = rand(200, 1000), y = rand(150, 300), color = `hsl(${rand(0, 360)},90%,70%)`;
    for (let i = 0; i < 40; i++)
      sparks.push({ x, y, vx: Math.cos(i) * rand(1, 5), vy: Math.sin(i) * rand(1, 5), life: 1, color });
  }
  average = average * .95 + bass * .05;
  sparks = sparks.filter(s => s.life > 0);
  sparks.forEach(s => {
    s.x += s.vx; s.y += s.vy; s.vy += .05; s.life -= .015;
    g.globalAlpha = Math.max(s.life, 0);
    circle(s.x, s.y, 3, s.color, 12);
    g.globalAlpha = 1;
  });
}

function words(bass) {
  g.textAlign = 'center';
  g.fillStyle = '#fff';
  g.shadowColor = '#000';
  g.shadowBlur = 14;
  let i = -1;
  times.forEach((time, n) => { if (audio.currentTime >= time) i = n; });
  if (i < 0) {
    g.font = '76px "DM Serif Display", serif';
    g.fillText('Merry Christmas, Please Don’t Call', W / 2, 250);
    g.font = '42px Caveat, cursive';
    g.fillText('Bleachers', W / 2, 320);
  } else {
    const age = Math.min((audio.currentTime - times[i]) * 2.5, 1);
    g.globalAlpha = age;
    g.font = `${68 + bass * 14}px Caveat, cursive`;
    g.fillText(lines[i] || '', W / 2, 300 - age * 30, W - 100);
    g.globalAlpha = .4;
    g.font = '36px Caveat, cursive';
    g.fillText(lines[i + 1] || '', W / 2, 350, W - 100);
    g.globalAlpha = 1;
  }
  g.shadowBlur = 0;
}

function draw(ms) {
  const t = ms / 1000;
  if (analyser) analyser.getByteFrequencyData(data);
  const bass = band(0, 8), mid = band(8, 40), high = band(40, 100);
  sky(t, bass, high);
  skyline(mid);
  lights(t);
  phone(t, bass);
  weather(t, bass);
  words(bass);
  requestAnimationFrame(draw);
}
requestAnimationFrame(draw);

$('song').onchange = e => {
  const file = e.target.files[0];
  if (file) audio.src = URL.createObjectURL(file);
};
audio.onplay = setupAudio;

$('sync').onclick = e => {
  lines = $('lyrics').value.split('\n').map(s => s.trim()).filter(Boolean);
  if (!audio.src || !lines.length) return $('status').textContent = 'Add a song and lyrics first.';
  times = [];
  syncing = true;
  audio.currentTime = 0;
  audio.play();
  e.target.blur();
  $('status').textContent = 'Press Space as each line begins.';
};

document.addEventListener('keydown', e => {
  if (!syncing || e.code !== 'Space') return;
  e.preventDefault();
  if (e.repeat) return;
  times.push(audio.currentTime);
  if (times.length === lines.length) {
    syncing = false;
    $('status').textContent = 'Timed. Replay the song to watch, or record it.';
  }
});

$('record').onclick = e => {
  if (recorder?.state === 'recording') return recorder.stop();
  if (!audio.src) return $('status').textContent = 'Add a song first.';
  setupAudio();
  const stream = new MediaStream([...canvas.captureStream(30).getTracks(), ...output.stream.getTracks()]);
  const chunks = [];
  recorder = new MediaRecorder(stream);
  recorder.ondataavailable = ev => chunks.push(ev.data);
  recorder.onstop = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(chunks, { type: recorder.mimeType }));
    a.download = 'winter-video.' + (recorder.mimeType.includes('mp4') ? 'mp4' : 'webm');
    a.click();
    e.target.textContent = 'Record video';
  };
  audio.currentTime = 0;
  audio.play();
  recorder.start();
  e.target.textContent = 'Stop and save';
};
audio.onended = () => { if (recorder?.state === 'recording') recorder.stop(); };

$('full').onclick = () => canvas.requestFullscreen();
