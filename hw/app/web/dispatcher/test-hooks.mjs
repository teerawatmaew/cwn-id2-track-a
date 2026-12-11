// Lets `node --experimental-strip-types` load the extensionless imports Next.js uses ('../lib/rules' → rules.ts).
// Used only by the Dispatcher tests: node --import ./dispatcher/test-hooks.mjs ...
import { registerHooks } from 'node:module';

registerHooks({
  resolve(specifier, context, next) {
    try {
      return next(specifier, context);
    } catch (err) {
      if (err?.code !== 'ERR_MODULE_NOT_FOUND' || !/^\.{1,2}\//.test(specifier) || /\.[cm]?[jt]s$/.test(specifier)) throw err;
      return next(`${specifier}.ts`, context);
    }
  },
});
