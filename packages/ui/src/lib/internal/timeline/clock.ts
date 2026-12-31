/** Calls `onTick` with the current instant: now, and then at the start of each minute. */
export function followClock(onTick: (now: number) => void): () => void {
	let timer: ReturnType<typeof setTimeout>;
	const beat = () => {
		clearTimeout(timer);
		const now = Date.now();
		onTick(now);
		timer = setTimeout(beat, 60_000 - (now % 60_000));
	};
	beat();
	// A page in the background, or a computer that sleeps, runs no timer.
	document.addEventListener('visibilitychange', beat);
	return () => {
		clearTimeout(timer);
		document.removeEventListener('visibilitychange', beat);
	};
}
