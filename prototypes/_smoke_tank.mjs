import fs from 'node:fs';
import vm from 'node:vm';
const html = fs.readFileSync('D:/deepseek harness工作区/临时工作/我的末日-嵇焕宸游戏/prototypes/坦克大战-框架.html', 'utf8');
const js = html.match(/<script>([\s\S]*?)<\/script>/)[1];
const noop = () => {};
const ctxStub = new Proxy({}, { get: (t, k) => (k in t ? t[k] : noop), set: (t, k, v) => (t[k] = v, true) });
const canvas = { getContext: () => ctxStub, addEventListener: noop, getBoundingClientRect: () => ({ left: 0, top: 0, width: 1370, height: 920 }), style: {}, setPointerCapture: noop };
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
vm.runInContext(js + ';globalThis.__T={get G(){return G},set G(v){G=v},get MAP(){return MAP},get FX(){return FX},get FY(){return FY},newGame,update,mkTank,breakBrick,hitBase,pickupItem,inputDir};', sandbox);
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
console.log('done');