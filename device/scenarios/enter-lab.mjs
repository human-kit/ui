import editor from './editor.mjs';
import { spawn } from 'node:child_process';

/** What a page can read from Enter and letters: the keyboard on the screen against a real one. */
const setup = `(() => {
	document.querySelector('#lab')?.remove();
	const box = document.createElement('div');
	box.id = 'lab';
	box.style.cssText = 'position:absolute;top:0;left:0;width:100%;height:330px;background:#fff;z-index:9;font:18px/24px sans-serif;padding:4px';
	box.innerHTML = ['none', 'enter', 'send'].map((h) => '<div data-f="' + h + '" contenteditable="true" ' + (h === 'none' ? '' : 'enterkeyhint="' + h + '"') + ' style="border:1px solid;height:90px;margin:4px;overflow:auto"><p></p></div>').join('');
	document.body.append(box);
	window.keys = [];
	const log = (e) => {
		const v = window.visualViewport;
		const o = { t: e.type };
		if (e.type.startsWith('key')) Object.assign(o, { key: e.key, code: e.code, keyCode: e.keyCode, which: e.which, loc: e.location, rep: e.repeat, comp: e.isComposing, shift: e.shiftKey, caps: e.getModifierState('CapsLock'), trusted: e.isTrusted });
		else Object.assign(o, { type: e.inputType, data: e.data, comp: e.isComposing });
		if (e.type === 'keydown') Object.assign(o, { vv: Math.round(v.height * v.scale) + '/' + innerHeight + '/' + screen.height, coarse: matchMedia('(pointer: coarse)').matches, anyFine: matchMedia('(any-pointer: fine)').matches, hover: matchMedia('(hover: hover)').matches });
		window.keys.push(o);
	};
	for (const t of ['keydown', 'keypress', 'keyup', 'beforeinput', 'compositionstart', 'compositionend']) box.addEventListener(t, log, true);
})()`;
const take = `(() => { const k = window.keys; window.keys = []; return k; })()`;

/** A USB keyboard for the Linux kernel of the emulator, with real scan codes. */
function usbKeyboard() {
	const p = spawn('adb', ['shell', 'uinput', '-']);
	p.stderr.on('data', (x) => console.log('uinput', String(x).slice(0, 300)));
	p.stdout.on('data', (x) => console.log('uinput', String(x).slice(0, 300)));
	const send = (o) => p.stdin.write(JSON.stringify({ id: 1, ...o }) + '\n');
	send({ command: 'register', name: 'Lab Keyboard', vid: 0x1234, pid: 0x5679, bus: 'usb', configuration: [{ type: 100, data: [1] }, { type: 101, data: Array.from({ length: 125 }, (_, i) => i + 1) }] });
	const key = (code, value) => [1, code, value, 0, 0, 0];
	return {
		press: (code, shift) => send({ command: 'inject', events: [...(shift ? key(42, 1) : []), ...key(code, 1), ...key(code, 0), ...(shift ? key(42, 0) : [])] }),
		stop: () => { p.stdin.end(); p.kill(); }
	};
}

export default {
	...editor,
	variants: [{ name: 'page', url: '/new/index.html' }],
	open: undefined,
	brief: (step) => JSON.stringify(step.extra),
	scenarios: ['none', 'enter', 'send'].flatMap((hint) => [{
		name: `keyboard on the screen, hint ${hint}`,
		async run(d, snap) {
			await d.eval(setup); await d.tap(`[data-f="${hint}"]`); await d.wait(1500); await d.keyboardShown?.(); await d.eval(take);
			const step = async (label, run) => { try { await run(); } catch (e) { console.log(label, String(e).slice(0, 300)); } await d.wait(900); await snap(label, await d.eval(take)); };
			await step('letters', () => d.type('ab'));
			await step('enter after a word', () => d.press('enter'));
			await step('enter in an empty line', () => d.press('enter'));
			await step('letters and space', () => d.type('ab '));
			await step('enter after a space', () => d.press('enter'));
			await step('shift and enter', () => d.shiftEnter());
			await d.lab?.dump?.(`keys-${hint}`);
		}
	}, {
		name: `real keyboard, hint ${hint}`,
		async run(d, snap) {
			await d.eval(setup); await d.tap(`[data-f="${hint}"]`); await d.wait(1500); await d.eval(take);
			const step = async (label, run) => { try { await run(); } catch (e) { console.log(label, String(e).slice(0, 300)); } await d.wait(1200); await snap(label, await d.eval(take)); };
			if (d.platform === 'ios') {
				const hid = (usage) => d.lab.s.run('mobile: performIoHidEvent', { page: 7, usage, durationSeconds: 0.05 });
				await step('hid a', () => hid(4));
				await step('hid enter', () => hid(0x28));
				await step('hid enter 2', () => hid(0x28));
				await step('typed enter', () => d.lab.s.run('mobile: keys', { keys: ['a', 'XCUIKeyboardKeyReturn'] }));
			} else if (d.platform === 'android') {
				const { execFileSync } = await import('node:child_process');
				await step('input keyevent enter', () => execFileSync('adb', ['shell', 'input', 'keyevent', '66']));
				await step('emulator key enter', () => console.log(String(execFileSync('adb', ['emu', 'event', 'send', 'EV_KEY:KEY_ENTER:1', 'EV_KEY:KEY_ENTER:0']))));
				const usb = usbKeyboard(); await d.wait(4000);
				await d.tap(`[data-f="${hint}"]`); await d.wait(1200); await d.eval(take);
				await step('usb a', () => usb.press(30));
				await step('usb enter after a word', () => usb.press(28));
				await step('usb enter', () => usb.press(28));
				await step('usb shift enter', () => usb.press(28, true));
				await step('usb keypad enter', () => usb.press(96));
				// The keyboard on the screen, while the real one is connected.
				await step('screen enter with a usb keyboard', async () => { await d.shot(`out/with-usb-${hint}.png`); await d.press('enter'); });
				usb.stop(); await d.wait(2500);
			}
		}
	}])
};
