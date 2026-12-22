import { execFileSync } from 'node:child_process';
import { startHost, wait } from './host.mjs';
const run = (c, ...a) => { try { return execFileSync(c, a, { encoding: 'utf8', timeout: 60000 }); } catch (e) { return `FAILED ${e.message} ${e.stdout}`; } };
const keys = (...a) => run('out/keys', ...a.map(String));
const shot = (n) => run('screencapture', '-x', `out/${n}.png`);
console.log(keys('trusted'));

const host = await startHost('site');
console.log(run('open', '-a', 'Safari', 'http://127.0.0.1:4700/new/index.html'));
try { await host.until(() => true, 40000, 'page'); } catch (e) { console.log(String(e)); shot('no-page'); process.exit(1); }
await host.command('mount', { name: 'explore', value: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Hello world' }] }] } });
await wait(3000); shot('1-page');
console.log(host.state.agent, JSON.stringify(host.state.viewport), host.state.targets);
keys('click', 400, 230, 1); await wait(800); console.log(host.state.log, host.state.focused);
await wait(1500); shot('2-click');
keys('key', 0, '-', 30, 'key', 11, 'shift', 30, 'key', 14, 'alt', 30, 'key', 14, '-', 30); await wait(800); console.log(host.state.log, host.state.text);
shot('3-typed');
keys('key', 14, '-', 1200); await wait(800); shot('4-hold'); console.log(host.state.log, host.state.text);
keys('key', 19, '-', 30); await wait(500); shot('5-accent'); console.log(host.state.text);
for (const id of ['com.apple.inputmethod.Kotoeri.RomajiTyping', 'com.apple.inputmethod.Kotoeri.RomajiTyping.Japanese', 'com.apple.inputmethod.SCIM', 'com.apple.inputmethod.SCIM.ITABC']) {
	console.log(id, keys('select', id)); await wait(1500);
	keys('key', 45, '-', 30, 'key', 34, '-', 30, 'key', 4, '-', 30, 'key', 31, '-', 30); await wait(1200); shot(`6-${id.split('.').pop()}`); console.log(host.state.log.slice(-8), host.state.text);
	keys('key', 49, '-', 30); await wait(800); keys('key', 36, '-', 30); await wait(500); console.log(host.state.text);
}
process.exit(0);
