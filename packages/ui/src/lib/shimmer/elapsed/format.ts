/**
 * The default text of `Shimmer.Elapsed`: `12s`, `1m 5s`, `2m`, `1h 2m`. The seconds go away
 * past an hour, and a zero part at the end goes away too.
 */
export function formatElapsed(seconds: number): string {
	const total = Math.max(0, Math.floor(seconds));
	if (total < 60) return `${total}s`;
	const minutes = Math.floor(total / 60);
	if (minutes < 60) {
		const rest = total % 60;
		return rest ? `${minutes}m ${rest}s` : `${minutes}m`;
	}
	const hours = Math.floor(minutes / 60);
	const rest = minutes % 60;
	return rest ? `${hours}h ${rest}m` : `${hours}h`;
}
