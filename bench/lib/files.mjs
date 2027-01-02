// The two files that the owner edits.

import { join } from 'node:path';
import { loadAccepted, loadBudgets } from '../core/index.mjs';
import { metrics } from '../metrics.mjs';
import { BENCH } from './paths.mjs';

export const limits = () => ({
	budgets: loadBudgets(join(BENCH, 'budgets.json')),
	accepted: loadAccepted(join(BENCH, 'accepted.json'), metrics)
});
