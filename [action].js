const crypto = require('crypto');
const Q = require('./_questions');
const { cmd, persistent, getState, setState, getPlayers, getAnswers, DEFAULT } = require('./_lib');
const HOST_PIN = process.env.HOST_PIN || '1234';

module.exports = async (req, res) => {
  const action = req.query.action;
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  try {
    if (action === 'state') {
      const st = await getState(), players = await getPlayers(), answers = await getAnswers();
      const ids = Object.keys(players);
      const me = req.query.id && players[req.query.id] ? req.query.id : null;
      const out = {
        persistent, phase: st.phase, q: st.q, total: Q.length, revealed: st.revealed,
        players: ids.map(id => ({ id, name: players[id].name })),
        question: st.phase === 'question' ? { text: Q[st.q].text, options: Q[st.q].options } : null,
        answered: st.phase === 'question' ? ids.filter(id => answers[id + ':' + st.q] !== undefined).length : 0,
        me: me ? { id: me, name: players[me].name, choice: st.phase === 'question' && answers[me + ':' + st.q] !== undefined ? Number(answers[me + ':' + st.q]) : null } : null,
        knownMe: !!me
      };
      if (st.revealed) {   // correct answers only leave the server here
        out.results = {
          questions: Q.map(q => ({ text: q.text, options: q.options, correct: q.correct })),
          players: ids.map(id => {
            const picks = Q.map((_, i) => answers[id + ':' + i] === undefined ? null : Number(answers[id + ':' + i]));
            return { id, name: players[id].name, picks, score: picks.filter((p, i) => p === Q[i].correct).length };
          }).sort((a, b) => b.score - a.score || a.name.localeCompare(b.name))
        };
      }
      return res.status(200).json(out);
    }
    if (action === 'photo') {
      const p = await cmd(['HGET', 'quiz:photos', String(req.query.id || '')]);
      if (!p) return res.status(404).end();
      res.setHeader('Content-Type', 'image/jpeg'); res.setHeader('Cache-Control', 'public, max-age=3600');
      return res.status(200).end(Buffer.from(p, 'base64'));
    }
    if (action === 'join') {
      const name = String(body.name || '').trim().slice(0, 24);
      const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(body.photo || '');
      if (!name) return res.status(400).json({ error: 'Name needed' });
      if (!m || m[1].length > 90000) return res.status(400).json({ error: 'Photo needed (small JPEG)' });
      if (Object.keys(await getPlayers()).length >= 60) return res.status(400).json({ error: 'Room full' });
      const st = await getState();
      if (st.phase !== 'lobby') return res.status(400).json({ error: 'Quiz already started' });
      const id = crypto.randomBytes(6).toString('hex');
      await cmd(['HSET', 'quiz:players', id, JSON.stringify({ name, at: Date.now() })]);
      await cmd(['HSET', 'quiz:photos', id, m[1]]);
      return res.status(200).json({ id });
    }
    if (action === 'answer') {
      const st = await getState(), players = await getPlayers();
      const id = String(body.id || ''), choice = Number(body.choice);
      if (!players[id]) return res.status(400).json({ error: 'Unknown player' });
      if (st.phase !== 'question' || Number(body.q) !== st.q) return res.status(400).json({ error: 'Question closed' });
      if (!(choice >= 0 && choice < Q[st.q].options.length)) return res.status(400).json({ error: 'Bad choice' });
      const key = id + ':' + st.q;
      if ((await cmd(['HGET', 'quiz:answers', key])) === null) await cmd(['HSET', 'quiz:answers', key, String(choice)]); // first answer locks
      return res.status(200).json({ ok: true });
    }
    if (action === 'host') {
      if (String(body.pin) !== HOST_PIN) return res.status(401).json({ error: 'Wrong PIN' });
      const st = await getState();
      if (body.op === 'start' && st.phase === 'lobby') await setState({ phase: 'question', q: 0, revealed: false });
      else if (body.op === 'next' && st.phase === 'question' && st.q < Q.length - 1) await setState({ phase: 'question', q: st.q + 1, revealed: false });
      else if (body.op === 'finish' && st.phase === 'question') await setState({ phase: 'final', q: Q.length - 1, revealed: true });
      else if (body.op === 'reset') { for (const k of ['quiz:state', 'quiz:players', 'quiz:photos', 'quiz:answers']) await cmd(['DEL', k]); }
      return res.status(200).json({ ok: true });
    }
    return res.status(404).json({ error: 'Unknown action' });
  } catch (e) { return res.status(500).json({ error: String(e.message || e) }); }
};
