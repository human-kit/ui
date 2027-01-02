// The two files that the owner edits.

import { join } from 'node:path';
import { loadAccepted, loadBudgetLine, loadBudgets } from '../core/index.mjs';
import { metrics } from '../metrics.mjs';
import { BENCH } from './paths.mjs';

export const limits = () => ({
	budgets: loadBudgets(join(BENCH, 'budgets.json')),
	budgetLine: loadBudgetLine(join(BENCH, 'budgets.json')),
	accepted: loadAccepted(join(BENCH, 'accepted.json'), metrics)
});
