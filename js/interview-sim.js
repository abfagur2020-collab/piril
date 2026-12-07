/**
 * PirilInterview — Savunma Sanayi Mülakat Simülasyonu Motoru (Hafta 3 / P1-P2)
 * Konu etiketli filtreleme, süre sayacı, ipucu kapalı sınav modu ve detaylı Mülakat Karnesi.
 */
(function (root) {
  'use strict';

  var TOPICS = ['tumu', 'guc', 'motor', 'analog', 'emi', 'sayisal'];
  var TOPIC_LABELS = {
    tumu: 'Tümü',
    guc: 'Güç Elektroniği',
    motor: 'Motor & Sürücü',
    analog: 'Analog Devreler',
    emi: 'EMI / EMC & Filtre',
    sayisal: 'Sayısal & Haberleşme'
  };

  var TOPIC_KEYWORDS = {
    emi: ['emi', 'emc', 'esd', 'ortak mod', 'bobin', 'ferrit', 'filtre', 'parazit', 'topraklama', 'snubber', 'gurultu'],
    guc: ['buck', 'boost', 'flyback', 'cuk', 'regulator', 'ldo', 'smps', 'zener', 'dc-dc', 'donusturucu', 'mosfet', 'igbt', 'duty', 'verim', 'ccm', 'dcm'],
    motor: ['bldc', 'pmsm', 'dc motor', 'asenkron', 'senkron', 'kutup', 'foc', 'h-kopru', 'back-emf', 'tork', 'devir', 'motor'],
    analog: ['op-amp', 'opamp', 'push-pull', 'kirpici', 'rlc', 'rc', 'rezonans', 'bode', 'faz payi', 'kazanc', 'bjt', 'transistor', 'diyot'],
    sayisal: ['i2c', 'spi', 'uart', 'can', 'boole', 'ikiye tumleyen', 'karnaugh', 'flip-flop', 'adc', 'dac', 'lojik', 'ikili']
  };
  var TOPIC_PRIORITY = ['emi', 'motor', 'sayisal', 'guc', 'analog'];

  function normalizeText(str) {
    if (!str) return '';
    return String(str)
      .replace(/İ/g, 'i').replace(/I/g, 'i').replace(/ı/g, 'i')
      .replace(/Ğ/g, 'g').replace(/ğ/g, 'g').replace(/Ü/g, 'u').replace(/ü/g, 'u')
      .replace(/Ş/g, 's').replace(/ş/g, 's').replace(/Ö/g, 'o').replace(/ö/g, 'o')
      .replace(/Ç/g, 'c').replace(/ç/g, 'c').replace(/²/g, '2').toLowerCase();
  }

  function hasKeyword(haystack, kw) {
    var k = normalizeText(kw);
    if (!k) return false;
    if (k.length <= 3 && /^[a-z0-9]+$/.test(k)) return new RegExp('(^|[^a-z0-9])' + k + '([^a-z0-9]|$)').test(haystack);
    return haystack.indexOf(k) !== -1;
  }

  function classifyQuestion(q) {
    if (!q || typeof q !== 'object') return 'guc';
    var combined = normalizeText((q.q || '') + ' ' + (q.f || ''));
    var bestTopic = null, bestScore = 0;
    for (var i = 0; i < TOPIC_PRIORITY.length; i++) {
      var tk = TOPIC_PRIORITY[i], kws = TOPIC_KEYWORDS[tk], score = 0;
      for (var j = 0; j < kws.length; j++) {
        if (hasKeyword(combined, kws[j])) score += kws[j].length >= 5 ? 2 : 1;
      }
      if (score > bestScore) { bestScore = score; bestTopic = tk; }
    }
    return bestTopic || (q.topic && TOPICS.indexOf(q.topic) > 0 ? q.topic : 'guc');
  }

  function shuffleArray(arr, rng) {
    var copy = arr.slice(), rand = typeof rng === 'function' ? rng : Math.random;
    for (var i = copy.length - 1; i > 0; i--) {
      var j = Math.floor(rand() * (i + 1)), tmp = copy[i];
      copy[i] = copy[j]; copy[j] = tmp;
    }
    return copy;
  }

  function extractLastUnitQuestions(units, lessons) {
    if (!Array.isArray(units) || !units.length) return [];
    var lastIdx = units.length - 1;
    var targetLessons = Array.isArray(lessons) ? lessons.filter(function (l) { return l.unit === lastIdx; }) : [];
    var out = [];
    for (var i = 0; i < targetLessons.length; i++) {
      var l = targetLessons[i], qs = Array.isArray(l.qs) ? l.qs : [];
      for (var j = 0; j < qs.length; j++) {
        var clone = Object.assign({}, qs[j]);
        clone.id = l.id + '-' + (j + 1);
        clone.lessonName = l.name || '';
        clone.topic = classifyQuestion(clone);
        out.push(clone);
      }
    }
    return out;
  }

  function getInterviewQuestions(units, lessons, topic, count, rng) {
    var selected = topic && TOPICS.indexOf(topic) !== -1 ? topic : 'tumu';
    var limit = typeof count === 'number' && count >= 0 ? Math.floor(count) : 10;
    var pool = extractLastUnitQuestions(units, lessons);
    if (selected !== 'tumu') pool = pool.filter(function (q) { return q.topic === selected; });
    return limit > 0 ? shuffleArray(pool, rng).slice(0, limit) : [];
  }

  function createSession(questions, durationSec) {
    var list = Array.isArray(questions) ? questions.map(function (q, i) {
      var c = Object.assign({}, q);
      if (!c.id) c.id = 'iq-' + i;
      if (!c.topic || TOPICS.indexOf(c.topic) <= 0) c.topic = classifyQuestion(c);
      return c;
    }) : [];
    var dur = typeof durationSec === 'number' && durationSec > 0 ? Math.floor(durationSec) : 600;
    var startedAt = Date.now(), timerHandle = null;

    var session = {
      id: 'sim_' + startedAt,
      questions: list,
      durationSec: dur,
      hintsDisabled: true,
      startedAt: startedAt,
      finishedAt: null,
      finished: false,
      endedEarly: false,
      currentIndex: 0,
      answers: {},
      getElapsedSec: function (nowMs) {
        var ref = session.finishedAt !== null ? session.finishedAt : (nowMs != null ? nowMs : Date.now());
        return Math.min(session.durationSec, Math.max(0, Math.floor((ref - session.startedAt) / 1000)));
      },
      getRemainingSec: function (nowMs) {
        return Math.max(0, session.durationSec - session.getElapsedSec(nowMs));
      },
      isExpired: function (nowMs) { return session.getRemainingSec(nowMs) <= 0; },
      recordAnswer: function (indexOrId, choice, nowMs, isCorrectOverride) {
        if (session.finished) return null;
        var ts = nowMs != null ? nowMs : Date.now();
        if (session.isExpired(ts)) { session.finish(ts, false); return null; }
        var qIndex = typeof indexOrId === 'number' ? indexOrId : session.questions.findIndex(function (x) { return x.id === indexOrId; });
        var q = session.questions[qIndex];
        if (!q) return null;
        var correct = typeof isCorrectOverride === 'boolean' ? isCorrectOverride : (choice === q.a);
        var rec = { questionId: q.id, index: qIndex, selected: choice, correct: correct, answeredAt: ts };
        session.answers[q.id] = rec;
        session.currentIndex = qIndex;
        return rec;
      },
      finish: function (nowMs, endedEarly) {
        if (session.finished) return session;
        var ts = nowMs != null ? nowMs : Date.now();
        session.finished = true;
        session.finishedAt = ts;
        session.endedEarly = typeof endedEarly === 'boolean' ? endedEarly : session.getRemainingSec(ts) > 0;
        session.stopTimer();
        return session;
      },
      startTimer: function (onTick, onExpire) {
        session.stopTimer();
        if (session.finished) return;
        timerHandle = setInterval(function () {
          var rem = session.getRemainingSec();
          if (typeof onTick === 'function') onTick(rem, session.getElapsedSec());
          if (rem <= 0) { session.finish(Date.now(), false); if (typeof onExpire === 'function') onExpire(session); }
        }, 1000);
        if (timerHandle && typeof timerHandle.unref === 'function') timerHandle.unref();
      },
      stopTimer: function () { if (timerHandle !== null) { clearInterval(timerHandle); timerHandle = null; } }
    };
    return session;
  }

  function gradeSession(session, nowMs) {
    if (!session || !Array.isArray(session.questions)) {
      return { scorePct: 0, correct: 0, total: 0, elapsedSec: 0, topicBreakdown: {}, verdict: 'Tekrar Gerekli', weakTopics: [], wrongIds: [] };
    }
    var qs = session.questions, ans = session.answers || {}, total = qs.length, correct = 0, wrongIds = [], tb = {};
    for (var i = 0; i < total; i++) {
      var q = qs[i], qid = q.id || ('iq-' + i), tk = q.topic || classifyQuestion(q);
      if (!tb[tk]) tb[tk] = { topic: tk, label: TOPIC_LABELS[tk] || tk, total: 0, correct: 0, wrong: 0, pct: 0 };
      tb[tk].total++;
      if (ans[qid] && ans[qid].correct === true) { correct++; tb[tk].correct++; }
      else { tb[tk].wrong++; wrongIds.push(qid); }
    }
    var weakTopics = [];
    Object.keys(tb).forEach(function (k) {
      tb[k].pct = tb[k].total ? Math.round((tb[k].correct / tb[k].total) * 100) : 0;
      if (tb[k].pct < 70) weakTopics.push(k);
    });
    weakTopics.sort(function (a, b) { return tb[a].pct - tb[b].pct; });
    var scorePct = total ? Math.round((correct / total) * 100) : 0;
    var verdict = scorePct >= 80 ? 'Hazır' : (scorePct >= 55 ? 'Geliştirilmeli' : 'Tekrar Gerekli');
    return {
      scorePct: scorePct,
      correct: correct,
      total: total,
      elapsedSec: typeof session.getElapsedSec === 'function' ? session.getElapsedSec(nowMs) : 0,
      topicBreakdown: tb,
      verdict: verdict,
      weakTopics: weakTopics,
      wrongIds: wrongIds
    };
  }

  var api = {
    TOPICS: TOPICS,
    TOPIC_LABELS: TOPIC_LABELS,
    classifyQuestion: classifyQuestion,
    getInterviewQuestions: getInterviewQuestions,
    createSession: createSession,
    gradeSession: gradeSession
  };
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.PirilInterview = api;
}(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this)));
