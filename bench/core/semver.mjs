// The little of semantic versioning that a history of releases needs.

const PATTERN = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?$/;

export const isStable = (version) => /^\d+\.\d+\.\d+$/.test(version);

export function parseVersion(version) {
	const match = PATTERN.exec(version);
	if (!match) throw new Error(`not a version: ${version}`);
	return { numbers: match.slice(1, 4).map(Number), pre: match[4] ?? null };
}

export function compareVersions(a, b) {
	const x = parseVersion(a);
	const y = parseVersion(b);
	for (let i = 0; i < 3; i += 1) {
		if (x.numbers[i] !== y.numbers[i]) return x.numbers[i] - y.numbers[i];
	}
	if (x.pre === y.pre) return 0;
	if (x.pre === null) return 1;
	if (y.pre === null) return -1;
	return x.pre < y.pre ? -1 : 1;
}

export function bumpVersion(version, type) {
	const [major, minor, patch] = parseVersion(version).numbers;
	if (type === 'major') return `${major + 1}.0.0`;
	if (type === 'minor') return `${major}.${minor + 1}.0`;
	return `${major}.${minor}.${patch + 1}`;
}
