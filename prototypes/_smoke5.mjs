import fs from 'node:fs';
import vm from 'node:vm';
const P = 'D:/deepseek harness工作区/临时工作/我的末日-嵇焕宸游戏/prototypes/四种玩法-试玩.html';
const html = fs.readFileSync(P, 'utf8');
const a = html.indexOf('<script>') + 8, b = html.lastIndexOf('</script>');
const js = html.slice(a, b).replace(/requestAnimationFrame\(frame\);/g, '');
const noop = () => {};
const mkGrad = () => ({ addColorStop: noop });
const ctxStub = new Proxy({}, { get(t, k) { if (k === 'canvas') return { width: 1370, height: 920 }; if (k === 'createLinearGradient' || k === 'createRadialGradient') return mkGrad; if (k === 'measureText') return () => ({ width: 10 }); return noop; }, set() { return true; } });
const cvStub = { getContext: () => ctxStub, addEventListener: noop, setPointerCapture: noop, style: {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: 1, height: 1 }) };
const sandbox = { console, performance: { now: () => Date.now() }, requestAnimationFrame: noop, setTimeout: noop, document: { getElementById: () => cvStub, addEventListener: noop }, localStorage: { getItem: () => null, setItem: noop }, window: { addEventListener: noop, innerWidth: 1366, innerHeight: 900 } };
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(js, sandbox, { timeout: 5000 });

// T：把主角放到 (6,6)，鼠标点在右边第 3 格
vm.runInContext(`startGame('T'); T.hero.c=6; T.hero.r=6;`, sandbox);
const startC = vm.runInContext(`T.hero.c`, sandbox);
vm.runInContext(`SC.mouse={x:T.px+(6+3)*T_TILE+T_TILE/2,y:T.py+6*T_TILE+T_TILE/2,active:true,fresh:true}; for(let i=0;i<90;i++)stepGame(1/60);`, sandbox);
console.log('T 鼠标点右边第3格：起点 c=' + startC + ' → 现在', vm.runInContext(`JSON.stringify({c:T.hero.c,r:T.hero.r,keyDown:SC.keyDown})`, sandbox));

// T：点在身边 → 开炮
const bulletsBefore = vm.runInContext(`T.bul.length`, sandbox);
vm.runInContext(`SC.mouse={x:T.px+T.hero.c*T_TILE+T_TILE/2+100,y:T.py+T.hero.r*T_TILE+T_TILE/2,active:true,fresh:true}; for(let i=0;i<5;i++)stepGame(1/60);`, sandbox);
console.log('T 鼠标点身边：子弹', bulletsBefore, '→', vm.runInContext(`T.bul.length`, sandbox), '方向', vm.runInContext(`JSON.stringify(T.hero.dir)`, sandbox));

// T：敌人是不是僵尸造型（检查 T_draw 里调用了 drawZombieV）
console.log('T 敌人用僵尸造型:', vm.runInContext(`T_draw.toString().includes('drawZombieV')`, sandbox));
console.log('T 主角用方块人:', vm.runInContext(`T_draw.toString().includes('drawSoldier')`, sandbox));
console.log('B 主角用方块人:', vm.runInContext(`B_draw.toString().includes('drawSoldier')`, sandbox));
console.log('B 主角带棋盘偏移:', vm.runInContext(`B_draw.toString().includes('BB.mx+hx')`, sandbox));

// A：四只鸟打完应该输
vm.runInContext(`startGame('A');`, sandbox);
let shots = 0;
for (let k = 0; k < 6; k++) {
  vm.runInContext(`if(AA.birds.filter(x=>!x.flying).length||AA.left>0){A_down({x:AA.pad.x,y:AA.pad.y});A_move({x:AA.pad.x+200,y:AA.pad.y-160});A_up();}`, sandbox);
  vm.runInContext(`for(let i=0;i<400;i++)stepGame(1/60);`, sandbox);
  const st = vm.runInContext(`JSON.stringify({state:AA.state,left:AA.left,birds:AA.birds.length,score:AA.score})`, sandbox);
  console.log('A 第' + (k + 1) + '次发射后', st);
  if (vm.runInContext(`AA.state!=='run'`, sandbox)) break;
}