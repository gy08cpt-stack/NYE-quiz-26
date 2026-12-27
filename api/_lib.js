// Tiny storage layer: Upstash Redis (Vercel Marketplace) if configured, otherwise in-memory (local testing only).
const URL_ = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
const persistent = !!(URL_ && TOKEN);
const mem = global.__quizMem || (global.__quizMem = { kv: {}, h: {} });

async function cmd(args) {
  if (persistent) {
    const r = await fetch(URL_, { method: 'POST', headers: { Authorization: 'Bearer ' + TOKEN, 'Content-Type': 'application/json' }, body: JSON.stringify(args) });
    const j = await r.json();
    if (j.error) throw new Error(j.error);
    return j.result;
  }
  const [c, k, ...a] = args;
  switch (c) {
    case 'GET': return mem.kv[k] ?? null;
    case 'SET': mem.kv[k] = a[0]; return 'OK';
    case 'DEL': delete mem.kv[k]; delete mem.h[k]; return 1;
    case 'HSET': (mem.h[k] = mem.h[k] || {})[a[0]] = a[1]; return 1;
    case 'HGET': return (mem.h[k] || {})[a[0]] ?? null;
    case 'HGETALL': return Object.entries(mem.h[k] || {}).flat();
  }
}
const pairs = (flat) => { const o = {}; for (let i = 0; i < (flat || []).length; i += 2) o[flat[i]] = flat[i + 1]; return o; };

const DEFAULT = { phase: 'lobby', q: -1, revealed: false };
async function getState() { const s = await cmd(['GET', 'quiz:state']); return s ? JSON.parse(s) : { ...DEFAULT }; }
const setState = (s) => cmd(['SET', 'quiz:state', JSON.stringify(s)]);
async function getPlayers() { const o = pairs(await cmd(['HGETALL', 'quiz:players'])); const out = {}; for (const k in o) out[k] = JSON.parse(o[k]); return out; }
const getAnswers = async () => pairs(await cmd(['HGETALL', 'quiz:answers']));
module.exports = { cmd, persistent, getState, setState, getPlayers, getAnswers, DEFAULT };
