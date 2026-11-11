/** Serialise arena FBX fetches so Easy/Medium/Hard don't fight the network at once. */
const waiters = [];
let active = 0;
const MAX = 1;

function pump() {
  while (active < MAX && waiters.length) {
    const next = waiters.shift();
    active += 1;
    Promise.resolve()
      .then(next.run)
      .catch(() => {})
      .finally(() => {
        active -= 1;
        pump();
      });
  }
}

export function enqueueArenaLoad(run, priority = 0) {
  return new Promise((resolve, reject) => {
    waiters.push({
      priority,
      run: () => Promise.resolve().then(run).then(resolve, reject),
    });
    waiters.sort((a, b) => b.priority - a.priority);
    pump();
  });
}

export const ARENA_PRIORITY = { Easy: 3, Medium: 2, Hard: 1 };
