// For a server: what was written in the head one time for each render, keyed by the `global` of
// its renderer. A render that `renderTwice` drops takes its head with it, thus it drops the mark.
export const headOnce = new WeakSet<object>();
