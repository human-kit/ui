/** The texts of the sparklines, in English and Spanish. */

export type SparklineTrend = 'up' | 'down' | 'flat';

export type SparklineMessages = {
	/** A series with no value. */
	empty: string;
	/** The accessible name of a sparkline. The values have their format. */
	summary: (data: {
		first: string;
		last: string;
		min: string;
		max: string;
		trend: SparklineTrend;
		missing: number;
	}) => string;
	/** The accessible name of a `win-loss` sparkline. */
	winLoss: (data: {
		wins: number;
		losses: number;
		ties: number;
		last: 'win' | 'loss' | 'tie';
		missing: number;
	}) => string;
	/** The tooltip of a point with no value. */
	gap: string;
};

const trendsEn = { up: 'trend up', down: 'trend down', flat: 'trend flat' };
const resultsEn = { win: 'win', loss: 'loss', tie: 'tie' };

export const en: SparklineMessages = {
	empty: 'No data',
	summary: (d) =>
		`First ${d.first}, last ${d.last}, minimum ${d.min}, maximum ${d.max}, ${trendsEn[d.trend]}` +
		(d.missing ? `, ${d.missing} missing` : ''),
	winLoss: (d) =>
		`${d.wins} ${d.wins === 1 ? 'win' : 'wins'}, ${d.losses} ${d.losses === 1 ? 'loss' : 'losses'}` +
		(d.ties ? `, ${d.ties} ${d.ties === 1 ? 'tie' : 'ties'}` : '') +
		`, last ${resultsEn[d.last]}` +
		(d.missing ? `, ${d.missing} missing` : ''),
	gap: 'No value'
};

const trendsEs = {
	up: 'tendencia en alza',
	down: 'tendencia a la baja',
	flat: 'tendencia estable'
};
const resultsEs = { win: 'victoria', loss: 'derrota', tie: 'empate' };

export const es: SparklineMessages = {
	empty: 'Sin datos',
	summary: (d) =>
		`Primero ${d.first}, último ${d.last}, mínimo ${d.min}, máximo ${d.max}, ${trendsEs[d.trend]}` +
		(d.missing ? `, ${d.missing} sin dato` : ''),
	winLoss: (d) =>
		`${d.wins} ${d.wins === 1 ? 'victoria' : 'victorias'}, ${d.losses} ${d.losses === 1 ? 'derrota' : 'derrotas'}` +
		(d.ties ? `, ${d.ties} ${d.ties === 1 ? 'empate' : 'empates'}` : '') +
		`, último resultado: ${resultsEs[d.last]}` +
		(d.missing ? `, ${d.missing} sin dato` : ''),
	gap: 'Sin valor'
};
