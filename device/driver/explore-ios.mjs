import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { startHost, wait } from './host.mjs';
import { session } from './appium.mjs';
const udid = process.env.UDID;
const host = await startHost('site');
const s = await session(udid);
console.log('session');
await s.settings({ keyboardAutocorrection: true, keyboardPrediction: true });
const shot = async (n) => writeFileSync(`out/${n}.png`, await s.shot());
execFileSync('xcrun', ['simctl', 'openurl', udid, 'http://127.0.0.1:4700/new/index.html']);
try { await host.until(() => true, 60000, 'page'); } catch (e) { console.log(String(e)); await shot('no-page'); process.exit(1); }
await host.command('mount', { name: 'explore', value: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Hello world' }] }] } });
await host.settle(); await shot('1-page');
console.log(JSON.stringify(host.state.viewport), host.state.agent, host.state.targets);
await s.touches([[200, 260]]); await wait(2500); await host.settle();
console.log(host.state.log, host.state.focused, JSON.stringify(host.state.viewport));
await shot('2-keyboard'); writeFileSync('out/source.xml', await s.source());
process.exit(0);
