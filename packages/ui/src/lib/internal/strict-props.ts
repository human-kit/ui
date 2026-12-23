import { dev } from './environment.js';

export { composeEventHandlers } from '../utils/compose-event-handlers.js';

const warnedMessages = new Set<string>();

function warnOnce(message: string) {
	if (!dev) return;
	if (warnedMessages.has(message)) return;
	warnedMessages.add(message);
	console.warn(message);
}

/**
 * Strips props that are controlled by `<rootName>.Root` from a rest-props
 * object, warning once (dev only) for each ignored prop.
 */
export function sanitizeStrictProps(
	rootName: string,
	componentName: string,
	props: Record<string, unknown>,
	forbiddenProps: string[]
): Record<string, unknown> {
	if (props === null || typeof props !== 'object') return {};

	const sanitized: Record<string, unknown> = {};

	for (const [key, value] of Object.entries(props)) {
		if (forbiddenProps.includes(key)) {
			warnOnce(
				`[${rootName}.${componentName}]: Prop "${key}" is controlled by ${rootName}.Root and has been ignored.`
			);
			continue;
		}
		sanitized[key] = value;
	}

	return sanitized;
}
