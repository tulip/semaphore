import PublishedSemaphore, { State as PublishedState } from '@tulip/semaphore';
import Semaphore, { State } from './semaphore';

describe('Semaphore', () => {
  let semVoid: Semaphore<void>;
  let semString: Semaphore<string>;

  beforeEach(() => {
    semVoid = new Semaphore<void>();
    semString = new Semaphore<string>();
  });

  it('Resolves', async () => {
    expect(semVoid.isReady()).toBe(false);
    semVoid.resolve();
    expect(semVoid.isReady()).toBe(true);
    await expect(semVoid).resolves.not.toThrow();

    expect(semString.isReady()).toBe(false);
    semString.resolve('test');
    expect(semString.isReady()).toBe(true);
    await expect(semString).resolves.toBe('test');
  });

  it('Resolves only once', async () => {
    expect(semString.isReady()).toBe(false);
    semString.resolve('test-1');
    expect(semString.isReady()).toBe(true);
    await expect(semString).resolves.toBe('test-1');
    semString.resolve('test-2');
    await expect(semString).resolves.toBe('test-1');
  });

  it('Rejects', async () => {
    expect(semVoid.isReady()).toBe(false);
    semVoid.reject('burp');
    expect(semVoid.isReady()).toBe(false);
    await expect(semVoid).rejects.toBe('burp');

    expect(semString.isReady()).toBe(false);
    semString.reject('burp');
    expect(semString.isReady()).toBe(false);
    await expect(semString).rejects.toBe('burp');
  });

  it('Rejects only once', async () => {
    expect(semVoid.isReady()).toBe(false);
    semVoid.reject('burp-1');
    expect(semVoid.isReady()).toBe(false);
    await expect(semVoid).rejects.toBe('burp-1');

    semVoid.reject('burp-2');
    expect(semVoid.isReady()).toBe(false);
    await expect(semVoid).rejects.toBe('burp-1');

    semVoid.resolve();
    expect(semVoid.isReady()).toBe(false);
    await expect(semVoid).rejects.toBe('burp-1');
  });

  it('Reports its state correctly', async () => {
    expect(semVoid.state).toBe(State.PENDING);
    semVoid.resolve();
    expect(semVoid.state).toBe(State.READY);

    expect(semString.state).toBe(State.PENDING);
    semString.reject('Barble');
    expect(semString.state).toBe(State.FAILED);
    await expect(semString).rejects.toBe('Barble');
  });

  it('Ignores reject after resolve', async () => {
    semString.resolve('ok');
    semString.reject('nope');
    expect(semString.state).toBe(State.READY);
    expect(semString.isReady()).toBe(true);
    await expect(semString).resolves.toBe('ok');
  });

  it('Rejects with an undefined reason', async () => {
    semVoid.reject();
    expect(semVoid.state).toBe(State.FAILED);
    await expect(semVoid).rejects.toBeUndefined();
  });

  it('Releases awaiters that started waiting before resolution', async () => {
    const waiters = [semString.then((v) => v), semString.then((v) => v.toUpperCase()), (async () => await semString)()];
    let settled = false;
    void Promise.all(waiters).then(() => (settled = true));

    await Promise.resolve();
    expect(settled).toBe(false);

    semString.resolve('go');
    await expect(Promise.all(waiters)).resolves.toEqual(['go', 'GO', 'go']);
  });

  it('Supports then chaining with transformed values', async () => {
    const chained = semString.then((v) => v.length).then((n) => n * 2);
    semString.resolve('abc');
    await expect(chained).resolves.toBe(6);
  });

  it('Supports then with a rejection handler', async () => {
    const handled = semString.then(
      () => 'resolved',
      (reason) => `handled: ${String(reason)}`
    );
    semString.reject('boom');
    await expect(handled).resolves.toBe('handled: boom');
  });

  it('Supports catch', async () => {
    const caught = semString.catch((reason) => `caught: ${String(reason)}`);
    semString.reject('boom');
    await expect(caught).resolves.toBe('caught: boom');
  });

  it('Passes the value through catch when resolved', async () => {
    const caught = semString.catch(() => 'should not run');
    semString.resolve('fine');
    await expect(caught).resolves.toBe('fine');
  });

  it('Runs finally on resolve and preserves the value', async () => {
    const onFinally = jest.fn();
    const result = semString.finally(onFinally);
    semString.resolve('done');
    await expect(result).resolves.toBe('done');
    expect(onFinally).toHaveBeenCalledTimes(1);
    expect(onFinally).toHaveBeenCalledWith();
  });

  it('Runs finally on reject and preserves the reason', async () => {
    const onFinally = jest.fn();
    const result = semString.finally(onFinally);
    semString.reject('bad');
    await expect(result).rejects.toBe('bad');
    expect(onFinally).toHaveBeenCalledTimes(1);
  });

  it('Interoperates with native promise combinators', async () => {
    const other = new Semaphore<number>();
    const all = Promise.all([semString, other]);
    const race = Promise.race([semString, other]);
    other.resolve(42);
    await expect(race).resolves.toBe(42);
    semString.resolve('x');
    await expect(all).resolves.toEqual(['x', 42]);
    await expect(Promise.resolve(semString)).resolves.toBe('x');
  });

  // These tests deliberately use detached methods to verify the constructor binds them.
  /* eslint-disable @typescript-eslint/unbound-method */
  it('Can be resolved and rejected via detached methods', async () => {
    const { resolve } = semString;
    resolve('detached');
    expect(semString.isReady()).toBe(true);
    await expect(semString).resolves.toBe('detached');

    const { reject } = semVoid;
    reject('detached-fail');
    expect(semVoid.state).toBe(State.FAILED);
    await expect(semVoid).rejects.toBe('detached-fail');

    const other = new Semaphore<void>();
    const { isReady } = other;
    expect(isReady()).toBe(false);
    other.resolve();
    expect(isReady()).toBe(true);
  });

  it('Settles when its methods are passed directly to then (README example)', async () => {
    const ok = new Semaphore<string>();
    void Promise.resolve('data').then(ok.resolve, ok.reject);
    await expect(ok).resolves.toBe('data');
    expect(ok.state).toBe(State.READY);

    const failed = new Semaphore<string>();
    void Promise.reject(new Error('nope')).then(failed.resolve, failed.reject);
    await expect(failed).rejects.toThrow('nope');
    expect(failed.state).toBe(State.FAILED);
  });

  it('Can resolve via a callback', async () => {
    setTimeout(semString.resolve, 0, 'from-timer');
    await expect(semString).resolves.toBe('from-timer');
  });

  /* eslint-enable @typescript-eslint/unbound-method */

  describe('wrap', () => {
    it('Resolves when the wrapped promise resolves', async () => {
      const wrapped = Semaphore.wrap(Promise.resolve('wrapped'));
      expect(wrapped).toBeInstanceOf(Semaphore);
      expect(wrapped.state).toBe(State.PENDING);
      await expect(wrapped).resolves.toBe('wrapped');
      expect(wrapped.state).toBe(State.READY);
      expect(wrapped.isReady()).toBe(true);
    });

    it('Rejects when the wrapped promise rejects', async () => {
      const err = new Error('wrapped-fail');
      const wrapped = Semaphore.wrap(Promise.reject(err));
      await expect(wrapped).rejects.toBe(err);
      expect(wrapped.state).toBe(State.FAILED);
      expect(wrapped.isReady()).toBe(false);
    });

    it('Follows a promise that settles later', async () => {
      const inner = new Semaphore<number>();
      const wrapped = Semaphore.wrap(new Promise<number>((res) => void inner.then(res)));
      await Promise.resolve();
      expect(wrapped.state).toBe(State.PENDING);
      inner.resolve(7);
      await expect(wrapped).resolves.toBe(7);
    });

    it('Can be settled manually before the wrapped promise settles', async () => {
      const wrapped = Semaphore.wrap(new Promise<string>((res) => setTimeout(res, 0, 'late')));
      wrapped.resolve('early');
      await expect(wrapped).resolves.toBe('early');
      await new Promise((res) => setTimeout(res, 5));
      await expect(wrapped).resolves.toBe('early');
    });
  });
});

// Imports the package by its own name, so this runs the built output through package.json "exports".
describe('Package entry point', () => {
  it('Exposes a working Semaphore and State', async () => {
    const sem = new PublishedSemaphore<string>();
    expect(sem.state).toBe(PublishedState.PENDING);
    sem.resolve('published');
    expect(sem.state).toBe(PublishedState.READY);
    await expect(sem).resolves.toBe('published');
  });
});
