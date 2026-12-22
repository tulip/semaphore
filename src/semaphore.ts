export enum State {
  PENDING = 'PENDING',
  READY = 'READY',
  FAILED = 'FAILED',
}

/**
 * A Semaphore is like a Promise, with a jet-pack. Use it as a signal and to block asynchronous
 * operations.
 */
class Semaphore<T> implements PromiseLike<T> {
  private _promise: Promise<T>;
  // The Promise executor in the constructor assigns these synchronously.
  private _resolver!: (value: T) => void;
  private _rejecter!: (reason?: unknown) => void;
  private _state: State = State.PENDING;

  /**
   * Wraps a promise, or anything else with a `then` method, as a semaphore that settles when it does.
   */
  static wrap<T>(promise: PromiseLike<T>): Semaphore<T> {
    const wrapper = new Semaphore<T>();
    promise.then(
      (value) => wrapper.resolve(value),
      (reason: unknown) => wrapper.reject(reason),
    );
    return wrapper;
  }

  constructor() {
    this._promise = new Promise<T>((resolve, reject) => {
      this._resolver = resolve;
      this._rejecter = reject;
    });

    // Bind so the methods can be passed as callbacks, e.g. promise.then(sem.resolve, sem.reject).
    this.resolve = this.resolve.bind(this);
    this.reject = this.reject.bind(this);
    this.isReady = this.isReady.bind(this);
  }

  resolve(value: T): void {
    if (this._state === State.PENDING) {
      this._state = State.READY;
      this._resolver(value);
    }
  }

  reject(reason?: unknown): void {
    if (this._state === State.PENDING) {
      this._state = State.FAILED;
      this._rejecter(reason);
    }
  }

  isReady(): boolean {
    return this.state === State.READY;
  }

  get then(): Promise<T>['then'] {
    return this._promise.then.bind(this._promise);
  }

  get catch(): Promise<T>['catch'] {
    return this._promise.catch.bind(this._promise);
  }

  get finally(): Promise<T>['finally'] {
    return this._promise.finally.bind(this._promise);
  }

  get state(): State {
    return this._state;
  }
}

export default Semaphore;
