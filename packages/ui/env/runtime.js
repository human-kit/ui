// A bundler or runtime that sets no condition: decide at run time.
export const browser = typeof window !== 'undefined' && typeof document !== 'undefined';
