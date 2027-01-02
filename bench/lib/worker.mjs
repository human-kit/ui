import { buildDemo } from './build.mjs';
import { clean } from './paths.mjs';

process.on('message', async (input) => {
	try {
		process.send({ result: await buildDemo(input) });
	} catch (error) {
		process.send({ error: clean(error) });
	}
});
process.on('disconnect', () => process.exit(0));
