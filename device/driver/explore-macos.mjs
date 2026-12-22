import { execFileSync } from 'node:child_process';
import { startHost, wait } from './host.mjs';
const run = (c, ...a) => { try { return execFileSync(c, a, { encoding: 'utf8', timeout: 60000 }); } catch (e) { return `FAILED ${e.message} ${e.stdout}`; } };
const keys = (...a) => run('out/keys', ...a.map(String));
const shot = (n) => run('screencapture', '-x', `out/${n}.png`);
console.log(keys('trusted'));
console.log(keys('sources'));
const host = await startHost('site');
console.log(run('open', '-a', 'Safari', 'http://127.0.0.1:4700/new/index.html'));
try { await host.until(() => true, 40000, 'page'); } catch (e) { console.log(String(e)); shot('no-page'); process.exit(1); }
await host.command('mount', { name: 'explore', value: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Hello world' }] }] } });
await wait(3000); shot('1-page');
console.log(host.state.agent, JSON.stringify(host.state.viewport), host.state.targets);
console.log(run('osascript', '-e', 'tell application "Safari" to activate', '-e', 'delay 1', '-e', 'tell application "Safari" to get bounds of window 1'));
keys('click', 400, 400, 1); await wait(800); console.log(host.state.log, host.state.focused);
shot('2-click');
process.exit(0);
