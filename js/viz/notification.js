{
const { b, p, t, n, H, run } = LLD.V;
LLD.viz('notification-system', {
  model: { h: 210, it: {
    nn: b(20, 30, 180, 110, 'Notification', 'N3 · security\notp {code: 4821}\nCRITICAL'),
    d1: p(250, 40, 210, 'Delivery N3/SMS · try 1', H), d2: p(250, 100, 210, 'Delivery N3/PUSH · try 1', H),
    nt: n(20, 170, 440, '', H)
  }, f: [
    ['A producer asks for a Notification: user, category, template, values and priority.', 'struct Notification|class Notification', { nn: { k: 'hot' } }],
    ['Three priorities. CRITICAL is for OTPs and security alerts.', 'enum class Priority|class Priority(IntEnum)', { nn: { k: '' } }],
    ['The service fans it out into one Delivery per channel the user wants.', 'struct Delivery|class Delivery', { d1: { o: 1 }, d2: { o: 1 } }, [['nn', 'd1', ''], ['nn', 'd2', '']]],
    ['Each Delivery counts its own attempts. A failed SMS never resends the push.', 'int attempt = 1|attempt: int = 1', { d1: { l: 'Delivery N3/SMS · try 2', k: 'bad' }, d2: { k: 'ok' } }, [['nn', 'd1', ''], ['nn', 'd2', '']]],
    ['seq records arrival order. It breaks ties inside one priority.', 'long seq = 0|seq: int = 0', { d1: { k: '' }, d2: { k: '' }, nt: { o: 1, l: 'same priority → first come, first served' } }]
  ] },
  template: { h: 160, it: {
    tp: p(20, 20, 300, '"Your OTP is {code}"'), pr: p(340, 20, 120, 'code = 4821'),
    out: p(20, 100, 440, '', H)
  }, f: [
    ['Templates are text with {key} placeholders, kept as data.', 'void add|def add(self, tid', { tp: { k: 'hot' } }],
    ['render() finds each {key} and swaps in its value.', 's.replace(pos, tag.size(), v)|s = s.replace("{" + k + "}", v)', { tp: { k: '' }, pr: { k: 'hot' }, out: { o: 1, l: '"Your OTP is 4821"', k: 'ok' } }, [['tp', 'out', ''], ['pr', 'out', '']]],
    ['Changing the wording is a data change. No code ships.', 'string render|def render', { pr: { k: '' }, out: { k: '' } }]
  ] },
  channels: { h: 240, it: {
    ifc: b(140, 10, 200, 56, 'ChannelSender', 'send(user, text) → bool'),
    e: b(20, 130, 130, 60, 'EmailSender', 'true'), s: b(175, 130, 130, 60, 'SmsSender', 'failuresLeft 2'), pu: b(330, 130, 130, 60, 'PushSender', 'true'),
    nt: n(20, 208, 440, '', H)
  }, f: [
    ['One interface: send() returns false when the provider fails.', 'virtual bool send|def send(self, user_id: str, text: str) -> bool', { ifc: { k: 'hot' } }],
    ['Email and push just send and return true.', 'class EmailSender|class PushSender', { ifc: { k: '' }, e: { k: 'ok' }, pu: { k: 'ok' } }, [['e', 'ifc', ''], ['pu', 'ifc', '']]],
    ['SmsSender fails a set number of times, like a gateway outage.', 'if (failuresLeft > 0)|if self.failures_left > 0', { e: { k: '' }, pu: { k: '' }, s: { k: 'bad', s: 'timeout · 1 left' } }, [['e', 'ifc', ''], ['s', 'ifc', 'false', 'h'], ['pu', 'ifc', '']]],
    ['SenderFactory turns a Channel value into a sender, so the service never names a concrete class.', 'static unique_ptr<ChannelSender> create|def create(c: Channel', { s: { k: '' }, nt: { o: 1, l: 'create(SMS) → SmsSender', k: 'hot' } }, [['e', 'ifc', ''], ['s', 'ifc', ''], ['pu', 'ifc', '']]]
  ] },
  preferences: { h: 220, it: {
    c1: p(20, 20, 440, 'security  → SMS, PUSH'), c2: p(20, 60, 440, 'orders    → EMAIL, PUSH'), c3: p(20, 100, 440, 'marketing → EMAIL'),
    hr: p(20, 165, 170, 'hour = 14'), res: p(210, 165, 250, '', H)
  }, f: [
    ['Each category maps to the channels the user opted into.', 'map<string, set<Channel>> optIn|self.opt_in: dict', {}],
    ['channelsFor("marketing") gives {EMAIL}. An empty set means the user opted out.', 'channelsFor(const string& category)|def channels_for', { c3: { k: 'hot' } }],
    ['Quiet hours run from 22:00 to 07:00. 14:00 is not quiet.', 'hour >= quietFrom || hour < quietTo|hour >= self.quiet_from or hour < self.quiet_to', { c3: { k: '' }, res: { o: 1, l: 'isQuiet(14) = false', k: 'ok' } }],
    ['23:00 is. The window wraps past midnight, so the test uses or, not and.', 'hour >= quietFrom || hour < quietTo|hour >= self.quiet_from or hour < self.quiet_to', { hr: { l: 'hour = 23', k: 'hot' }, res: { l: 'isQuiet(23) = true', k: 'bad' } }],
    ['So a promo at 23:00 is held back, but an OTP is CRITICAL and still goes out.', 'bool isQuiet|def is_quiet', { hr: { k: '' }, c1: { k: 'ok' }, c3: { k: 'dim' }, res: { l: 'promo held, OTP sent', k: '' } }]
  ] },
  ratelimit: { h: 210, it: {
    k1: t(20, 36, '●'), k2: t(70, 36, '●'), k3: t(120, 36, '●'), lab: n(180, 45, 280, 'capacity 3 · refill 0.5 / min'),
    m: p(20, 110, 440, '', H), nt: n(20, 168, 440, '', H)
  }, f: [
    ['The bucket starts full: 3 tokens.', 'tokens(cap)|self.tokens, self.last_min = capacity, 0', { k1: { k: 'ok' }, k2: { k: 'ok' }, k3: { k: 'ok' } }],
    ['Promo N6 spends one.', 'tokens -= 1|self.tokens -= 1', { k1: { k: 'dim', l: '' }, m: { o: 1, l: 'N6 ✓' } }],
    ['N7 and N8 spend the rest. A burst of three got through.', 'tokens -= 1|self.tokens -= 1', { k2: { k: 'dim', l: '' }, k3: { k: 'dim', l: '' }, m: { l: 'N6 ✓   N7 ✓   N8 ✓', k: 'ok' } }],
    ['N9 finds less than one token and is refused.', 'if (tokens < 1) return false|if self.tokens < 1', { m: { l: 'N6 ✓   N7 ✓   N8 ✓   N9 ✗ rate limited', k: 'bad' } }],
    ['Two minutes later a token has grown back. Refill comes from elapsed time, so no timer is needed.', 'tokens + (nowMin - lastMin) * perMin|self.tokens + (now_min - self.last_min) * self.per_min', { k1: { k: 'ok', l: '●' }, m: { k: '' }, nt: { o: 1, l: '0 + 2 min × 0.5 = 1 token' } }]
  ] },
  retry: { h: 200, it: {
    a1: t(20, 40, '1'), a2: t(170, 40, '2'), a3: t(330, 40, '3'),
    dl: p(300, 130, 160, 'dead letters', H), nt: n(20, 134, 260, '', H)
  }, f: [
    ['Attempt 1 fails at t = 0.', 'bool canRetry|def can_retry', { a1: { k: 'bad' } }],
    ['delayAfter(1) = 2⁰ = 1 minute, so attempt 2 runs at t = 1.', 'return 1 << (attempt - 1)', { a2: { k: 'bad' }, nt: { o: 1, l: 'wait 1 min' } }, [['a1', 'a2', '1 min']]],
    ['It fails too. delayAfter(2) = 2 minutes, so attempt 3 runs at t = 3.', 'return 1 << (attempt - 1)', { a3: { k: 'hot' }, nt: { l: 'wait 2 min' } }, [['a1', 'a2', '1 min'], ['a2', 'a3', '2 min']]],
    ['If attempt 3 fails, canRetry(3) is false and the delivery is parked as a dead letter.', 'attempt < maxAttempts|attempt < self.max_attempts', { a3: { k: 'bad' }, dl: { o: 1, k: 'bad' }, nt: { l: 'kept for a person or a replay job' } }, [['a1', 'a2', '1 min'], ['a2', 'a3', '2 min'], ['a3', 'dl', '']]],
    ['In the demo the gateway recovers and attempt 3 succeeds.', 'int maxAttempts = 3|max_attempts = 3', { a3: { k: 'ok' }, dl: { o: 0 }, nt: { l: 'OTP by SMS at t = 3', k: 'ok' } }, [['a1', 'a2', '1 min'], ['a2', 'a3', '2 min']]]
  ] },
  service: { h: 290, it: {
    g1: p(20, 20, 135, 'preferences'), g2: p(172, 20, 135, 'quiet hours'), g3: p(325, 20, 135, 'rate limit'),
    q1: p(20, 95, 135, 'N3 CRITICAL', H), q2: p(172, 95, 135, 'N2 NORMAL', H), q3: p(325, 95, 135, 'N1 LOW', H),
    sd: b(20, 165, 440, 60, 'tick(now)', '', H), dl: n(20, 245, 440, '', H)
  }, f: [
    ['notify() runs the gates, cheapest first. Any one can stop the message.', 'channelsFor(n.category)|channels_for(n.category)', { g1: { k: 'hot' } }, [['g1', 'g2', ''], ['g2', 'g3', '']]],
    ['Non-critical messages also face quiet hours and the bucket.', 'bool critical|critical = n.priority is Priority.CRITICAL', { g1: { k: 'ok' }, g2: { k: 'hot' }, g3: { k: 'hot' } }, [['g1', 'g2', ''], ['g2', 'g3', '']]],
    ['Survivors become one Delivery per channel on the ready queue.', 'ready.push({n, c, 1, seq++, nowMin})|self._push(Delivery(n, c, 1, self.seq, now_min))', { g2: { k: 'ok' }, g3: { k: 'ok' }, q1: { o: 1 }, q2: { o: 1 }, q3: { o: 1 } }],
    ['Promo, order and OTP arrived in that order, but the queue sorts by priority, then seq.', 'return a.seq > b.seq|heapq.heappush(self.ready, (-d.n.priority, d.seq, d))', { g1: { k: '' }, g2: { k: '' }, g3: { k: '' }, q1: { k: 'hot' } }],
    ['tick() first moves retries that are due from delayed back to ready...', 'if (it->dueMin <= nowMin)|d.due_min <= now_min', { q1: { k: '' }, sd: { o: 1, s: 'delayed → ready' } }],
    ['...then sends until the queue is empty. A failure goes to delayed or to deadLetters.', 'deadLetters.push_back(d)|self.dead_letters.append(d)', { q1: { k: 'ok' }, sd: { s: 'pop → render → send', k: 'hot' }, dl: { o: 1, l: 'failed: delayed (try later) or deadLetters (gave up)' } }]
  ] },
  main: run(380, [
    ['Promo, order and OTP arrive at t = 0. The OTP goes first; its SMS times out.', 'svc.tick(0)', 'tick t=0\n    SMS   to asha: gateway timeout\n    retry N3/SMS attempt 2 at t=1\n    PUSH  to asha: Your OTP is 4821\n    EMAIL to asha: Order #4417 has shipped'],
    ['The SMS fails again at t = 1 and gets through at t = 3.', 'svc.tick(1)|svc.tick(3)', 'tick t=1\n    SMS   to asha: gateway timeout\n    retry N3/SMS attempt 3 at t=3\ntick t=3\n    SMS   to asha: Your OTP is 4821'],
    ['23:00: the promo is held back, the OTP is not.', 'svc.tick(4)', '  notify N4 marketing LOW\n    dropped: quiet hours\n    SMS   to asha: Your OTP is 7730'],
    ['A burst of four promos: the fourth finds the bucket empty.', 'for (int i = 6|for i in range(6, 10)', '    dropped: rate limited\n    EMAIL to asha: 30% off today only\ndead letters: 0']
  ])
});
}
