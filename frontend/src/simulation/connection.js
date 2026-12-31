// A WebSocket to the backend that reconnects by itself.
//
// Status:
//   connecting   first attempt
//   waking       taking a while: the free server sleeps when nobody is using it
//   connected
//   lost         was connected; trying again
//   busy         the server is full; trying again
//   unreachable  has failed for a long time; still trying
//   idle         closed by the server after a long time unused; reconnects on Start

const SLOW = 3_000;
const GIVE_UP_HOPE = 90_000;
const RETRY_DELAYS = [500, 1_000, 2_000, 4_000, 8_000];
const BUSY_DELAY = 15_000;
const SILENCE_LIMIT = 8_000; // longest gap between updates while running

const NORMAL = 1000;
const TRY_AGAIN_LATER = 1013;

export class Connection {
  constructor(url, { onStatus, onMessage }) {
    this.url = url;
    this.onStatus = onStatus;
    this.onMessage = onMessage;
    this.timers = {};
    this.pendingStart = null;
    this.closed = true;
  }

  open() {
    this.closed = false;
    this.attempts = 0;
    this._setStatus('connecting');
    this._timer('slow', SLOW, () => this._setStatus('waking'));
    this._timer('hopeless', GIVE_UP_HOPE, () => this._setStatus('unreachable'));
    this._connect();
  }

  close() {
    this.closed = true;
    this.pendingStart = null;
    Object.values(this.timers).forEach(clearTimeout);
    this._drop();
  }

  /** Commands need a connection, except "start", which waits for one. */
  send(command) {
    if (this.status === 'connected') {
      this.socket.send(JSON.stringify(command));
      return;
    }
    if (command.action === 'start') {
      this.pendingStart = command;
      if (this.status === 'idle') this.open();
    } else if (command.action === 'stop') {
      this.pendingStart = null;
    }
  }

  _connect() {
    const socket = new WebSocket(this.url);
    this.socket = socket;
    socket.onmessage = (event) => this._receive(JSON.parse(event.data));
    socket.onclose = (event) => this._ended(event.code);
  }

  _receive(message) {
    if (message.type === 'layout') {
      clearTimeout(this.timers.slow);
      clearTimeout(this.timers.hopeless);
      this.attempts = 0;
      this._setStatus('connected');
    } else if (this.status !== 'connected') {
      return; // the reason for refusing us; the close code says the same
    }
    this.onMessage(message);
    if (message.type === 'layout' && this.pendingStart) {
      this.send(this.pendingStart);
      this.pendingStart = null;
    }

    clearTimeout(this.timers.silence);
    if (message.status === 'running') {
      this._timer('silence', SILENCE_LIMIT, () => {
        this._drop();
        this._ended();
      });
    }
  }

  _ended(code) {
    clearTimeout(this.timers.silence);
    if (code === NORMAL) {
      this._setStatus('idle');
      return;
    }
    if (code === TRY_AGAIN_LATER) {
      clearTimeout(this.timers.slow);
      clearTimeout(this.timers.hopeless);
      this._setStatus('busy');
      this._timer('retry', BUSY_DELAY, () => this._connect());
      return;
    }
    if (this.status === 'connected') {
      this._setStatus('lost');
      this._timer('hopeless', GIVE_UP_HOPE, () => this._setStatus('unreachable'));
    }
    const delay = RETRY_DELAYS[Math.min(this.attempts, RETRY_DELAYS.length - 1)];
    this.attempts += 1;
    this._timer('retry', delay, () => this._connect());
  }

  /** Close the socket without hearing about it. */
  _drop() {
    if (!this.socket) return;
    this.socket.onmessage = null;
    this.socket.onclose = null;
    this.socket.close();
    this.socket = null;
  }

  _timer(name, delay, action) {
    clearTimeout(this.timers[name]);
    this.timers[name] = setTimeout(action, delay);
  }

  _setStatus(status) {
    if (status === this.status) return;
    this.status = status;
    this.onStatus(status);
  }
}
