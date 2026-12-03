import fs from 'node:fs';
import vm from 'node:vm';
const html = fs.readFileSync('D:/deepseek harness工作区/临时工作/我的末日-嵇焕宸游戏/坦克大战/index.html', 'utf8');
const js = html.match(/<script>([\s\S]*?)<\/script>/)[1];
const noop = () => {};
const ctxStub = new Proxy({}, { get: (t, k) => (k in t ? t[k] : noop), set: (t, k, v) => (t[k] = v, true) });
// 每个 id 一个独立假元素：开局闸门 gate 默认显示，其余隐藏。
// 若 getElementById 恒返回同一个对象，gate 和 #shop 会共用 style.display，
// 出现「商店看着开着其实是闸门」这类假 FAIL / 假 PASS。
const els = {};
const mkEl = (id) => ({ id, style: { display: id === 'gate' ? 'flex' : 'none' }, innerHTML: '', textContent: '', dataset: {}, disabled: false, addEventListener: noop, setPointerCapture: noop, closest: () => null, getContext: () => ctxStub, getBoundingClientRect: () => ({ left: 0, top: 0, width: 1370, height: 920 }) });
const el = (id) => els[id] || (els[id] = mkEl(id));
const doc = { getElementById: el, hidden: false };
const canvas = el('cv');
const store = {};
const sandbox = {
  document: doc,
  addEventListener: noop,
  performance: { now: () => 0 },
  requestAnimationFrame: noop,
  innerWidth: 1370, innerHeight: 920,
  localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } },
  Image: class { set src(v) { this.complete = false; } },
  Audio: class { constructor() {} play() { return { catch: noop }; } set onended(v) {} set onerror(v) {} },
  console,
};
sandbox.window = sandbox;
vm.createContext(sandbox);
vm.createContext(sandbox);
// 开局闸门要点开始才开打：真机点是按钮，这里直接把 gate 收起来（等价于点「▶ 开始」）
const startGame = (n) => { T.newGame(n); el('gate').style.display = 'none'; };
vm.runInContext(js + ';globalThis.__T={get G(){return G},set G(v){G=v},gateOpen,pauseOpen,hideGate,showGate,get MAP(){return MAP},get FX(){return FX},get FY(){return FY},newGame,update,mkTank,breakBrick,hitBase,pickupItem,inputDir,fireBullet,mkBullet,rectHit,tankRect,doLaser,unlockWeapon,loadOwn,CFG,shopAct,renderShop,moveTank,fortifyBase,get LEVELS(){return LEVELS}};', sandbox);
const S = sandbox; const T = S.__T;
const ok = (name, cond) => { console.log((cond ? 'PASS ' : 'FAIL ') + name); if (!cond) process.exitCode = 1; };

startGame(1);
ok('初始3心', T.G.hearts === 3);
ok('第1关10辆', T.G.total === 10);
// 放一个敌人在玩家正上方，自动开火应打死
T.G.enemies.push(T.mkTank(T.G.player.x, T.G.player.y - 120, false, 0));
for (let i = 0; i < 240; i++) T.update(1 / 60);
ok('自动开火能打死敌人', T.G.killed >= 1);
ok('击杀加金币', T.G.coins >= 1);
// 砖墙 16 小块：打一发只掉 2 块（打中的那块＋一个相邻块）
startGame(1);
const cell = T.MAP[1][1];
T.breakBrick(cell, T.FX + 1 * 62 + 10, T.FY + 1 * 62 + 10);
ok('砖墙一发掉两小块', cell.q.filter(v => v).length === 14 && cell.t === 'B');
ok('打中的那块没了', cell.q[0] === 0);
T.breakBrick(cell, T.FX + 1 * 62 + 10, T.FY + 1 * 62 + 10);
T.breakBrick(cell, T.FX + 1 * 62 + 40, T.FY + 1 * 62 + 10);
T.breakBrick(cell, T.FX + 1 * 62 + 40, T.FY + 1 * 62 + 40);
T.breakBrick(cell, T.FX + 1 * 62 + 10, T.FY + 1 * 62 + 40);
// 剩下的 8 块挨块打掉，整格必须变成空地（坦克才过得去）
for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
  if (cell.q[r * 4 + c]) T.breakBrick(cell, T.FX + 1 * 62 + c * 15.5 + 7, T.FY + 1 * 62 + r * 15.5 + 7);
}
ok('16块打完变空地', cell.t === '.');
// 实心砖墙：子弹打上去一定吃掉小块并消失，不会"打过去却没反应"
startGame(1);
const solidCell = T.MAP[1][3];
T.G.bullets = [T.mkBullet(T.FX + 3 * 62 - 52, T.FY + 62 + 30, 1, T.G.player, 460, 1, {})];
T.G.enemies = []; T.G.player.inv = 99;
for (let i = 0; i < 20; i++) T.update(1 / 60);
// 基地挨打扣心而非立即终局
startGame(1);
T.hitBase();
ok('基地挨打扣1心仍 playable', T.G.hearts === 2 && T.G.state === 'play');
T.hitBase(); T.hitBase();
ok('3心扣完判负', T.G.state === 'lose');
// 道具：箱子解锁武器
startGame(1);
T.pickupItem({ k: 'crate', alive: true });
ok('箱子解锁一把付费武器', JSON.parse(store['moday_own']).sw.length >= 1);
// 通关判定
startGame(1);
T.G.killed = T.G.total; T.G.enemies = [];
T.update(1 / 60);
ok('全灭判胜', T.G.state === 'win');
// 拖动方向
startGame(1);
T.G.drag = { id: 1, x0: 600, y0: 600, x: 700, y: 600 };
ok('右划=向右', T.inputDir() === 1);
T.G.drag = { id: 1, x0: 600, y0: 600, x: 600, y: 500 };
ok('上划=向上', T.inputDir() === 0);
// 转弯整格对齐：错开10px 也能钻进单格宽竖直路（col4 row1~5 空）
startGame(1);
T.G.player.x = T.FX + 4 * 62 + 13; T.G.player.y = T.FY + 5 * 62 + 3; T.G.player.dir = 1;
T.G.drag = { id: 1, x0: 600, y0: 600, x: 600, y: 500 };
const y0 = T.G.player.y;
for (let i = 0; i < 30; i++) T.update(1 / 60);
ok('转弯对齐后能进单格路', T.G.player.y < y0 - 20);
// 贴墙开火：子弹出生在本格内，不埋进墙格
startGame(1);
T.G.player.x = T.FX + 4 * 62 + 3; T.G.player.y = T.FY + 12 * 62 + 3; T.G.player.dir = 1;
T.G.bullets = []; T.fireBullet(T.G.player);
ok('子弹出生在本格内', T.G.bullets.length === 1 && T.G.bullets[0].x < T.FX + 5 * 62);
// codex 复审发现1：道具缺 h 永远捡不到 → 现在碰身即捡
startGame(1);
T.G.items.push({ x: T.G.player.x, y: T.G.player.y, w: 48, h: 48, k: 'life', t: 0, alive: true });
T.update(1 / 60);
ok('道具碰身能捡到', T.G.hearts === 4);
// 实心砖墙：每发都必须打掉小块（修掉"子弹打过去没反应"的老毛病）
// 注意：T.MAP 的 getter 每次返回当下那个 MAP，砖格必须每轮现取，不能缓存成变量。
// 子弹从格内靠左处出生向右飞，撞击点必然落在这格里，不受自动开火和相邻格干扰。
startGame(1);
T.G.enemies = []; T.G.player.inv = 99; T.G.player.spd = 0;
const CX = 3, CY = 1;                    // 第1关 [行1][列3] 是砖（第1行是 .B.B.B.B.B.B.）
let bangs = 0;
for (let k = 0; k < 3; k++) {
  const n0 = T.MAP[CY][CX].q.filter(v => v).length;
  const qi = T.MAP[CY][CX].q.findIndex(v => v);
  const qx = T.FX + CX * 62 + (qi % 4) * 15.5 + 7;
  const qy = T.FY + CY * 62 + Math.floor(qi / 4) * 15.5 + 7;
  T.G.bullets = [T.mkBullet(qx, qy, 1, T.G.player, 460, 1, {})];
  for (let i = 0; i < 60 && T.G.bullets.length; i++) T.update(1 / 60);
  if (T.MAP[CY][CX].q.filter(v => v).length < n0) bangs++;
}
ok('连打三发每发都掉料', bangs === 3);
// 整格打空：每次都瞄准当前还在的小块中心，直到 16 块全空
for (let g = 0; g < 40 && T.MAP[CY][CX].t === 'B'; g++) {
  const qi = T.MAP[CY][CX].q.findIndex(v => v);
  if (qi < 0) break;
  const qx = T.FX + CX * 62 + (qi % 4) * 15.5 + 7;
  const qy = T.FY + CY * 62 + Math.floor(qi / 4) * 15.5 + 7;
  T.breakBrick(T.MAP[CY][CX], qx, qy);
}
ok('整格能被打空', T.MAP[CY][CX].t === '.');
// 打空后坦克能开过去：站在格子左边，向右开
T.G.player.spd = 140;   // 前面为了不让玩家乱动设成0了，这里要恢复
T.G.player.x = T.FX + (CX - 1) * 62 + 3;
T.G.player.y = T.FY + CY * 62 + 3;
T.G.enemies = [];
const px0 = T.G.player.x;
T.moveTank(T.G.player, 1, 0.5);
ok('整格打空后坦克能开过去', T.G.player.x > px0);
// codex 复审发现3：出生口被占不叠坦克
startGame(1);
T.G.hearts = 999;
for (let i = 0; i < 1200; i++) T.update(1 / 60);
const al = T.G.enemies.filter(e => e.alive);
let ov = 0;
for (let i = 0; i < al.length; i++) for (let j = i + 1; j < al.length; j++) if (T.rectHit(T.tankRect(al[i]), T.tankRect(al[j]))) ov++;
ok('敌人不重叠', ov === 0);
// codex#6：解锁武器不覆盖第1作存档的其它字段
store['moday_own'] = JSON.stringify({ sw: ['fast'], oc: { bomb: 2 }, up: { fast: 1 } });
T.unlockWeapon('ice');
const ow = JSON.parse(store['moday_own']);
ok('存档其它字段保留', ow.oc.bomb === 2 && ow.up.fast === 1 && ow.sw.includes('fast') && ow.sw.includes('ice'));
// codex#7：玩家子弹打基地不扣心
startGame(1);
T.G.bullets = [T.mkBullet(T.FX + 6 * 62 + 31, T.FY + 12 * 62 + 10, 2, T.G.player, 460, 1, {})];
for (let i = 0; i < 10; i++) T.update(1 / 60);
ok('自家子弹不打自家基地', T.G.hearts === 3);
// codex#10：激光同一敌人只挨一次（装甲4血→1血）
startGame(1);
const ze = T.mkTank(T.G.player.x, T.G.player.y - 124, false, 3); ze.inv = 0;
T.G.enemies.push(ze);
T.G.player.dir = 0; T.doLaser(T.G.player);
ok('激光单敌只命中一次', ze.hp === 1);
// codex#9：计时按秒（freeze 5s 走1s 剩4s）
startGame(1);
T.G.freeze = 5;
for (let i = 0; i < 60; i++) T.update(1 / 60);
ok('冻结按秒计时', Math.abs(T.G.freeze - 4) < 0.05);
ok('第2关12辆', T.CFG.enemiesPerLevel(2) === 12);
// 5关地图规格：13x13、出生点/玩家点空、基地在(12,6)
let mapOk=true;
for(let s=0;s<T.LEVELS.length;s++){const m=T.LEVELS[s];
  if(m.length!==13)mapOk=false;
  for(const r of m)if(r.length!==13)mapOk=false;
  if(m[0][0]!=='.'||m[0][6]!=='.'||m[0][12]!=='.')mapOk=false;
  if(m[12][4]!=='.'||m[12][6]!=='H')mapOk=false;}
ok('5关地图规格正确', T.LEVELS.length===5&&mapOk);
// 冰面加速25%
startGame(3);
T.G.player.x=T.FX+5*62+3;T.G.player.y=T.FY+3*62+3;T.G.player.dir=0;T.G.player.inv=0;
const ix=T.G.player.x;for(let i=0;i<30;i++)T.moveTank(T.G.player,0,1/60);
const iceD=T.G.player.x-ix;
startGame(1);
T.G.player.x=T.FX+4*62+3;T.G.player.y=T.FY+6*62+3;T.G.player.dir=1;
const nx0=T.G.player.x;for(let i=0;i<30;i++)T.moveTank(T.G.player,1,1/60);
ok('冰面比地面快25%', Math.abs((T.G.player.x-nx0)*1.25-iceD)<1);
// 武器库买+装备
store['moday_coin']='100';store['moday_own']=JSON.stringify({sw:[],oc:{},up:{}});startGame(1);
ok('买fast扣10金', T.shopAct('buy','fast')&&T.G.coins===90&&JSON.parse(store['moday_own']).sw.indexOf('fast')>=0);
// 武器库两段式：第一次只念名字，第二次才换上
ok('第一次点只念名字不换', T.shopAct('equip','fast') === false && T.G.weapon !== 'fast');
ok('第二次点才真的换上', T.shopAct('equip','fast') && T.G.weapon === 'fast' && store['moday_cur_tank'] === 'fast');
ok('钱不够买不了', (store['moday_coin']='5',T.G.coins=5,T.shopAct('buy','laser')===false));
// 二审回归：蹲出生口仍刷怪（换口）
startGame(1);T.G.player.x=T.FX+3;T.G.player.y=T.FY+3;T.G.player.dir=2;
for(let i=0;i<60*12;i++)T.update(1/60);
ok('蹲一个出生口仍刷怪', T.G.spawned>=3);
// 开商店全暂停（冻结计时不走）
startGame(1);T.G.freeze=5;S.document.getElementById('shop').style.display='block';
for(let i=0;i<60;i++)T.update(1/60);
ok('开商店冻结计时暂停', Math.abs(T.G.freeze-5)<0.001);
S.document.getElementById('shop').style.display='none';
// 第3关基地顶有砖
ok('第3关基地顶有砖', T.LEVELS[2][11][6]==='B');
// 铁锹到期恢复原tile（第3关顶排原是砖→恢复砖；用第1关验证环恢复）
startGame(1);T.fortifyBase(true);ok('加固变钢',T.MAP[11][6].t==='S');
T.fortifyBase(false);ok('到期恢复原样',T.MAP[11][6].t==='B');
// shopAct 幂等/校验
store['moday_coin']='100';store['moday_own']=JSON.stringify({sw:[],oc:{},up:{}});startGame(1);T.shopAct('buy','fast');
ok('重复买不扣费', T.shopAct('buy','fast')===false&&T.G.coins===90);
ok('没买不许装备', T.shopAct('equip','laser')===false);
ok('坏id拒绝', T.shopAct('equip','nope')===false);
// 重开新局关商店
S.document.getElementById('shop').style.display='block';startGame(1);
ok('重开自动关商店', S.document.getElementById('shop').style.display==='none');
// 第二颗星射速再提
store['moday_cur_tank']='bullet';startGame(1);T.G.starTier=2;T.G.player.cd=0;T.update(1/60);
ok('二星射速x0.5', Math.abs(T.G.player.cd-0.55*0.5)<0.02);
// ---- 开局闸门 + 暂停（焕宸爸爸：进去就突然开始不习惯） ----
T.newGame(1);
ok('进关先停在开始闸门', el('gate').style.display !== 'none' && T.gateOpen());
{
  const t0 = T.G.t;
  for (let i = 0; i < 120; i++) T.update(1 / 60);
  ok('没点开始战场不动', T.G.t === t0 && T.G.spawned === 0 && T.G.enemies.length === 0 && T.G.hearts === 3);
}
T.showGate('坦克大战', '第 1 关', '▶ 开始');   // 再摆一次闸门，确认没有残留的已开局状态
el('gate').style.display = 'none';
for (let i = 0; i < 120; i++) T.update(1 / 60);
ok('点开始后正常开打', T.G.t > 1.9 && T.G.spawned >= 1);
{
  el('pauseBox').style.display = 'block';
  const snap = { t: T.G.t, x: T.G.player.x, y: T.G.player.y, spawned: T.G.spawned, hearts: T.G.hearts };
  for (let i = 0; i < 180; i++) T.update(1 / 60);
  ok('暂停时战场完全停住', T.G.t === snap.t && T.G.spawned === snap.spawned && T.G.hearts === snap.hearts
    && T.G.player.x === snap.x && T.G.player.y === snap.y && T.pauseOpen());
  el('pauseBox').style.display = 'none';
  for (let i = 0; i < 60; i++) T.update(1 / 60);
  ok('继续后恢复推进', T.G.t > snap.t + 0.9);
}
ok('暂停面板默认是关的', !T.pauseOpen());
console.log('done');
