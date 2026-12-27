// The Worker as `wrangler dev` can run it: src/index.js also exports strings and arrays for the tests, which local workerd refuses.
export { default, TransfusionRoom } from '../src/index.js';
