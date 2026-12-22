import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { startHost, wait } from './host.mjs';
const sh = (c) => execFileSync('adb', ['shell', c], { encoding: 'utf8', maxBuffer: 1e8 });
const shot = (n) => writeFileSync(`out/${n}.png`, execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 1e8 }));
const host = await startHost('site');
sh(`am start -a android.intent.action.VIEW -d http://127.0.0.1:4700/new/index.html com.android.chrome`);
try { await host.until(() => true, 40000, 'page'); } catch (e) { console.log(String(e)); shot('no-page'); process.exit(1); }
await host.command('mount', { name: 'explore', value: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Hello world' }] }] } });
await host.settle();
shot('1-page');
const s = host.state; console.log(JSON.stringify(s.viewport), s.agent, s.targets);
console.log(sh('wm size'), sh('wm density'));
sh('input tap 540 900'); await host.settle(); console.log(host.state.log);
const [x, y, w, h] = s.targets.content;
const p = host.state.log.find((l) => l.startsWith('pointerdown'));
sh('input tap 540 700'); await wait(2500); await host.settle(); console.log(host.state.log, host.state.focused, host.state.viewport);
shot('2-keyboard');
writeFileSync('out/windows.txt', sh('dumpsys window windows'));
writeFileSync('out/input_method.txt', sh('dumpsys input_method'));
try { sh('uiautomator dump --windows /sdcard/ui.xml'); writeFileSync('out/ui.xml', sh('cat /sdcard/ui.xml')); } catch (e) { console.log('dump', String(e).slice(0, 300)); }
process.exit(0);
