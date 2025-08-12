// Friends‑inspired Snake: Vanilla JS, canvas-based.
// Features: obstacles, power-ups (coffee = grow & score), speed boosts, background music control
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
let grid = 16;
let snake = [{x:8*grid,y:8*grid}];
let dir = {x:1,y:0};
let food = {};
let obstacles = [];
let powerups = [];
let score = 0;
let speedLevel = 1;
let baseInterval = 140; // ms
let gameLoop = null;
let lives = 3;
let paused = false;
const bgm = document.getElementById('bgm');

function randCell(maxX, maxY){
  return {x: Math.floor(Math.random()*maxX)*grid, y: Math.floor(Math.random()*maxY)*grid};
}
function placeFood(){
  const cols = canvas.width / grid, rows = canvas.height / grid;
  do {
    food = randCell(cols, rows);
  } while(collidesWithSnake(food) || collidesArray(obstacles, food) || collidesArray(powerups, food));
}
function collidesWithSnake(pt){
  return snake.some(s => s.x===pt.x && s.y===pt.y);
}
function collidesArray(arr, pt){ return arr.some(a=>a.x===pt.x && a.y===pt.y); }
function spawnObstacles(n=5){
  obstacles = [];
  const cols = canvas.width / grid, rows = canvas.height / grid;
  while(obstacles.length < n){
    const c = randCell(cols, rows);
    if(!collidesWithSnake(c) && (c.x !== food.x || c.y !== food.y)) obstacles.push(c);
  }
}
function spawnPowerup(){
  const cols = canvas.width / grid, rows = canvas.height / grid;
  let p;
  do { p = randCell(cols, rows); } while(collidesWithSnake(p) || collidesArray(obstacles,p) || (p.x===food.x && p.y===food.y));
  // type: coffee (grow + score) or speed (temporary)
  p.type = Math.random() < 0.6 ? 'coffee' : 'speed';
  powerups.push(p);
  // auto remove after 10s
  setTimeout(()=>{ powerups = powerups.filter(pp => pp!==p); }, 10000);
}
function resetGame(){
  snake = [{x:8*grid,y:8*grid}];
  dir = {x:1,y:0};
  score = 0;
  speedLevel = 1;
  baseInterval = 140;
  lives = 3;
  powerups = [];
  placeFood();
  spawnObstacles(6);
  updateHUD();
  draw();
}
function updateHUD(){
  document.getElementById('score').textContent = score;
  document.getElementById('speed').textContent = speedLevel;
  document.getElementById('lives').textContent = lives;
}
function draw(){
  // background
  ctx.clearRect(0,0,canvas.width,canvas.height);
  // grid-ish dots
  for(let x=0;x<canvas.width;x+=grid*2){
    for(let y=0;y<canvas.height;y+=grid*2){
      ctx.fillStyle = (x+y) % (grid*4) ? '#f6f8fa' : '#eef2f6';
      ctx.fillRect(x,y,grid,grid);
    }
  }
  // obstacles
  obstacles.forEach(o=>{
    ctx.fillStyle = '#5b6b7a';
    ctx.fillRect(o.x+2,o.y+2,grid-4,grid-4);
    ctx.fillStyle = '#2b3948';
    ctx.fillRect(o.x+6,o.y+6,grid-12,grid-12);
  });
  // powerups
  powerups.forEach(p=>{
    if(p.type==='coffee'){
      // coffee cup
      ctx.fillStyle = '#b5651d';
      ctx.fillRect(p.x+4,p.y+6,grid-8,grid-10);
      ctx.fillStyle = '#fff';
      ctx.fillRect(p.x+8,p.y+2,grid-12,4);
    } else {
      // lightning for speed
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.moveTo(p.x+6,p.y+2);
      ctx.lineTo(p.x+grid-6,p.y+grid/2);
      ctx.lineTo(p.x+8,p.y+grid-2);
      ctx.fill();
    }
  });
  // food (bagel)
  ctx.fillStyle = '#e9c46a';
  ctx.beginPath();
  ctx.arc(food.x+grid/2, food.y+grid/2, grid/2-4, 0, Math.PI*2);
  ctx.fill();
  ctx.fillStyle = '#2b3948';
  ctx.beginPath();
  ctx.arc(food.x+grid/2, food.y+grid/2, grid/4-2, 0, Math.PI*2);
  ctx.fill();

  // snake
  for(let i=0;i<snake.length;i++){
    const s = snake[i];
    ctx.fillStyle = i===0 ? '#2b6cb0' : '#2b6cb045';
    ctx.fillRect(s.x+2,s.y+2,grid-4,grid-4);
  }
}

function gameTick(){
  if(paused) return;
  // move head
  const head = {x:snake[0].x + dir.x*grid, y:snake[0].y + dir.y*grid};
  // wrap edges
  head.x = (head.x + canvas.width) % canvas.width;
  head.y = (head.y + canvas.height) % canvas.height;
  // collision with self
  if(collidesWithSnake(head)) {
    lives -= 1;
    if(lives <= 0) {
      alert('Game over — score: ' + score);
      resetGame();
      return;
    } else {
      // lose tail
      snake = snake.slice(0, Math.max(1, Math.floor(snake.length/2)));
      updateHUD();
    }
  }
  // collision with obstacles
  if(collidesArray(obstacles, head)){
    lives -= 1;
    if(lives <= 0) { alert('Game over — score: ' + score); resetGame(); return; }
    // bounce back (reverse)
    dir.x *= -1; dir.y *= -1;
    snake = snake.slice(0, Math.max(1, Math.floor(snake.length/2)));
    updateHUD();
  }
  snake.unshift(head);

  // eat food
  if(head.x===food.x && head.y===food.y){
    score += 10 * speedLevel;
    // grow by keeping tail (no pop)
    placeFood();
    // sometimes spawn powerup
    if(Math.random() < 0.35) spawnPowerup();
  } else {
    // normal move
    snake.pop();
  }

  // powerup pickup
  powerups.forEach((p, idx)=>{
    if(head.x===p.x && head.y===p.y){
      if(p.type==='coffee'){
        score += 25;
        // grow 3
        for(let i=0;i<3;i++) snake.push({...snake[snake.length-1]});
      } else {
        // speed boost
        speedLevel = Math.min(5, speedLevel + 1);
        // temporary faster interval
        clearInterval(gameLoop);
        startLoop();
        setTimeout(()=>{ speedLevel = Math.max(1, speedLevel-1); clearInterval(gameLoop); startLoop(); updateHUD(); }, 6000);
      }
      powerups.splice(idx,1);
    }
  });

  updateHUD();
  draw();
}

function startLoop(){
  const interval = Math.max(40, baseInterval - (speedLevel-1)*20);
  gameLoop = setInterval(gameTick, interval);
}

document.addEventListener('keydown', e=>{
  if(e.key === 'ArrowUp' && dir.y===0){ dir={x:0,y:-1}; }
  if(e.key === 'ArrowDown' && dir.y===0){ dir={x:0,y:1}; }
  if(e.key === 'ArrowLeft' && dir.x===0){ dir={x:-1,y:0}; }
  if(e.key === 'ArrowRight' && dir.x===0){ dir={x:1,y:0}; }
  if(e.key === ' '){ paused = !paused; bgm[paused?'pause':'play'](); }
});

document.getElementById('startBtn').addEventListener('click', ()=>{
  paused = false; bgm.play(); clearInterval(gameLoop); startLoop();
});
document.getElementById('pauseBtn').addEventListener('click', ()=>{
  paused = true; bgm.pause();
});
document.getElementById('resetBtn').addEventListener('click', ()=>{
  paused = true; bgm.pause(); resetGame();
});

window.addEventListener('resize', ()=>{ /* keep canvas intrinsic size; CSS scales */ });

/* initial setup */
placeFood();
spawnObstacles(6);
updateHUD();
draw();
