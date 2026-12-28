/** What the application and the toolbar read from the find. */
export class FindState {
	text = $state('');
	count = $state(0);
	current = $state(0);
	busy = $state(false);
}
