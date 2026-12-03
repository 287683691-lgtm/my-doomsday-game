import fs from 'node:fs';
import vm from 'node:vm';
const html = fs.readFileSync('D:/deepseek harness工作区/临时工作/我的末日-嵇焕宸游戏/坦克大战/index.html', 'utf8');
const js = html.match(/<script>([\s\S]*?)<\/script>/)[1];
const noop = () => {};
const ctxStub = new Proxy({}, { get: (t, k) => (k in t ? t[k] : noop), set: (t, k, v) => (t[k] = v, true) });
const canvas = { getContext: () => ctxStub, addEventListener: noop, getBoundingClientRect: () => ({ left: 0, top: 0, width: 1370, height: 920 }), style: {display:'none'}, setPointerCapture: noop };
const store = {};
const sandbox = {
  document: { getElementById: () => canvas },
  addEventListener: noop,
  performance: { now: () => 0 },
  requestAnimationFrame: noop,
  innerWidth: 1370, innerHeight: 920,
  localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } },
  Image: class { set src(v) { this.complete = false; } },
  console,
};
sandbox.window = sandbox;
vm.createContext(sandbox);
vm.runInContext(js + ';globalThis.__T={get G(){return G},set G(v){G=v},get MAP(){return MAP},get FX(){return FX},get FY(){return FY},newGame,update,mkTank,breakBrick,hitBase,pickupItem,inputDir,fireBullet,mkBullet,rectHit,tankRect,doLaser,unlockWeapon,loadOwn,CFG,shopAct,renderShop,moveTank,fortifyBase,get LEVELS(){return LEVELS}};', sandbox);
const S = sandbox; const T = S.__T;
const ok = (name, cond) => { console.log((cond ? 'PASS ' : 'FAIL ') + name); if (!cond) process.exitCode = 1; };

T.newGame(1);
ok('初始3心', T.G.hearts === 3);
ok('第1关10辆', T.G.total === 10);
// 放一个敌人在玩家正上方，自动开火应打死
T.G.enemies.push(T.mkTank(T.G.player.x, T.G.player.y - 120, false, 0));
for (let i = 0; i < 240; i++) T.update(1 / 60);
ok('自动开火能打死敌人', T.G.killed >= 1);
ok('击杀加金币', T.G.coins >= 1);
// 砖墙四小块：打一发只掉一块
T.newGame(1);
const cell = T.MAP[1][1];
T.breakBrick(cell, T.FX + 1 * 62 + 10, T.FY + 1 * 62 + 10);
ok('砖墙一次掉一小块', cell.q.filter(v => v).length === 3 && cell.t === 'B');
T.breakBrick(cell, T.FX + 1 * 62 + 10, T.FY + 1 * 62 + 10);
T.breakBrick(cell, T.FX + 1 * 62 + 40, T.FY + 1 * 62 + 10);
T.breakBrick(cell, T.FX + 1 * 62 + 40, T.FY + 1 * 62 + 40);
T.breakBrick(cell, T.FX + 1 * 62 + 10, T.FY + 1 * 62 + 40);
ok('四块打完变空地', cell.t === '.');
// 基地挨打扣心而非立即终局
T.newGame(1);
T.hitBase();
ok('基地挨打扣1心仍 playable', T.G.hearts === 2 && T.G.state === 'play');
T.hitBase(); T.hitBase();
ok('3心扣完判负', T.G.state === 'lose');
// 道具：箱子解锁武器
T.newGame(1);
T.pickupItem({ k: 'crate', alive: true });
ok('箱子解锁一把付费武器', JSON.parse(store['moday_own']).sw.length >= 1);
// 通关判定
T.newGame(1);
T.G.killed = T.G.total; T.G.enemies = [];
T.update(1 / 60);
ok('全灭判胜', T.G.state === 'win');
// 拖动方向
T.newGame(1);
T.G.drag = { id: 1, x0: 600, y0: 600, x: 700, y: 600 };
ok('右划=向右', T.inputDir() === 1);
T.G.drag = { id: 1, x0: 600, y0: 600, x: 600, y: 500 };
ok('上划=向上', T.inputDir() === 0);
// 转弯整格对齐：错开10px 也能钻进单格宽竖直路（col4 row1~5 空）
T.newGame(1);
T.G.player.x = T.FX + 4 * 62 + 13; T.G.player.y = T.FY + 5 * 62 + 3; T.G.player.dir = 1;
T.G.drag = { id: 1, x0: 600, y0: 600, x: 600, y: 500 };
const y0 = T.G.player.y;
for (let i = 0; i < 30; i++) T.update(1 / 60);
ok('转弯对齐后能进单格路', T.G.player.y < y0 - 20);
// 贴墙开火：子弹出生在本格内，不埋进墙格
T.newGame(1);
T.G.player.x = T.FX + 4 * 62 + 3; T.G.player.y = T.FY + 12 * 62 + 3; T.G.player.dir = 1;
T.G.bullets = []; T.fireBullet(T.G.player);
ok('子弹出生在本格内', T.G.bullets.length === 1 && T.G.bullets[0].x < T.FX + 5 * 62);
// codex 复审发现1：道具缺 h 永远捡不到 → 现在碰身即捡
T.newGame(1);
T.G.items.push({ x: T.G.player.x, y: T.G.player.y, w: 48, h: 48, k: 'life', t: 0, alive: true });
T.update(1 / 60);
ok('道具碰身能捡到', T.G.hearts === 4);
// codex 复审发现2：已破缺口子弹应穿过而非消失
T.newGame(1);
const bc = T.MAP[1][1];
T.breakBrick(bc, T.FX + 62 + 10, T.FY + 62 + 40);
ok('重复打已破小块返回false', T.breakBrick(bc, T.FX + 62 + 10, T.FY + 62 + 40) === false);
T.G.bullets = [T.mkBullet(T.FX + 62 - 20, T.FY + 62 + 40, 1, T.G.player, 460, 1, {})];
for (let i = 0; i < 30; i++) T.update(1 / 60);
ok('第二发打掉同侧另一半', bc.q[3] === 0);
T.G.bullets = [T.mkBullet(T.FX + 62 - 20, T.FY + 62 + 40, 1, T.G.player, 460, 1, {})];
for (let i = 0; i < 30; i++) T.update(1 / 60);
ok('下半边清空后子弹穿过', T.G.bullets.length === 1 && T.G.bullets[0].x > T.FX + 2 * 62);
// codex 复审发现3：出生口被占不叠坦克
T.newGame(1);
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
T.newGame(1);
T.G.bullets = [T.mkBullet(T.FX + 6 * 62 + 31, T.FY + 12 * 62 + 10, 2, T.G.player, 460, 1, {})];
for (let i = 0; i < 10; i++) T.update(1 / 60);
ok('自家子弹不打自家基地', T.G.hearts === 3);
// codex#10：激光同一敌人只挨一次（装甲4血→1血）
T.newGame(1);
const ze = T.mkTank(T.G.player.x, T.G.player.y - 124, false, 3); ze.inv = 0;
T.G.enemies.push(ze);
T.G.player.dir = 0; T.doLaser(T.G.player);
ok('激光单敌只命中一次', ze.hp === 1);
// codex#9：计时按秒（freeze 5s 走1s 剩4s）
T.newGame(1);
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
T.newGame(3);
T.G.player.x=T.FX+5*62+3;T.G.player.y=T.FY+3*62+3;T.G.player.dir=0;T.G.player.inv=0;
const ix=T.G.player.x;for(let i=0;i<30;i++)T.moveTank(T.G.player,0,1/60);
const iceD=T.G.player.x-ix;
T.newGame(1);
T.G.player.x=T.FX+4*62+3;T.G.player.y=T.FY+6*62+3;T.G.player.dir=1;
const nx0=T.G.player.x;for(let i=0;i<30;i++)T.moveTank(T.G.player,1,1/60);
ok('冰面比地面快25%', Math.abs((T.G.player.x-nx0)*1.25-iceD)<1);
// 武器库买+装备
store['moday_coin']='100';store['moday_own']=JSON.stringify({sw:[],oc:{},up:{}});T.newGame(1);
ok('买fast扣10金', T.shopAct('buy','fast')&&T.G.coins===90&&JSON.parse(store['moday_own']).sw.indexOf('fast')>=0);
ok('装备fast生效', T.shopAct('equip','fast')&&T.G.weapon==='fast'&&store['moday_cur_tank']==='fast');
ok('钱不够买不了', (store['moday_coin']='5',T.G.coins=5,T.shopAct('buy','laser')===false));
// 二审回归：蹲出生口仍刷怪（换口）
T.newGame(1);T.G.player.x=T.FX+3;T.G.player.y=T.FY+3;T.G.player.dir=2;
for(let i=0;i<60*12;i++)T.update(1/60);
ok('蹲一个出生口仍刷怪', T.G.spawned>=3);
// 开商店全暂停（冻结计时不走）
T.newGame(1);T.G.freeze=5;S.document.getElementById('shop').style.display='block';
for(let i=0;i<60;i++)T.update(1/60);
ok('开商店冻结计时暂停', Math.abs(T.G.freeze-5)<0.001);
S.document.getElementById('shop').style.display='none';
// 第3关基地顶有砖
ok('第3关基地顶有砖', T.LEVELS[2][11][6]==='B');
// 铁锹到期恢复原tile（第3关顶排原是砖→恢复砖；用第1关验证环恢复）
T.newGame(1);T.fortifyBase(true);ok('加固变钢',T.MAP[11][6].t==='S');
T.fortifyBase(false);ok('到期恢复原样',T.MAP[11][6].t==='B');
// shopAct 幂等/校验
store['moday_coin']='100';store['moday_own']=JSON.stringify({sw:[],oc:{},up:{}});T.newGame(1);T.shopAct('buy','fast');
ok('重复买不扣费', T.shopAct('buy','fast')===false&&T.G.coins===90);
ok('没买不许装备', T.shopAct('equip','laser')===false);
ok('坏id拒绝', T.shopAct('equip','nope')===false);
// 重开新局关商店
S.document.getElementById('shop').style.display='block';T.newGame(1);
ok('重开自动关商店', S.document.getElementById('shop').style.display==='none');
// 第二颗星射速再提
store['moday_cur_tank']='bullet';T.newGame(1);T.G.starTier=2;T.G.player.cd=0;T.update(1/60);
ok('二星射速x0.5', Math.abs(T.G.player.cd-0.55*0.5)<0.02);
console.log('done');