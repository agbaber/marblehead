// Stand-in for the `fetchMock` that @cloudflare/vitest-pool-workers 0.12
// exported from 'cloudflare:test' (an undici MockAgent). The pool's
// successor, @cloudflare/vitest-plugin, dropped it, so this implements the
// subset the tests use on top of a globalThis.fetch stub:
//
//   fetchMock.activate()            reset interceptors, install the stub
//   fetchMock.disableNetConnect()   unmatched requests throw
//   fetchMock.get(origin)
//     .intercept({ path, method })  path: exact string or RegExp, matched
//                                   against pathname + search (as undici does)
//     .reply(status, body)          one-shot by default...
//     .persist()                    ...or reusable
//   fetchMock.get(origin).cleanMocks()  drop that origin's interceptors
//
// Interceptors match in registration order; a one-shot is consumed on use.
// The tests and the worker under test share one isolate, so the stub also
// covers fetches the worker makes when called through SELF.fetch.

const realFetch = globalThis.fetch;
let interceptors = [];
let netConnect = true;
let installed = false;

function install() {
  if (installed) return;
  installed = true;
  globalThis.fetch = async (input, init) => {
    const req = new Request(input, init);
    const url = new URL(req.url);
    const target = url.pathname + url.search;
    const hit = interceptors.find(i =>
      !i.used &&
      i.origin === url.origin &&
      i.method === req.method.toUpperCase() &&
      (i.path instanceof RegExp ? i.path.test(target) : i.path === target)
    );
    if (hit) {
      if (!hit.persist) hit.used = true;
      return new Response(hit.body, { status: hit.status });
    }
    if (!netConnect) {
      throw new TypeError(`fetchMock: no interceptor for ${req.method} ${req.url} and net connect is disabled`);
    }
    return realFetch(input, init);
  };
}

export const fetchMock = {
  activate() {
    interceptors = [];
    netConnect = true;
    install();
  },
  disableNetConnect() {
    netConnect = false;
  },
  get(origin) {
    const o = new URL(origin).origin;
    return {
      intercept({ path, method = 'GET' }) {
        return {
          reply(status, body = '') {
            const entry = { origin: o, path, method: method.toUpperCase(), status, body, persist: false, used: false };
            interceptors.push(entry);
            return {
              persist() {
                entry.persist = true;
                return this;
              }
            };
          }
        };
      },
      cleanMocks() {
        interceptors = interceptors.filter(i => i.origin !== o);
      }
    };
  }
};
