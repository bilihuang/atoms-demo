/**
 * Number of most-recent projects whose full RSC payload is prefetched.
 * Full project payloads include the current preview HTML, so cap the eager
 * prefetch and use intent prefetch for the rest.
 */
export const EAGER_PROJECT_PREFETCH_COUNT = 4;
