# @tulip/semaphore

A `Semaphore` is like a Promise, with a jet-pack: a one-shot signal you can resolve or reject from
outside, `await` anywhere, and check from synchronous code.

```ts
import Semaphore, { State } from '@tulip/semaphore';

const ready = new Semaphore<string>();

ready.state; // State.PENDING
ready.isReady(); // false

setTimeout(() => ready.resolve('connected'), 100);

await ready; // 'connected'
ready.state; // State.READY
```

## API

- `Semaphore.wrap(promise)` returns a semaphore that settles when `promise` does. It accepts any
  `PromiseLike<T>`, including another semaphore.
- `resolve(value)` and `reject(reason?)` only take effect while the semaphore is `PENDING`; later
  calls are ignored, so the first one wins.
- `isReady()` is `true` once the semaphore has resolved. It stays `false` if it was rejected.
- `state` is one of `State.PENDING`, `State.READY` or `State.FAILED`.
- `then`, `catch` and `finally` delegate to the underlying promise, so a `Semaphore<T>` is
  `PromiseLike<T>` and works with `await` and `Promise.all`.
- `resolve`, `reject` and `isReady` are bound to their semaphore, so they can be passed as callbacks:
  `fetchData().then(ready.resolve, ready.reject)`.

## Example: asynchronous setup

A constructor can't `await`, but it can wrap the setup promise. Methods then wait for it, or check
it synchronously.

```ts
class Foo {
  private ready = Semaphore.wrap(doSomeAsyncSetup());

  canFrobitz() {
    return this.ready.isReady();
  }

  async someMethod() {
    await this.ready;
    // Ready to go...
  }
}
```

## Development

Requires Node 20.19 or later (see `.nvmrc`). The published package itself supports Node 12+.

```sh
npm ci          # install (also builds dist/)
npm test        # unit tests
npm run lint    # eslint
npm run build   # compile to dist/ (test files excluded)
```
