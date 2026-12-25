// Two copies of the game open on one iPad: the copy she is looking at may ask the other for
// its turn. The other saves what is on its paper, lets go, and shows the butterfly. A copy that
// is asleep cannot answer; after a short wait the asker takes the turn (db.js), and the sleeper
// finds out when it wakes. Nothing here reads or writes saved play.
const channelFor = (name, Channel = globalThis.BroadcastChannel) => { try { return typeof Channel === 'function' ? new Channel(name) : null; } catch { return null; } };

/** The copy that is playing: `giveUp` saves and lets go. Returns a way to stop listening. */
export function answerTurns(name, giveUp, { Channel } = {}) {
  const channel = channelFor(name, Channel); if (!channel) return () => {};
  let given = false;
  channel.onmessage = async event => {
    if (event.data?.type !== 'ask' || given) return;
    given = true;
    try { await giveUp(); } catch { /* the asker takes its turn anyway */ }
    try { channel.postMessage({ type: 'yours', id: event.data.id }); } catch { /* closed meanwhile */ }
  };
  return () => { channel.onmessage = null; channel.close(); };
}

/** The copy that wants to play. Resolves true if the other let go by itself. */
export function askForTurn(name, { wait = 2500, Channel } = {}) {
  const channel = channelFor(name, Channel); if (!channel) return Promise.resolve(false);
  const id = `${Date.now()}-${Math.random()}`;
  return new Promise(resolve => {
    const end = value => { clearTimeout(timer); channel.onmessage = null; channel.close(); resolve(value); };
    const timer = setTimeout(end, wait, false);
    channel.onmessage = event => { if (event.data?.type === 'yours' && event.data.id === id) end(true); };
    channel.postMessage({ type: 'ask', id });
  });
}
