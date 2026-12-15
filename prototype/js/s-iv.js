/* JobPilot 原型 · 求职者端 · 面试：日程、模拟面试、面试报告、企业的 AI 面试、面经。 */
(function () {
  'use strict';
  const JP = window.JP, { html, useState, useEffect, useRef } = JP, L = JP.L, A = JP.A, IV = JP.IV, cls = JP.cls;
  const { Ic, Btn, Lnk, Tag, Ev, Stamp, Logo, Tabs, Empty, Hd, Note, PageHead, Page, Sel, Input, Chk, Ava } = JP.UI;
  const mockLine = m => JP.WS.mockLine(m);
  const jobOf = m => L.jobName(L.job(L.app(m.appId).jobId));

  const Hub = ({ q }) => {
    const s = JP.S, tab = q.tab || 'cal', now = JP.now();
    const evs = L.events().filter(e => e.kind !== 'cal'), up = evs.filter(e => JP.D(e.at) > now), clashes = L.clashes(), clash = {}; clashes.forEach(c => { clash[c.a.id] = clash[c.b.id] = c; });
    const clashMailOf = c => { const b = c.b, a = L.app(b.appId), far = /线下/.test(b.where || ''); return JP.sp((a.contact || 'HR') + '您好：\n感谢安排' + JP.fmt.wd(b.at) + ' ' + JP.fmt.hm(b.at) + ' 的' + b.short + '。这个时间我前面还有别的安排，' + (far ? '赶不到' + b.where.split('，')[0] : '中间来不及') + '。请问能不能调整到下周一上午？给您添麻烦了。\n刘一航'); };
    const openClashModal = c => { const a = L.app(c.b.appId), mail = clashMailOf(c); if (JP.UI.MailModal) JP.modal(JP.UI.MailModal, { title: '改期邮件', to: c.b.co + ' · ' + (a.contact || 'HR'), text: mail, on: x => { A.clashSend(a.id, x); JP.toast('改期邮件已发出'); } }); else { A.clashSend(a.id, mail); JP.toast('改期邮件已发出'); } };
    const invites = s.apps.filter(a => a.invite && a.invite.st === 'open'), mocks = s.mocks.filter(m => m.done && m.kind === 'mock').sort((a, b) => (a.at < b.at ? 1 : -1)), liveApps = s.apps.filter(a => a.st !== 'end');
    const [appId, setApp] = useState((liveApps.find(a => a.ev && JP.D(a.ev.at) > now) || liveApps[0] || {}).id || ''), [n, setN] = useState('5'), [kw, setKw] = useState('');
    const live = s.mocks.find(m => m.appId === appId && !m.done && m.kind === 'mock');
    const notes = JP.NOTES.filter(x => !kw || L.co(x.co).name.includes(kw) || x.pts.some(p => p.includes(kw)));
    const days = {}; up.forEach(e => { (days[e.at.slice(0, 10)] = days[e.at.slice(0, 10)] || []).push(e); });
    return html`<${Page}>
      <${PageHead} title="面试" sub=${'接下来有 ' + up.filter(e => e.kind === 'iv').length + ' 场面试，' + up.filter(e => e.kind === 'dl').length + ' 个截止时间。练过 ' + mocks.length + ' 次模拟面试。'} />
      <${Tabs} v=${tab} on=${k => JP.go('/s/iv?tab=' + k, true)} items=${[{ k: 'cal', t: '日程', n: invites.length }, { k: 'mock', t: '模拟面试', n: mocks.length, q: 1 }, { k: 'notes', t: '面经', n: JP.NOTES.length, q: 1 }]} />
      ${tab === 'cal' ? html`<div class="cols mt16"><div>
          ${clashes.map(c => { const a = L.app(c.b.appId), mail = clashMailOf(c); return html`<div class="banner coral mb12"><${Ic} n="warning" /><div class="grow"><b>${JP.fmt.day(c.a.at)}两场面试只隔 ${c.gap} 分钟</b><span class="sm" style="margin-left:8px">${c.a.t}（${JP.fmt.hm(c.a.at)}）与 ${c.b.t}（${JP.fmt.hm(c.b.at)}）</span></div><${Btn} s="s" k="p" on=${() => { A.clashSend(a.id, mail); JP.toast('改期邮件已发出'); }}>发改期邮件<//><${Btn} s="s" on=${() => openClashModal(c)}>编辑邮件<//></div>`; })}
          ${invites.map(a => { const inv = a.invite, co = L.co(a.co).name; return html`<div class="card pad" style="background:var(--lemon-2)"><div class="row"><${Logo} co=${a.co} /><div class="grow"><b style="font-size:15.5px">${co} · ${inv.kind === 'ai' ? 'AI 面试邀请' : inv.round + '待选时间'}</b><p class="ink2 sm">${inv.kind === 'ai' ? '共 ' + inv.n + ' 道题，' + JP.fmt.mdw(inv.dl) + '前完成。正式面试，结果对企业可见。' : '有 ' + inv.slots.length + ' 个时间可选。'}</p></div><${Btn} k="p" on=${() => JP.go(inv.kind === 'ai' ? '/s/iv/formal/' + a.id : '/s/apps/' + a.id + '/prep')}>${inv.kind === 'ai' ? '开始面试' : '去选时间'}<//></div></div>`; })}
          ${Object.keys(days).length ? Object.keys(days).map(d => html`<${Hd} t=${JP.fmt.day(d)} sub=${JP.fmt.mdw(d)} />${days[d].map(e => { const c = clash[e.id]; return html`<div class="card pad-s row"><time class="mono b" style="width:52px">${JP.fmt.hm(e.at)}</time><div class="grow"><b>${e.t}</b><p class="sm mut">${e.kind === 'dl' ? '截止时间' : e.where + '，约 ' + e.dur + ' 分钟'}${e.moving ? '　已申请改期，等对方回复' : ''}</p>${c ? html`<p class="sm" style="color:var(--coral-ink)">和同一天另一场只隔 ${c.gap} 分钟。<a class="srcl" onClick=${() => openClashModal(c)}>申请改期</a></p>` : null}</div>
            ${e.kind === 'iv' ? html`<${Btn} s="s" on=${() => JP.RUN.mockStart(e.appId)}>模拟练习<//>` : null}<${Btn} s="s" on=${() => JP.go('/s/apps/' + e.appId + (e.kind === 'iv' ? '/prep' : ''))}>${e.kind === 'iv' ? '面试准备' : '打开'}<//></div>`; })}`) : html`<div class="card"><${Empty} ic="calendar-dots" t="接下来没有面试和截止时间" /></div>`}
        </div><aside><${Hd} t="这一周" sub=${JP.fmt.md(L.week(0)[0]) + '到 ' + JP.fmt.md(L.week(0)[6])} /><div class="card pad-s"><${JP.UI.WeekGrid} /></div>
          <${Note} c="plain"><p>面试和截止时间来自投递进度；${s.conns.cal.on ? '个人日程来自你连接的日历。' : '连接日历后能看到个人日程，方便发现冲突。'}</p><//></aside></div>` : null}
      ${tab === 'mock' ? html`<div class="cols mt16"><div>
          <div class="card pad"><div class="row"><b style="font-size:15.5px">开始一次模拟面试</b><span class="sp"></span><${Stamp} out=${false} /></div><p class="ink2 mt8">按你给这个岗位准备的简历和它的任职要求提问，会追问。练习记录只有你自己能看到。</p>
            <div class="row mt12 wrap"><div style="width:280px"><${Sel} v=${appId} set=${setApp} opts=${liveApps.map(a => [a.id, L.jobName(L.job(a.jobId))])} /></div><div style="width:104px"><${Sel} v=${n} set=${setN} opts=${IV.sizes} /></div><${Btn} k="p" ic="play" dis=${!appId} on=${() => live ? JP.RUN.mockStart(appId) : JP.RUN.mockStart(appId, { n })}>${live ? '继续练习' : '准备入场'}<//></div>
            ${appId ? html`<div class="row mt12"><${Lnk} go=${'/s/apps/' + appId + '/prep'}>岗位备考<//><${Lnk} go=${'/s/apps/' + appId + '/review'}>真实面试复盘<//></div>` : null}</div>
          <${Hd} t="练过的" sub=${mocks.length + ' 次'} />
          <div class="card tblw">${mocks.length ? html`<table class="tbl"><thead><tr><th>时间</th><th>岗位</th><th>结果</th><th>建议</th><th></th></tr></thead><tbody>${mocks.map(m => html`<tr class="click" onClick=${() => JP.go('/s/iv/report/' + m.id)}><td class="nw">${JP.fmt.ago(m.at)}</td><td><b>${jobOf(m)}</b><small>${m.round} · 约 ${m.dur} 分钟</small></td><td>${mockLine(m)}</td><td>${m.tips.length ? m.tips.length + ' 条' : ''}</td><td><${Ic} n="caret-right" c="s" /></td></tr>`)}</tbody></table>` : html`<${Empty} ic="chats-circle" t="还没练过" />`}</div>
        </div><aside><${Note} c="plain" title="模拟面试和企业的 AI 面试有什么不同"><p><b>模拟面试</b>是你自己发起的练习，记录只有你能看到，报告会告诉你哪里没讲清。</p><p class="mt8"><b>企业的 AI 面试</b>是企业发起的正式面试，题目由企业的面试官确认，作答记录和报告对企业可见。开始前会让你确认。</p><//></aside></div>` : null}
      ${tab === 'notes' ? html`<div class="row mt16"><div class="search" style="max-width:320px"><${Ic} n="magnifying-glass" c="m" /><${Input} v=${kw} set=${setKw} ph="搜公司，或者题目里的词" /></div><span class="sm mut">来自求职社区的分享，不是官方信息，请自己判断。</span></div>
        <div class="g2 mt16">${notes.map(x => html`<div class="card pad"><div class="row"><${Logo} co=${x.co} s="s" /><b>${L.co(x.co).name}</b><${Tag} c="plain">${x.round}<//><span class="sp"></span><${Tag} c="dash">非官方<//></div><ul class="plain mt8">${x.pts.map(p => html`<li>${p}</li>`)}</ul><p class="sm mut mt8">${x.src} · ${JP.fmt.ymd(x.at)}</p></div>`)}${notes.length ? null : html`<div class="card"><${Empty} ic="magnifying-glass" t="没有找到" /></div>`}</div>` : null}
    <//>`;
  };

  /* 企业正式面试的作答界面 */
  const FormalSession = ({ id }) => {
    const m = IV.mock(id), [t, setT] = useState(''), [typing, setTyping] = useState(true), [hint, setHint] = useState(false), [rec, setRec] = useState(false), box = useRef(), body = useRef();
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const recognition = useRef(null), [voiceError, setVoiceError] = useState('');
    const sig = m ? m.cur + ':' + m.fo + ':' + JP.sum(m.qs, q => q.turns.length) : '';
    useEffect(() => {
      setRec(false);
      setVoiceError('');
      return () => {
        const active = recognition.current;
        recognition.current = null;
        if (active) active.abort();
      };
    }, [id, sig, m?.done]);
    useEffect(() => { setTyping(true); setHint(false); const x = setTimeout(() => { setTyping(false); if (box.current) box.current.focus(); }, 750); return () => clearTimeout(x); }, [sig]);
    useEffect(() => { const el = body.current; if (el) el.scrollTop = el.scrollHeight; }, [sig, typing]);
    useEffect(() => { if (m && m.done) JP.go(m.kind === 'formal' ? '/s/iv/formal/' + m.appId : '/s/iv/report/' + m.id, true); }, [m && m.done]);
    if (!m) return html`<${Page}><${Empty} ic="chats-circle" t="没有这场面试"><${Btn} on=${() => JP.go('/s/iv')}>回面试<//><//><//>`;
    const a = L.app(m.appId), formal = m.kind === 'formal', co = L.co(a.co).name, q = m.qs[m.cur];
    const send = () => { if (!t.trim() || typing || recognition.current || !q) return; IV.answer(id, t); setT(''); };
    /* 浏览器只负责将用户的语音转成草稿，发送仍由本人确认。 */
    const speak = () => {
      if (!Recognition || typing || !q) return;
      setVoiceError('');
      try {
        if (recognition.current) { recognition.current.stop(); return; }
        const r = new Recognition();
        r.lang = 'zh-CN';
        r.interimResults = true;
        recognition.current = r;
        const done = () => {
          if (recognition.current !== r) return;
          recognition.current = null;
          setRec(false);
          box.current?.focus();
        };
        r.onresult = e => {
          if (recognition.current !== r) return;
          const transcript = Array.from(e.results, result => result[0].transcript).join('').trim();
          if (transcript) setT([t, transcript].filter(Boolean).join('\n'));
        };
        r.onerror = e => {
          if (recognition.current !== r) return;
          setVoiceError(e.error === 'no-speech' ? '没有听到回答，可以重试或打字。' : '语音转写暂不可用，请打字作答。');
          done();
        };
        r.onend = done;
        setRec(true);
        r.start();
      } catch {
        const active = recognition.current;
        recognition.current = null;
        setRec(false);
        setVoiceError('语音转写暂不可用，请打字作答。');
        box.current?.focus();
        if (active) active.abort();
      }
    };
    const voiceHint = voiceError || (rec ? '正在转写，结束后可以编辑。' : Recognition ? '浏览器语音转写可能使用在线服务。' : '当前浏览器不支持语音转写，请打字作答。');
    const hints = q ? L.myClaims().filter(c => c.tags.some(x => L.keysOf(q.key).includes(x))).slice(0, 3) : [];
    const quit = () => JP.confirm({ title: formal ? '现在提交' : '结束这次练习', body: formal ? '还有 ' + (m.qs.length - m.cur) + ' 道题没答。现在提交的话，没答的题会记为未作答，企业看得到。' : '已经答过的题会出报告，没答的不算。', ok: formal ? '提交' : '结束', k: formal ? 'd' : 'p', out: formal ? true : undefined, on: () => IV.finish(id) });
    return html`<div class="iv"><div class="iv-main">
      <div class="iv-top"><a class="ibtn" aria-label="返回" onClick=${() => JP.back('/s/iv?tab=mock', '/s/iv/mock')}><${Ic} n="arrow-left" /></a><b>${formal ? co + '的 AI 面试' : '模拟面试'}</b><span class="sm mut nw">${formal ? '' : co + ' · ' + m.round}</span>
        <${Tag} c=${formal ? 'coral' : 'plain'}>${formal ? '正式 · 结果对' + co + '可见' : '练习 · 仅自己可见'}<//><span class="sp"></span>
        <span class="iv-prog">${m.qs.map((x, i) => html`<i class=${i < m.cur ? 'd' : i === m.cur ? 'c' : ''}></i>`)}</span><span class="sm mut nw">第 ${Math.min(m.cur + 1, m.qs.length)} / ${m.qs.length} 题</span><${Btn} s="s" dis=${rec} on=${quit}>${formal ? '提交' : '结束'}<//></div>
      <div class="iv-b" ref=${body}>
        ${m.qs.map((x, i) => (i > m.cur ? null : html`${x.turns.map((tn, k) => html`<div class="iv-q"><${Ava} ch="面" /><div><small>${k ? '追问' : '第 ' + (i + 1) + ' 题 · ' + JP.SK[x.key]}</small>${tn.q}</div></div>${tn.a ? html`<div class="iv-a">${tn.a}</div>` : html`<div class="iv-a mut">跳过了</div>`}`)}`))}
        ${q ? html`<div class="iv-q"><${Ava} ch="面" /><div><small>${m.fo ? '追问' : '第 ' + (m.cur + 1) + ' 题 · ' + JP.SK[q.key]}</small>${typing ? html`<span class="typing"><i></i><i></i><i></i></span>` : m.ask}</div></div>` : null}
      </div>
      <div class="iv-f"><div class="ask"><textarea ref=${box} rows="3" placeholder=${typing ? '' : rec ? '正在转写…' : '输入你的回答'} value=${t} disabled=${!q} readOnly=${rec} onInput=${e => setT(e.target.value)} onKeyDown=${e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(); } }}></textarea>
        <button type="button" class=${cls('mic tip', rec && 'on')} data-tip=${rec ? '结束转写' : '语音回答'} aria-label=${rec ? '结束转写' : '语音回答'} disabled=${!q || typing || !Recognition} onClick=${speak}><${Ic} n="microphone" c="m" /></button>
        <button type="button" class="send" aria-label="发送" disabled=${!q || !t.trim() || typing || rec} onClick=${send}><${Ic} n="arrow-up" c="m" /></button></div>
        <p class="row sm mut mt8">Enter 发送，Shift + Enter 换行。<span role="status">${voiceHint}</span><span class="sp"></span><${Lnk} on=${() => { if (!typing && q && !recognition.current) { IV.answer(id, ''); setT(''); } }}>跳过这道题<//></p></div>
    </div>
    <aside class="iv-side">
      <h4 class="b">本场题目</h4><ol class="mt8">${m.qs.map((x, i) => html`<li class="todo-li"><span class="mono mut" style="width:16px">${i + 1}</span><span class="grow">${JP.SK[x.key]}</span>${i < m.cur ? html`<${Tag} c="plain">答过了<//>` : i === m.cur ? html`<${Tag} c="lemon">正在答<//>` : null}</li>`)}</ol>
      ${formal ? html`<${Note} c="coral" title="这是正式面试"><p>题目由${co}的面试官确认过。你的回答会原样交给对方，由面试官复核后给出结论。</p><p class="mt8">这里不提供提示。</p><//>`
        : html`<h4 class="b mt24">想不起来的时候</h4>${hint ? html`<div class="card pad-s mt8">${hints.length ? html`<p class="sm mut">这道题可以用的经历：</p>${hints.map(c => html`<p class="sm mt8">${c.text}<br /><span class="mut">${c.expName}　${JP.EV[c.ev].t}</span></p>`)}` : html`<p class="sm mut">项目经历里没有直接相关的内容，可以讲一段相近的经历。</p>`}</div>` : html`<p class="mt8"><${Btn} s="s" ic="lightbulb" dis=${!q || typing} on=${() => setHint(true)}>查看提示<//></p>`}
          <${Note} c="plain"><p>这是练习，记录只有你自己能看到，不会给任何企业。</p><//>`}
    </aside></div>`;
  };


  const PracticeRoom = ({ m }) => {
    const a = L.app(m.appId), q = m.qs[m.cur];
    const [joined, setJoined] = useState(m.qs.some(x => x.turns.length));
    const [draft, setDraft] = useState(''), [hint, setHint] = useState(false), [pip, setPip] = useState(false);
    const [camera, setCamera] = useState('off'), [mic, setMic] = useState('idle'), [listening, setListening] = useState(false);
    const [mediaMessage, setMediaMessage] = useState(''), [elapsed, setElapsed] = useState(0);
    const [reading, setReading] = useState(false);
    const alive = useRef(true), stream = useRef(null), video = useRef(null), recognition = useRef(null), utterance = useRef(null), answerBox = useRef(null);
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const canRead = !!(window.speechSynthesis && window.SpeechSynthesisUtterance);
    const stopTracks = value => value && value.getTracks().forEach(track => track.stop());

    const stopReading = () => {
      if (!utterance.current) return;
      utterance.current = null;
      window.speechSynthesis.cancel();
    };
    const stopListening = () => {
      const r = recognition.current;
      recognition.current = null;
      if (r) r.abort();
    };
    useEffect(() => {
      alive.current = true;
      return () => {
        alive.current = false;
        stopTracks(stream.current);
        stream.current = null;
        stopListening();
        stopReading();
      };
    }, []);
    useEffect(() => {
      if (!joined || m.done) return;
      const start = Date.now();
      const timer = setInterval(() => setElapsed(Math.floor((Date.now() - start) / 1000)), 1000);
      return () => clearInterval(timer);
    }, [joined, m.done]);
    useEffect(() => {
      if (m.done) JP.go('/s/iv/report/' + m.id, true);
    }, [m.done]);

    const toggleCamera = async () => {
      if (camera === 'pending') return;
      setMediaMessage('');
      if (stream.current) {
        stopTracks(stream.current);
        stream.current = null;
        video.current.srcObject = null;
        setCamera('off');
        return;
      }
      setCamera('pending');
      let feed;
      try {
        feed = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false });
        if (!alive.current) { stopTracks(feed); return; }
        const track = feed.getVideoTracks()[0];
        if (!track || track.readyState === 'ended') throw new Error('No active camera');
        stream.current = feed;
        video.current.srcObject = feed;
        track.addEventListener('ended', () => {
          if (stream.current !== feed || !alive.current) return;
          stream.current = null;
          video.current.srcObject = null;
          setCamera('off');
          setMediaMessage('摄像头已断开，可以重新开启。');
        });
        setCamera('on');
      } catch {
        stopTracks(feed);
        stream.current = null;
        if (!alive.current) return;
        setCamera('off');
        setMediaMessage('无法开启摄像头，请检查浏览器权限或设备。可以继续练习。');
      }
    };

    const checkMic = async () => {
      setMediaMessage('');
      setMic('pending');
      try {
        const feed = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
        stopTracks(feed);
        if (alive.current) setMic('ready');
      } catch {
        if (!alive.current) return;
        setMic('idle');
        setMediaMessage('无法访问麦克风。你可以检查浏览器权限或使用文字作答。');
      }
    };

    const readQuestion = () => {
      if (!canRead || !q || listening) return;
      if (reading) {
        stopReading();
        setReading(false);
        return;
      }
      const voice = new SpeechSynthesisUtterance(m.ask);
      voice.lang = 'zh-CN';
      voice.rate = 0.95;
      const done = () => {
        if (utterance.current !== voice) return;
        utterance.current = null;
        setReading(false);
      };
      voice.onend = done;
      voice.onerror = () => {
        if (utterance.current !== voice) return;
        done();
        setMediaMessage('浏览器暂时无法朗读，可以查看屏幕上的题目。');
      };
      utterance.current = voice;
      setReading(true);
      setMediaMessage('');
      window.speechSynthesis.speak(voice);
    };

    const dictate = () => {
      if (!Recognition || !q || reading) return;
      if (recognition.current) { recognition.current.stop(); return; }
      const r = new Recognition();
      const original = draft;
      recognition.current = r;
      r.lang = 'zh-CN';
      r.interimResults = true;
      r.continuous = true;
      let finalText = '';
      r.onresult = e => {
        if (recognition.current !== r) return;
        let interim = '';
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const result = e.results[i];
          if (result.isFinal) finalText += result[0].transcript;
          else interim += result[0].transcript;
        }
        setDraft([original, finalText + interim].filter(Boolean).join('\n'));
      };
      r.onerror = e => {
        if (recognition.current !== r) return;
        setMediaMessage(e.error === 'no-speech' ? '没有听到回答，可以重新说一遍或使用文字作答。' : '语音转写暂时不可用，可以继续用文字作答。');
      };
      r.onend = () => {
        if (recognition.current !== r) return;
        recognition.current = null;
        setListening(false);
        answerBox.current?.focus();
      };
      setMediaMessage('');
      try {
        r.start();
        setListening(true);
      } catch {
        recognition.current = null;
        setMediaMessage('无法开始语音转写，可以继续用文字作答。');
      }
    };

    if (m.done || !q) return null;

    const send = text => {
      if (recognition.current) return;
      stopReading();
      setReading(false);
      setDraft('');
      setHint(false);
      setMediaMessage('');
      IV.answer(m.id, text);
      if (text) answerBox.current?.focus();
    };
    const leave = () => JP.confirm({
      title: '结束这次练习？',
      body: '已提交的回答会进入报告，其余题目会标记为未作答。你也可以返回面试准备，稍后继续。',
      ok: '结束并看报告', k: 'd',
      on: () => IV.finish(m.id)
    });
    const prep = '/s/apps/' + a.id + '/prep';
    const skillQuestions = m.qs.filter(x => !IV.isWarmup(x));
    const skillIndex = skillQuestions.indexOf(q);
    const stage = !joined ? 0 : q.key === 'ivIntro' ? 1 : q.key === 'ivClose' ? 3 : 2;
    const stages = ['入场检查', '自我介绍', '岗位问答', '自由提问'].map((name, i) => ({ name, i }))
      .filter(x => x.i !== 1 || m.qs.some(item => item.key === 'ivIntro'))
      .filter(x => x.i !== 3 || m.qs.some(item => item.key === 'ivClose'));
    const topic = IV.topic(q);
    const hints = hint ? L.myClaims().filter(c => c.id === q.claim || c.tags.some(x => L.keysOf(q.key).includes(x)))
      .sort((x, y) => Number(y.id === q.claim) - Number(x.id === q.claim)).slice(0, 3) : [];
    const timer = [Math.floor(elapsed / 60), elapsed % 60].map(n => String(n).padStart(2, '0')).join(':');
    const nextText = m.cur === m.qs.length - 1 ? '提交并查看报告' : '提交回答';
    const interviewerStatus = !joined ? '等待入场' : reading ? '正在读题' : listening ? '正在听你回答' : '等待回答';

    return html`<div class="practice-room"><div class="practice-inner">
      <header class="practice-header">
        <button type="button" class="ibtn" aria-label="返回面试准备" onClick=${() => JP.go(prep)}><${Ic} n="arrow-left" /></button>
        <div class="grow"><h1>模拟面试</h1><p>${jobOf(m)}</p></div>
        <${Stamp} out=${false} />
        ${joined ? html`<time class="practice-timer mono" aria-label="本次练习用时">${timer}</time><${Btn} s="s" k="d" on=${leave}>结束练习<//>` : null}
      </header>
      <ol class="practice-stages" aria-label="面试流程">${stages.map(x => html`<li class=${cls(x.i < stage && 'done', x.i === stage && 'active')} aria-current=${x.i === stage ? 'step' : null}><span></span>${x.name}</li>`)}</ol>
      <div class=${cls('practice-video', pip && 'pip')}>
        <section class="practice-tile practice-interviewer" aria-label="面试官画面">
          <div class="practice-avatar" aria-hidden="true">面试</div>
          <span class="practice-tile-name">面试官</span>
          <span class="practice-tile-status"><i></i>${interviewerStatus}</span>
        </section>
        <section class="practice-tile practice-self" aria-label="我的摄像头预览">
          <video ref=${video} autoPlay muted playsInline hidden=${camera !== 'on'}></video>
          ${camera !== 'on' ? html`<div class="practice-self-empty"><span class="practice-self-avatar" aria-hidden="true">${JP.me.ch || '我'}</span><small>${camera === 'pending' ? '等待摄像头授权' : '摄像头已关闭'}</small></div>` : null}
          <span class="practice-tile-name">我</span>
        </section>
      </div>
      <div class="practice-controls">
        <${Btn} s="s" dis=${camera === 'pending'} on=${toggleCamera}>${camera === 'on' ? '关闭摄像头' : camera === 'pending' ? '正在开启摄像头' : '开启摄像头'}<//>
        ${joined ? html`<${Btn} s="s" ic="microphone" cl=${listening ? 'practice-listening' : ''} dis=${!Recognition || reading} on=${dictate}>${listening ? '结束转写' : '语音作答'}<//>`
          : html`<${Btn} s="s" ic="microphone" dis=${mic === 'pending'} on=${checkMic}>${mic === 'pending' ? '正在检查麦克风' : mic === 'ready' ? '麦克风可用' : '检查麦克风'}<//>`}
        <span class="sp"></span>
        <span class="sm mut">摄像头仅在本机预览</span>
        <${Btn} s="s" on=${() => setPip(!pip)}>${pip ? '并排视图' : '大小窗'}<//>
      </div>
      <div class="practice-feedback sm" role="status">${mediaMessage || (listening ? '正在转写，说完后可以编辑文字。' : '')}</div>
      ${!joined ? html`<section class="practice-lobby card pad">
        <div class="grow"><h2>准备好就开始</h2><p class="ink2">${skillQuestions.length} 道岗位题，每题最多追问两次。可以直接打字，也可以在浏览器支持时用语音作答。</p></div>
        <${Lnk} go=${prep}>查看备考资料<//><${Btn} k="p" ic="play" on=${() => { setJoined(true); setMediaMessage(''); }}>进入面试<//>
      </section>` : html`<section class="practice-answer card pad">
        <div class="practice-question-head">
          <p class="practice-eyebrow">${IV.isWarmup(q) ? topic : '第 ' + (skillIndex + 1) + ' / ' + skillQuestions.length + ' 题 · ' + topic}</p>
          ${m.fo ? html`<${Tag} c="lemon">追问 ${m.fo} / 2<//>` : null}
          <span class="sp"></span>
          ${canRead ? html`<${Btn} s="xs" dis=${listening} on=${readQuestion}>${reading ? '停止朗读' : '朗读题目'}<//>` : null}
          ${!IV.isWarmup(q) || q.key === 'ivIntro' ? html`<${Btn} s="xs" ic="lightbulb" on=${() => setHint(!hint)}>${hint ? '收起提示' : '看提示'}<//>` : null}
        </div>
        <h2 class="practice-question" aria-live="polite">${m.ask}</h2>
        ${hint ? html`<div class="practice-hint">${q.key === 'ivIntro'
          ? html`<p>${a.ws.intro || '按「我是谁 → 最近做过什么 → 为什么想做这个岗位」组织开场。'} <${Lnk} go=${prep}>编辑自我介绍<//></p>`
          : hints.length ? hints.map(c => html`<p><b>${c.expName}</b>　${c.text}</p>`) : html`<p>没有直接相关的项目，可以选一段相近的经历，说清你负责的部分和结果。</p>`}</div>` : null}
        <label class="practice-answer-label" for="practice-answer">你的回答</label>
        <textarea id="practice-answer" class="ta" ref=${answerBox} rows="2" value=${draft} readOnly=${listening}
          placeholder=${listening ? '正在听你说话…' : '说清你做了什么，以及结果如何。'}
          onInput=${e => setDraft(e.target.value)}
          onKeyDown=${e => {
            if (e.key !== 'Enter' || !(e.ctrlKey || e.metaKey) || e.isComposing || !draft.trim() || listening) return;
            e.preventDefault();
            send(draft);
          }}></textarea>
        <div class="practice-answer-actions">
          <p class="sm mut">${Recognition ? '语音由浏览器转写，可能使用在线服务。' : '此浏览器不支持语音转写，可以打字作答。'}</p>
          <span class="sp"></span>
          <${Btn} s="s" dis=${listening} on=${() => send('')}>${m.fo ? '跳过本次追问' : '跳过'}<//>
          <${Btn} k="p" dis=${!draft.trim() || listening} on=${() => send(draft)}>${nextText}<//>
        </div>
      </section>`}
    </div></div>`;
  };

  const Session = ({ id }) => {
    const m = IV.mock(id);
    if (!m) return html`<${Page}><${Empty} ic="chats-circle" t="没有这场面试"><${Btn} on=${() => JP.go('/s/iv')}>回面试<//><//><//>`;
    return m.kind === 'formal' ? html`<${FormalSession} id=${id} />` : html`<${PracticeRoom} key=${id} m=${m} />`;
  };

  const Report = ({ id }) => {
    const m = IV.mock(id); if (!m || !m.done) return html`<${Page}><${Empty} ic="clipboard-text" t="这份报告还没生成"><${Btn} on=${() => JP.go('/s/iv?tab=mock')}>回模拟面试<//><//><//>`;
    const a = L.app(m.appId), sum = IV.sum(m), prev = m.kind === 'mock' ? IV.prev(m) : null, formal = m.kind === 'formal';
    const cmp = prev ? m.qs.filter(q => !IV.isWarmup(q) && IV.answered(q)).flatMap(q => {
      const p = prev.qs.find(x => x.key === q.key && IV.answered(x));
      return p ? [{ key: q.key, was: IV.practiceGrade(p), now: IV.practiceGrade(q) }] : [];
    }) : [];
    return html`<${Page}>
      <${PageHead} back=${() => JP.back('/s/iv?tab=mock')} crumb=${[['面试', '/s/iv?tab=mock'], [formal ? 'AI 面试作答记录' : '模拟面试报告']]} title=${formal ? 'AI 面试作答记录' : '模拟面试报告'} sub=${jobOf(m) + '　' + m.round + '　' + JP.fmt.mdw(m.at) + ' ' + JP.fmt.hm(m.at) + '　约 ' + m.dur + ' 分钟'}>
        <${Stamp} out=${formal} /><${Btn} on=${() => JP.go('/s/apps/' + a.id + '/prep')}>回面试准备<//>${formal ? null : html`<${Btn} k="p" ic="play" on=${() => JP.RUN.mockStart(a.id, { n: m.qs.filter(q => !IV.isWarmup(q)).length || 5 })}>重新练习<//>`}<//>
      ${formal ? html`<div class="banner plain"><${Ic} n="info" />这是你在正式面试里的回答。结论由${L.co(a.co).name}的面试官复核后给出，结果会同步到投递进度。</div>` : html`<div class="cols">
        <div><div class="practice-score"><div style="background:var(--mint-2)"><b>${sum.good}</b><small>讲清楚了</small></div><div style="background:var(--lemon-2)"><b>${sum.weak}</b><small>不够具体</small></div><div style="background:var(--coral-2)"><b>${sum.miss}</b><small>没答到点上</small></div><div class="card"><b>${sum.unanswered}</b><small>未作答</small></div></div>
          ${cmp.length ? html`<div class="card pad-s mt12"><p class="b">同岗位上一次练习<span class="sm mut" style="font-weight:400;margin-left:8px">${JP.fmt.md(prev.at)}那次</span></p><div class="chips mt8">${cmp.map(c => html`<span class=${cls('tag', c.now === c.was ? 'plain' : ({ good: 2, weak: 1, miss: 0 })[c.now] > ({ good: 2, weak: 1, miss: 0 })[c.was] ? 'mint' : 'coral')}>${JP.SK[c.key]}：${JP.GRADE[c.was].t} → ${JP.GRADE[c.now].t}</span>`)}</div></div>` : null}</div>
        <div><div class="card pad-s"><p class="b">改进建议</p>${m.tips.length ? m.tips.map(tp => { const tk = tp.task && JP.by(JP.S.tasks, tp.task); return html`<div class="todo-li"><${Ic} n=${tp.kind === 'evidence' ? 'upload-simple' : 'repeat'} /><div class="grow"><p>${tp.t}</p><small>${tp.why}</small></div>
            ${tp.kind === 'evidence' && tp.claim && L.claim(tp.claim) && L.claim(tp.claim).c.ev === 'self' ? html`<${Btn} s="xs" on=${() => JP.UI.addEvidence(tp.claim)}>补充材料<//>` : null}${tk ? html`<${Tag} c="plain">${tk.done ? '已做完' : '已在计划里'}<//>` : html`<${Btn} s="xs" k="p" on=${() => { IV.tipToTask(m.id, tp.id); JP.toast('已加入提升计划'); }}>加入计划<//>`}</div>`; }) : html`<p class="sm mut mt8">${sum.good + sum.weak + sum.miss ? '本场没有新的改进任务。' : '答过岗位题后，这里会给出改进建议。'}</p>`}</div></div></div>`}
      <${Hd} t="逐题" sub=${formal ? '' : '每条评价都指到你的原话'} />
      ${m.qs.map((q, i) => {
        const g = formal ? IV.qGrade(q) : IV.practiceGrade(q), warmup = IV.isWarmup(q), answered = IV.answered(q);
        const turns = q.turns.length ? q.turns.map((tn, k) => html`<div class="mt12">
          <p class="sm mut">${k ? '追问 ' + k : '主问题'}</p><p class="b">${tn.q}</p>
          <p class="quote mt8">${tn.a || '未作答'}</p>
          ${formal || warmup || !tn.a ? null : html`<p class="row wrap g6 mt8"><${Tag} c=${JP.GRADE[tn.g].c}>${JP.GRADE[tn.g].t}<//>${tn.why.map(w => html`<span class="sm ink2">${w}</span>`)}</p>`}
        </div>`) : html`<p class="mut mt8">${q.q}</p>`;
        if (formal) return html`<div class="card pad"><div class="row"><span class="num">${i + 1}</span><b>${IV.topic(q)}</b></div>${turns}</div>`;
        return html`<details class="card pad practice-report-card" open=${answered && !warmup && g !== 'good'}>
          <summary><span class="grow"><b>${IV.topic(q)}</b><span class="sm mut"> · ${q.q}</span></span>
            ${q.turns.length > 1 ? html`<span class="sm mut nw">${q.turns.length - 1} 次追问</span>` : null}
            <${Tag} c=${answered && !warmup ? JP.GRADE[g].c : 'plain'}>${!answered ? '未作答' : warmup ? '已作答' : JP.GRADE[g].t}<//>
            <span class="practice-chevron"><${Ic} n="caret-right" c="s" /></span>
          </summary>
          ${turns}
          ${warmup ? null : html`<div class="mt12"><${Btn} s="s" ic="repeat" on=${() => JP.RUN.mockStart(a.id, { retry: q })}>重练这道题<//></div>`}
        </details>`;
      })}
    <//>`;
  };

  /* 企业的 AI 面试：开始前确认可见范围 */
  const Formal = ({ appId }) => {
    const a = L.app(appId), [ok, setOk] = useState(false);
    if (!a) return html`<${Page}><${Empty} t="没有这条投递" /><//>`;
    const co = L.co(a.co).name, job = L.job(a.jobId), inv = a.invite, done = JP.S.mocks.find(m => m.appId === appId && m.kind === 'formal' && m.done), live = JP.S.mocks.find(m => m.appId === appId && m.kind === 'formal' && !m.done);
    if (done) return html`<${Page} narrow=${true}><div class="card pad" style="margin-top:40px"><div class="empty"><i style="border-style:solid;border-color:var(--ink);background:var(--mint);color:var(--ink)"><${Ic} n="check" c="l" /></i><b style="font-size:18px">作答记录已提交给${co}</b><span>面试官复核之后，结果会同步到投递进度，也会出现在首页的待办里。</span>
      <div class="row mt12"><${Btn} k="p" on=${() => JP.go('/s/apps/' + appId)}>回岗位工作区<//><${Btn} on=${() => JP.go('/s/iv/report/' + done.id)}>查看作答记录<//></div></div></div><//>`;
    if (!inv || inv.kind !== 'ai') return html`<${Page} narrow=${true}><div class="card"><${Empty} ic="microphone-stage" t=${co + '还没有发来 AI 面试邀请'} sub="收到邀请后会出现在首页的待办里。"><${Btn} on=${() => JP.go('/s/apps/' + appId + '/prep')}>面试准备<//><//></div><//>`;
    return html`<${Page} narrow=${true}>
      <${PageHead} crumb=${[['面试', '/s/iv'], [co]]} title=${co + '的 AI 面试'} sub=${job.short || job.title}><${Stamp} out=${true} /><//>
      <div class="card pad"><${JP.UI.Kv} rows=${[['题量', inv.n + ' 道题，每道可能追问一到两次'], ['时长', '约 ' + (inv.min || 30) + ' 分钟，开始后请一次做完'], ['截止', JP.fmt.mdw(inv.dl) + ' ' + JP.fmt.hm(inv.dl)], ['题目', '由' + co + '的面试官确认，围绕你投递时的简历']]} />
        <hr class="hr" /><${Note} c="coral" title="谁能看到"><p>这是正式面试。你的作答记录和整理出的报告，对${co}这个职位的招聘团队可见：HR、用人经理、被安排的面试官。报告只整理你的回答，是否通过由面试官和用人经理决定。</p><p class="mt8">你之前的模拟面试记录对方看不到。</p><//>
        <p class="mt16"><${Chk} on=${ok} set=${setOk}>我知道这场面试的作答记录对${co}可见<//></p>
        <div class="row mt16"><${Btn} k="p" ic="play" dis=${!ok && !live} on=${() => { const id = live ? live.id : IV.start(appId, { formal: true }); JP.go('/s/iv/mock/' + id); }}>${live ? '接着答' : '开始面试'}<//><${Btn} on=${() => JP.RUN.mockStart(appId)}>模拟练习<//><span class="sp"></span><${Lnk} go=${'/s/apps/' + appId + '/prep'}>面试准备<//></div></div>
    <//>`;
  };

  JP.page('s/iv/mock/:id', Session, { asst: false, ctx: () => ({ key: 'iv', label: '' }) });
  JP.page('s/iv/report/:id', Report, { ctx: p => { const m = IV.mock(p.id); return { key: m ? 'app:' + m.appId : 'iv', appId: m && m.appId, jobId: m && L.app(m.appId).jobId, label: m ? jobOf(m) : '', sug: ['查找经历材料', '下一步该做什么'] }; } });
  JP.page('s/iv/formal/:appId', Formal, { ctx: p => ({ key: 'app:' + p.appId, appId: p.appId, label: '' }) });
  JP.page('s/iv', Hub, { ctx: () => ({ key: 'iv', label: '', sug: ['查看本周日程', '准备下一场面试'] }) });
})();
