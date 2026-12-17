(function () {
    const btn = document.querySelector('#start-btn');
    if (!btn) return;
    const statusText = document.querySelector('#status-text');
    const panel = document.querySelector('#results-panel');
    const container = document.querySelector('#topics-container');
    const closedBar = document.querySelector('#closed-bar');
    const totalRounds = parseInt(btn.dataset.totalRounds, 10);
    let source = null;
    let selectedTopicId = null;

    function typewrite(el, text, speed, done) {
        el.textContent = '';
        let i = 0;
        (function tick() {
            if (i < text.length) {
                el.textContent += text[i++];
                setTimeout(tick, speed);
            } else if (done) {
                done();
            }
        })();
    }

    const WINDOWS = {
        'window-generator': 'ГЕНЕРАТОР',
        'window-critic': 'КРИТИК',
        'window-judge': 'СУДДЯ'
    };
    const STORE_KEY = 'debate-windows-state';

    function loadState() {
        try { return JSON.parse(localStorage.getItem(STORE_KEY)) || {}; }
        catch (e) { return {}; }
    }
    function saveState(s) {
        try { localStorage.setItem(STORE_KEY, JSON.stringify(s)); }
        catch (e) {}
    }
    const state = loadState();

    function renderClosedBar() {
        if (!closedBar) return;
        closedBar.textContent = '';
        Object.keys(WINDOWS).forEach(function (id) {
            if (!(state[id] && state[id].closed)) return;
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'win-btn me-2';
            b.textContent = '[+ ' + WINDOWS[id] + ']';
            b.addEventListener('click', function () {
                state[id] = { collapsed: false, closed: false };
                saveState(state);
                applyWindow(id);
            });
            closedBar.appendChild(b);
        });
    }

    function applyWindow(id) {
        const win = document.querySelector('#' + id);
        if (!win) return;
        const col = win.closest('[class*="col-"]');
        const s = state[id] || {};
        win.classList.toggle('collapsed', !!s.collapsed);
        if (col) col.classList.toggle('d-none', !!s.closed);
        const c = win.querySelector('[data-action="collapse"]');
        if (c) c.textContent = s.collapsed ? '[+]' : '[–]';
        renderClosedBar();
    }

    document.querySelectorAll('.win-btn[data-target]').forEach(function (b) {
        b.addEventListener('click', function () {
            const id = b.dataset.target;
            const win = document.querySelector('#' + id);
            const s = state[id] || { collapsed: false, closed: false };
            if (b.dataset.action === 'collapse') {
                s.collapsed = !s.collapsed;
            } else if (b.dataset.action === 'close') {
                s.closed = true;
            } else if (b.dataset.action === 'expand') {
                const open = win.classList.toggle('expanded');
                b.textContent = open ? '[⤡]' : '[⤢]';
                return;
            }
            state[id] = s;
            saveState(state);
            applyWindow(id);
        });
    });
    Object.keys(WINDOWS).forEach(applyWindow);

    function bodyOf(agent) {
        return document.querySelector('.agent-window-body[data-agent="' + agent + '"]');
    }
    function setStep(agent, text) {
        const el = document.querySelector('#window-' + agent + ' .step-status');
        if (el) el.textContent = text;
    }
    function addMessage(agent, text) {
        const body = bodyOf(agent);
        if (!body) return;
        const div = document.createElement('div');
        div.className = 'agent-msg';
        div.style.whiteSpace = 'pre-wrap';
        body.appendChild(div);
        typewrite(div, text, 6, function () { body.scrollTop = body.scrollHeight; });
    }

    function renderTopic(t) {
        const col = document.createElement('div');
        col.className = 'col-md-6';
        const card = document.createElement('div');
        card.className = 'agent-window p-3';

        const h = document.createElement('h5');
        h.className = 'fw-bold';
        h.textContent = t.title;
        const meta = document.createElement('div');
        meta.className = 'small font-monospace mb-2';
        meta.textContent = 'КОЛО ' + (t.round || '') + ' · ' + t.difficulty +
            ' · ОЦІНКА: ' + (t.score !== null && t.score !== undefined ? t.score + '/10' : '—');
        const why = document.createElement('p');
        why.textContent = t.why;
        const crit = document.createElement('p');
        crit.className = 'small text-muted';
        crit.textContent = 'Критик: ' + (t.critic_comment || '—');

        const like = document.createElement('button');
        like.className = 'btn-brutal me-2';
        like.textContent = t.is_liked ? '[ LIKED ]' : '[ LIKE ]';
        if (t.is_liked) {
            like.style.background = '#000';
            like.style.color = '#fff';
        }
        like.title = 'Лайкнути тему (ШІ візьме її як орієнтир для наступних кіл)';
        like.addEventListener('click', function () { likeTopic(t.db_id, like); });

        const pin = document.createElement('button');
        pin.className = 'btn-brutal';
        pin.textContent = t.is_pinned ? 'ДОДАНО' : 'ДОДАТИ';
        pin.title = t.is_pinned ? 'Закріплено в обрані' : 'Додати тему до закріплених';
        pin.disabled = !!t.is_pinned;
        pin.addEventListener('click', function () { pinTopic(t.db_id, pin, col); });

        const sel = document.createElement('button');
        sel.className = 'btn-brutal ms-2';
        sel.style.marginTop = '0.5rem';
        sel.textContent = t.db_id === selectedTopicId ? '[ ОБРАНО ]' : '[ ОБРАТИ ]';
        if (t.db_id === selectedTopicId) {
            card.style.outline = '3px solid #000';
        }
        sel.addEventListener('click', function () {
            document.querySelectorAll('.topic-sel-btn').forEach(function (b) {
                b.textContent = '[ ОБРАТИ ]';
                const parentCard = b.closest('.agent-window');
                if (parentCard) parentCard.style.outline = '';
            });
            selectedTopicId = t.db_id;
            sel.textContent = '[ ОБРАНО ]';
            card.style.outline = '3px solid #000';
        });
        sel.classList.add('topic-sel-btn');

        card.append(h, meta, why, crit, like, pin, sel);
        col.appendChild(card);
        container.appendChild(col);
    }

    function getCookie(name) {
        let cookieValue = null;
        if (document.cookie && document.cookie !== '') {
            const cookies = document.cookie.split(';');
            for (let i = 0; i < cookies.length; i++) {
                const cookie = cookies[i].trim();
                if (cookie.substring(0, name.length + 1) === (name + '=')) {
                    cookieValue = decodeURIComponent(cookie.substring(name.length + 1));
                    break;
                }
            }
        }
        return cookieValue;
    }

    function pinTopic(id, button, col) {
        const url = btn.dataset.pinUrlTemplate.replace('/0/', '/' + id + '/');
        const csrfToken = btn.dataset.csrf || getCookie('csrftoken');
        fetch(url, {
            method: 'POST',
            headers: {
                'X-CSRFToken': csrfToken,
                'X-Requested-With': 'XMLHttpRequest'
            }
        })
            .then(function (r) {
                if (!r.ok || r.redirected) throw new Error(r.status);
                return r.json();
            })
            .then(function (data) {
                if (data.pinned) {
                    button.textContent = 'ДОДАНО';
                    container.prepend(col);
                } else {
                    button.textContent = 'ДОДАТИ';
                }
            })
            .catch(function () { button.textContent = 'ПОМИЛКА, СПРОБУЙ ЩЕ'; });
    }

    function likeTopic(id, button) {
        if (!btn.dataset.likeUrlTemplate) return;
        const url = btn.dataset.likeUrlTemplate.replace('/0/', '/' + id + '/');
        const csrfToken = btn.dataset.csrf || getCookie('csrftoken');
        fetch(url, {
            method: 'POST',
            headers: {
                'X-CSRFToken': csrfToken,
                'X-Requested-With': 'XMLHttpRequest'
            }
        })
            .then(function (r) {
                if (!r.ok || r.redirected) throw new Error(r.status);
                return r.json();
            })
            .then(function (data) {
                if (data.liked) {
                    button.textContent = '[ LIKED ]';
                    button.style.background = '#000';
                    button.style.color = '#fff';
                } else {
                    button.textContent = '[ LIKE ]';
                    button.style.background = '';
                    button.style.color = '';
                }
            })
            .catch(function () { button.textContent = 'ПОМИЛКА'; });
    }

    function showPanel() { panel.classList.add('active'); }

    function finishRound(round) {
        const feedbackBox = document.querySelector('#intervention-box');
        const feedbackRoundNum = document.querySelector('#feedback-round-num');
        if (round >= totalRounds) {
            btn.disabled = true;
            btn.textContent = 'ДЕБАТИ ЗАВЕРШЕНО';
            statusText.textContent = 'ЗАВЕРШЕНО';
            if (feedbackBox) feedbackBox.classList.add('d-none');
        } else {
            btn.disabled = false;
            btn.dataset.nextRound = round + 1;
            btn.textContent = 'ПОЧАТИ КОЛО ' + (round + 1);
            statusText.textContent = 'КОЛО ' + round + ' ГОТОВЕ';
            if (feedbackBox) feedbackBox.classList.remove('d-none');
            if (feedbackRoundNum) feedbackRoundNum.textContent = round + 1;
        }
    }
    function friendlyError(raw) {
        const t = String(raw || '').toLowerCase();
        if (/429|rate.?limit|quota|exhausted|too many requests|tokens per day|tpd/.test(t)) {
            return 'Ліміт запитів до ШІ вичерпано. Зачекайте хвилину та спробуйте ще раз.';
        }
        if (/json_validate_failed|failed to validate json|invalid_request_error/.test(t)) {
            return 'ШІ повернув відповідь у некоректному форматі. Натисніть кнопку, щоб повторити спробу.';
        }
        if (/усі ші-провайдери недоступні|all providers|недоступні/.test(t)) {
            return 'Усі ШІ-провайдери тимчасово недоступні. Будь ласка, натисніть "Повторити", щоб спробувати ще раз.';
        }
        if (/з’єднання перервано|failed to fetch|networkerror/.test(t)) {
            return 'З’єднання з сервером перервано. Натисніть кнопку, щоб повторити.';
        }
        return 'Сталася помилка під час генерації. Будь ласка, спробуйте ще раз.';
    }

    function start() {
        const round = parseInt(btn.dataset.nextRound, 10);
        if (Number.isNaN(round)) {
            statusText.textContent = 'ПОМИЛКА: НЕ ВИЗНАЧЕНО НОМЕР КОЛА. ОНОВІТЬ СТОРІНКУ';
            return;
        }
        btn.disabled = true;
        window._progressDone = false; if (window.startProgress) startProgress();
        Object.keys(WINDOWS).forEach(function (id) {
            setStep(id.replace('window-', ''), 'ОЧІКУВАННЯ');
        });

        const feedbackInput = document.querySelector('#user-feedback-input');
        const feedbackText = feedbackInput ? feedbackInput.value.trim() : '';

        let url = btn.dataset.streamUrl + '?round=' + round;
        if (selectedTopicId) url += '&selected_topic=' + selectedTopicId;
        if (feedbackText) url += '&user_feedback=' + encodeURIComponent(feedbackText);
        source = new EventSource(url);

        function handleStreamError(errPayload) {
            if (source) {
                source.close();
                source = null;
            }
            if (window.finishProgress) finishProgress();
            let rawText = '';
            if (typeof errPayload === 'string') {
                rawText = errPayload;
            } else if (errPayload && errPayload.text) {
                rawText = errPayload.text;
            } else if (errPayload && errPayload.data) {
                try {
                    const parsed = JSON.parse(errPayload.data);
                    rawText = parsed.text || '';
                } catch (e) {
                    rawText = String(errPayload.data);
                }
            }

            console.error('[SSE ERROR]', rawText);
            statusText.textContent = friendlyError(rawText);
            btn.disabled = false;
            btn.textContent = '↻ ПОВТОРИТИ КОЛО ' + round;

            Object.keys(WINDOWS).forEach(function (id) {
                const el = document.querySelector('#' + id + ' .step-status');
                if (el && el.textContent === 'ОЧІКУВАННЯ') {
                    el.textContent = 'ЗУПИНЕНО';
                }
            });
        }

        source.addEventListener('error', function (e) {
            handleStreamError(e);
        });

        source.onmessage = function (e) {
            let d;
            try {
                d = JSON.parse(e.data);
            } catch (err) {
                return;
            }

            if (d.type === 'error') {
                handleStreamError(d);
            } else if (d.type === 'user_message') {
                const historyEl = document.querySelector('#user-feedback-history');
                if (historyEl) {
                    historyEl.classList.remove('d-none');
                    const msgDiv = document.createElement('div');
                    msgDiv.className = 'alert-brutal mb-2 py-2 px-3 font-monospace small bg-white';
                    msgDiv.innerHTML = '<span class="badge-brutal badge-brutal-black me-2">[HUMAN INTERVENTION]</span> ' + d.text;
                    historyEl.appendChild(msgDiv);
                }
                if (feedbackInput) feedbackInput.value = '';
            } else if (d.type === 'status') {
                statusText.textContent = d.text;
            } else if (d.type === 'agent') {
                if (window._progressDone !== true && window.finishProgress) { window._progressDone = true; finishProgress(); }
                if (window.finishProgress) { finishProgress(); window.finishProgress = null; }
                addMessage(d.agent, d.text);
                setStep(d.agent, 'ГОТОВО (' + d.provider + ')');
            } else if (d.type === 'round_done') {
                source.close();
                source = null;
                                d.topics.forEach(function (t) { t.round = d.round; renderTopic(t); });
                showPanel();
                finishRound(d.round);
            }
        };

        source.onerror = function (e) {
            handleStreamError(e);
        };
    }

    btn.addEventListener('click', start);

    const dataEl = document.querySelector('#topics-data');
    const saved = dataEl ? JSON.parse(dataEl.textContent) : [];
    if (saved.length) { saved.forEach(renderTopic); showPanel(); }
})();