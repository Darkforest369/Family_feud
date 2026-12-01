(() => {
  const socket = io();
  const $ = (selector) => document.querySelector(selector);
  const animateToastReflow = (container, previousTops) => {
    previousTops.forEach((previousTop, existing) => {
      if (existing.parentElement !== container || existing.classList.contains('toast-expiring') ||
        existing.classList.contains('toast-leaving')) return;
      const offsetY = previousTop - existing.getBoundingClientRect().top;
      if (!offsetY) return;
      existing.style.transition = 'none';
      existing.style.transform = `translateY(${offsetY}px)`;
      existing.getBoundingClientRect();
      window.requestAnimationFrame(() => {
        existing.style.transition = '';
        existing.style.transform = '';
      });
    });
  };
  const removeToastAfterExit = (toast) => {
    window.setTimeout(() => {
      const container = toast.parentElement;
      if (!container) return;
      const previousTops = new Map(Array.from(container.children)
        .filter((existing) => existing !== toast)
        .map((existing) => [existing, existing.getBoundingClientRect().top]));
      toast.remove();
      animateToastReflow(container, previousTops);
    }, 300);
  };
  window.showToast = function showToast(message, type = 'success') {
    const toast = document.createElement('div');
    const isError = type === 'error';
    toast.classList.add('toast-notification', isError ? 'toast-error' : 'toast-success');
    const icon = document.createElement('span');
    icon.className = 'toast-icon';
    icon.setAttribute('aria-hidden', 'true');
    icon.textContent = isError ? '✖' : '✔';
    const text = document.createElement('span');
    text.textContent = String(message);
    toast.append(icon, text);
    let container = document.querySelector('.toast-container');
    if (!container) {
      container = document.createElement('div');
      container.className = 'toast-container';
      document.body.appendChild(container);
    }
    const previousTops = new Map(Array.from(container.children, (existing) => [
      existing,
      existing.getBoundingClientRect().top
    ]));
    container.insertBefore(toast, container.firstChild);
    const activeToasts = Array.from(container.children).filter((existing) =>
      !existing.classList.contains('toast-expiring') &&
      !existing.classList.contains('toast-leaving'));
    const expiringToasts = new Set();
    while (activeToasts.length > 2) expiringToasts.add(activeToasts.pop());
    previousTops.forEach((previousTop, existing) => {
      if (existing.parentElement !== container || existing.classList.contains('toast-expiring') ||
        existing.classList.contains('toast-leaving')) return;
      const offsetY = previousTop - existing.getBoundingClientRect().top;
      const isExpiring = expiringToasts.has(existing);
      if (!offsetY && !isExpiring) return;
      existing.style.transition = 'none';
      existing.style.transform = `translateY(${offsetY}px)`;
      if (isExpiring) existing.style.opacity = '1';
      existing.getBoundingClientRect();
      window.requestAnimationFrame(() => {
        if (existing.parentElement !== container) return;
        existing.style.transition = '';
        existing.style.transform = '';
        if (isExpiring) {
          existing.style.opacity = '';
          existing.classList.add('toast-expiring');
          removeToastAfterExit(existing);
        }
      });
    });
    window.setTimeout(() => {
      if (!toast.parentElement || toast.classList.contains('toast-expiring')) return;
      toast.classList.add('toast-leaving');
      removeToastAfterExit(toast);
    }, 3000);
  };
  const userAgent = navigator.userAgent || '';
  const isMobileOrTablet = /Android|iPhone|iPad|iPod|Mobile|Tablet|IEMobile|Windows Phone/i.test(userAgent) ||
    (/Macintosh/i.test(userAgent) && navigator.maxTouchPoints > 1) ||
    (window.matchMedia('(pointer: coarse)').matches &&
      Math.min(window.screen.width, window.screen.height) <= 1024);
  if (isMobileOrTablet) document.documentElement.classList.add('mobile-device');
  const THEMES = {
    default: {
      id: 'default', name: 'Default', title: 'Family Feud',
      colors: {
        bg: '#FFF8DC', text: '#2E4057', primary: '#F4A261', accent: '#F4A261',
        teamBlue: '#2E7DD1', teamRed: '#D13B3B'
      }
    },
    christmas: {
      id: 'christmas', name: 'Christmas', title: 'Christmas Feud',
      colors: {
        bg: '#0B3D2E', text: '#FFFDF4', primary: '#C8102E', accent: '#FFD700',
        teamBlue: '#2E7DD1', teamRed: '#D13B3B'
      }
    },
    easter: {
      id: 'easter', name: 'Easter', title: 'Easter Feud',
      colors: {
        bg: '#FCE4EC', text: '#2E4057', primary: '#9C27B0', accent: '#8BC34A',
        teamBlue: '#64B5F6', teamRed: '#EF9A9A'
      }
    }
  };
  const warnedThemes = new Set();
  function getTheme(themeId) {
    if (Object.hasOwn(THEMES, themeId)) return THEMES[themeId];
    if (!warnedThemes.has(themeId)) {
      console.warn(`Unknown theme "${themeId}"; using the default theme.`);
      warnedThemes.add(themeId);
    }
    return THEMES.default;
  }
  function applyTheme(themeId) {
    const theme = getTheme(themeId);
    document.documentElement.dataset.theme = theme.id;
    document.title = theme.title;
    document.querySelectorAll('[data-theme-title]').forEach((element) => {
      element.textContent = theme.title;
    });
    const themeColor = document.querySelector('meta[name="theme-color"]');
    if (themeColor) themeColor.content = theme.colors.bg;
    return theme.id;
  }
  let landingThemeId = localStorage.getItem('ff_landing_theme') || 'default';
  landingThemeId = applyTheme(landingThemeId);
  let landingParticles = null;
  function setLandingParticles(themeId) {
    if (landingParticles) {
      window.cancelAnimationFrame(landingParticles.frame);
      landingParticles.canvas.remove();
      landingParticles = null;
    }
    if (!['christmas', 'easter'].includes(themeId)) return;
    const canvas = document.createElement('canvas');
    canvas.className = 'particle-canvas landing-particles';
    canvas.setAttribute('aria-hidden', 'true');
    document.body.appendChild(canvas);
    const context = canvas.getContext('2d');
    let particles = [];
    let width = 0;
    let height = 0;
    function resize() {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    }
    resize();
    window.addEventListener('resize', resize);
    const colors = themeId === 'christmas'
      ? ['rgba(255,255,255,0.9)']
      : ['rgba(180,120,220,0.75)', 'rgba(160,220,190,0.75)', 'rgba(205,180,255,0.75)'];
    function draw() {
      context.clearRect(0, 0, width, height);
      if (particles.length < 55 && Math.random() < 0.35) {
        particles.push({
          x: Math.random() * width, y: -10,
          vx: (Math.random() - 0.5) * 0.25,
          vy: 0.35 + Math.random() * 0.45,
          radius: themeId === 'christmas' ? 2 + Math.random() * 2 : 3 + Math.random() * 3,
          color: colors[Math.floor(Math.random() * colors.length)]
        });
      }
      particles = particles.filter((particle) => particle.y < height * 0.5);
      particles.forEach((particle) => {
        particle.x += particle.vx;
        particle.y += particle.vy;
        context.globalAlpha = Math.max(0, 0.8 * (1 - particle.y / (height * 0.5)));
        context.fillStyle = particle.color;
        context.beginPath();
        context.arc(particle.x, particle.y, particle.radius, 0, Math.PI * 2);
        context.fill();
      });
      context.globalAlpha = 1;
      landingParticles.frame = window.requestAnimationFrame(draw);
    }
    landingParticles = { canvas, frame: 0 };
    draw();
  }
  setLandingParticles(landingThemeId);

  function renderThemePicker() {
    $('#theme-picker').innerHTML = Object.values(THEMES).map((theme) => `
      <button class="theme-card" type="button" data-theme-choice="${theme.id}" aria-pressed="${theme.id === landingThemeId}">
        <span class="theme-swatches" aria-hidden="true">
          <i style="--swatch-color:${theme.colors.bg}"></i>
          <i style="--swatch-color:${theme.colors.text}"></i>
          <i style="--swatch-color:${theme.colors.primary}"></i>
          <i style="--swatch-color:${theme.colors.accent}"></i>
          <i style="--swatch-color:${theme.colors.teamBlue}"></i>
          <i style="--swatch-color:${theme.colors.teamRed}"></i>
        </span>
        <span class="theme-card-name">${theme.name}</span>
      </button>`).join('');
  }
  renderThemePicker();
  $('#theme-picker').addEventListener('click', (event) => {
    const card = event.target.closest('[data-theme-choice]');
    if (!card) return;
    landingThemeId = applyTheme(card.dataset.themeChoice);
    localStorage.setItem('ff_landing_theme', landingThemeId);
    renderThemePicker();
    setLandingParticles(landingThemeId);
  });
  const escape = (value) => String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[character]);
  const clone = (value) => JSON.parse(JSON.stringify(value));
  const setConnection = (element, online) => {
    element.classList.toggle('is-online', online);
    element.innerHTML = `<i></i> ${online ? 'Connected' : 'Reconnecting…'}`;
  };
  const playerKeys = ['feudPlayerCode', 'feudPlayerId', 'feudPlayerName'];
  const hostKeys = ['feudHostCode', 'feudHostToken'];
  const hostSaved = () => ({ code: localStorage.getItem('feudHostCode'), token: localStorage.getItem('feudHostToken') });
  const playerSaved = () => ({
    code: localStorage.getItem('feudPlayerCode'),
    playerId: localStorage.getItem('feudPlayerId'),
    name: localStorage.getItem('feudPlayerName')
  });
  let publicBase = window.location.origin;

  fetch('/config')
    .then((response) => {
      if (!response.ok) throw new Error('Could not load public URL settings.');
      return response.json();
    })
    .then((config) => {
      if (config.publicUrl) publicBase = config.publicUrl;
      if (host.state) host.updateShareLink();
    })
    .catch((error) => console.error(error));

  function roomLink(code) {
    const url = new URL('/', publicBase || window.location.origin);
    url.searchParams.set('room', code);
    return url;
  }

  function hashRoute() {
    const [route, query = ''] = window.location.hash.slice(1).split('?');
    const params = new URLSearchParams(query);
    return { route, room: params.get('room') || new URLSearchParams(window.location.search).get('room') || '' };
  }

  function setRoute(route) {
    const next = route ? `#${route}` : '';
    if (window.location.hash !== next) window.location.hash = next;
    renderRoute();
  }

  $('#host-game-link').addEventListener('click', (event) => {
    event.preventDefault();
    setRoute('host');
  });
  $('#join-game-link').addEventListener('click', (event) => {
    event.preventDefault();
    setRoute('join');
  });
  const tutorialModal = $('#tutorial-modal');
  $('#how-to-play-open').addEventListener('click', () => {
    tutorialModal.hidden = false;
    $('#tutorial-close').focus();
  });
  $('#tutorial-close').addEventListener('click', () => {
    tutorialModal.hidden = true;
    $('#how-to-play-open').focus();
  });
  $('[data-close-tutorial]').addEventListener('click', () => {
    tutorialModal.hidden = true;
  });
  tutorialModal.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') tutorialModal.hidden = true;
  });

  function renderRoute() {
    const savedHost = hostSaved();
    const savedPlayer = playerSaved();
    const params = hashRoute();
    const query = new URLSearchParams(window.location.search);
    if (window.location.pathname === '/play' && query.has('preview')) {
      $('#landing-view').hidden = true;
      $('#host-route').hidden = true;
      $('#join-route').hidden = false;
      $('#join-panel').hidden = true;
      $('#player-view').hidden = false;
      player.startPreview(query.get('room') || '', query.get('preview') || '');
      return;
    }
    if (params.route === 'presentation') {
      const room = params.room.trim().toUpperCase();
      if (room) window.location.replace(`/presentation?room=${encodeURIComponent(room)}`);
      return;
    }
    if (savedHost.code && savedHost.token) params.route = 'host';
    else if (savedPlayer.code && savedPlayer.playerId && savedPlayer.name) params.route = 'join';
    if (window.location.pathname === '/play') params.route = 'join';
    const route = params.route === 'host' || params.route === 'join' ? params.route : '';
    $('#landing-view').hidden = Boolean(route);
    $('#host-route').hidden = route !== 'host';
    $('#join-route').hidden = route !== 'join';
    if (route) {
      if (landingParticles) {
        window.cancelAnimationFrame(landingParticles.frame);
        landingParticles.canvas.remove();
        landingParticles = null;
      }
    }
    if (!route) applyTheme(landingThemeId);
    if (route === 'join' && params.room) $('#room-input').value = params.room.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
    if (!savedHost.code && !savedPlayer.code && route === 'host') $('#create-panel').hidden = false;
  }

  const host = (() => {
    let current = null;
    let renderedHostQuestionKey = '';
    let editorQuestions = [];
    let pendingReveals = new Map();
    let pendingRevealQuestionKey = '';
    const connection = $('#connection-status');

    function updateSoundToggle(enabled) {
      $('#host-sound-toggle').setAttribute('aria-checked', String(enabled === true));
    }

    function clearPendingReveals() {
      pendingReveals.forEach(({ timer }) => window.clearTimeout(timer));
      pendingReveals.clear();
    }

    function showMessage(text, target, type = 'success') {
      target = target || (current ? $('#message') : $('#host-error'));
      target.textContent = text;
      target.hidden = true;
      if (text) window.showToast(text, type);
    }

    function armInlineConfirmation(button, normalText, onConfirm) {
      if (button.dataset.confirming === 'true') {
        window.clearTimeout(Number(button.dataset.confirmTimer));
        button.dataset.confirming = 'false';
        button.textContent = normalText;
        button.classList.remove('confirming');
        onConfirm();
        return;
      }
      button.dataset.confirming = 'true';
      button.textContent = 'Click again to confirm';
      button.classList.add('confirming');
      button.dataset.confirmTimer = String(window.setTimeout(() => {
        button.dataset.confirming = 'false';
        button.textContent = normalText;
        button.classList.remove('confirming');
      }, 2000));
    }

    function request(event, extra = {}) {
      return new Promise((resolve, reject) => {
        const { code, token } = hostSaved();
        socket.timeout(8000).emit(event, { code, token, ...extra }, (timeoutError, result) => {
          if (timeoutError) return reject(new Error('The server did not respond. Check your connection and try again.'));
          if (!result?.ok) return reject(new Error(result?.error || 'The action could not be completed.'));
          if (result.state) render(result.state);
          resolve(result);
        });
      });
    }

    async function act(event, extra = {}, successMessage = '') {
      try {
        await request(event, extra);
        showMessage(successMessage);
      } catch (error) {
        showMessage(error.message, undefined, 'error');
      }
    }

    function updateShareLink() {
      if (!current) return;
      const link = roomLink(current.code);
      $('#join-url').href = link.toString();
      $('#join-url').textContent = link.toString();
      $('#join-qr').src = `/qr.svg?url=${encodeURIComponent(link.toString())}`;
      const presentation = new URL('/presentation', publicBase || window.location.origin);
      presentation.searchParams.set('room', current.code);
      $('#presentation-link').href = presentation.toString();
    }

    function render(state) {
      updateSoundToggle(state.soundEnabled);
      const nextQuestionKey = state.session?.question
        ? `${state.session.number}:${state.session.questionIndex}`
        : '';
      if (pendingRevealQuestionKey && pendingRevealQuestionKey !== nextQuestionKey) clearPendingReveals();
      if (!['playing', 'steal'].includes(state.session?.question?.status)) clearPendingReveals();
      else {
        state.session.question.revealed.forEach((index) => {
          const pending = pendingReveals.get(index);
          if (!pending) return;
          window.clearTimeout(pending.timer);
          pendingReveals.delete(index);
        });
      }
      pendingRevealQuestionKey = nextQuestionKey;
      current = state;
      const themeId = applyTheme(state.themeId);
      $('#create-panel').hidden = true;
      $('#dashboard').hidden = false;
      $('#test-mode-badge').hidden = !state.isTestMode;
      $('#preview-blue-screen').hidden = !state.isTestMode;
      $('#preview-red-screen').hidden = !state.isTestMode;
      $('#room-code').textContent = state.code;
      $('#room-theme-name').textContent = THEMES[themeId].name;
      const teamNames = state.teamNames || { blue: 'Blue', red: 'Red' };
      $('#preview-blue-screen').textContent = `Preview ${teamNames.blue} team screen`;
      $('#preview-red-screen').textContent = `Preview ${teamNames.red} team screen`;
      if (document.activeElement !== $('#blue-team-name')) $('#blue-team-name').value = teamNames.blue;
      if (document.activeElement !== $('#red-team-name')) $('#red-team-name').value = teamNames.red;
      const namesLocked = Boolean(state.session);
      $('#blue-team-name').disabled = namesLocked;
      $('#red-team-name').disabled = namesLocked;
      $('#team-name-editor').hidden = Boolean(state.session);
      updateShareLink();
      const roundScores = state.roundScores || { blue: 0, red: 0 };
      $('#blue-total').textContent = roundScores.blue;
      $('#red-total').textContent = roundScores.red;
      const roundNumber = state.session?.number ?? Math.max(0, state.sessionNumber || 0);
      $('#session-scoreline').textContent = `Round ${roundNumber} — ${teamName('blue')} ${roundScores.blue} / ${teamName('red')} ${roundScores.red}`;
      document.querySelector('.score-blue .team-label').textContent = teamName('blue').toUpperCase();
      document.querySelector('.score-red .team-label').textContent = teamName('red').toUpperCase();
      const legendItems = document.querySelectorAll('.legend-item');
      if (legendItems[0]) legendItems[0].lastChild.textContent = ` ${teamName('blue')} said`;
      if (legendItems[1]) legendItems[1].lastChild.textContent = ` ${teamName('red')} said`;
      $('#player-count').textContent = `${state.players.length} ${state.players.length === 1 ? 'player' : 'players'}`;
      $('#players-heading-count').textContent = state.players.length;
      $('#session-label').textContent = state.session ? `ROUND ${state.session.number}` : 'NO ROUND';
      $('#host-leave').disabled = Boolean(state.session);
      $('#host-leave').hidden = false;
      $('#host-leave').title = state.session ? 'End the active round before leaving' : '';
      renderPlayers();
      renderSession();
      renderHistory();
      renderSubmissionLog();
      renderRoute();
    }

    function teamName(team) {
      return current?.teamNames?.[team] || (team === 'blue' ? 'Blue' : 'Red');
    }

    function renderPlayers() {
      const list = $('#players-list');
      const session = current.session;
      const playedCount = current.players.filter((player) => player.played).length;
      $('#remove-all-played').hidden = !playedCount || Boolean(session);
      const groups = { blue: [], red: [], unassigned: [] };
      current.players.forEach((player) => {
        const inSession = session?.playerIds.includes(player.id);
        const team = inSession ? player.team : player.assignedTeam;
        groups[team || 'unassigned'].push(player);
      });
      Object.values(groups).forEach((players) =>
        players.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })));
      list.innerHTML = ['blue', 'red', 'unassigned'].map((group) => {
        const players = groups[group];
        const heading = group === 'unassigned' ? 'Unassigned' : teamName(group);
        const rows = players.map((player) => {
          const inSession = session?.playerIds.includes(player.id);
          const spectator = player.team === null && Boolean(session?.question);
          const assignedTeam = inSession ? player.team : player.assignedTeam;
          const team = spectator
            ? '<span class="spectator-mark">SPECTATOR</span>'
            : assignedTeam
              ? `<span class="team-mini ${assignedTeam}">${escape(teamName(assignedTeam).toUpperCase())}</span>`
              : '<span>WAITING</span>';
          const played = player.played ? '<span class="played-mark">PLAYED</span>' : '';
          const simulated = player.simulated ? '<span class="simulated-mark">SIMULATED</span>' : '';
          const draggable = !session && player.waiting;
          return `<div class="player-row" data-player-drag="${escape(player.id)}" draggable="${draggable}">
            <div><div class="player-row-name">${escape(player.name)}</div><div class="player-row-meta">${team}${played}${simulated}${player.connected ? '' : '<span class="disconnect-mark">DISCONNECTED</span>'}</div></div>
            <div class="player-row-actions">${!inSession ? `<button data-remove="${escape(player.id)}" title="Remove player">Remove</button>` : ''}</div>
          </div>`;
        }).join('');
        return `<section class="team-drop-zone ${group}" data-drop-team="${group === 'unassigned' ? '' : group}">
          <h3 class="team-drop-zone-heading">${escape(heading)} <span>${players.length}</span></h3>
          <div class="team-drop-list">${rows || '<div class="empty-team-drop">Drop players here</div>'}</div>
        </section>`;
      }).join('');
    }

    function createHostAnswerTile() {
      const tile = document.createElement('button');
      tile.type = 'button';
      tile.innerHTML = '<span class="answer-index"></span><span class="answer-state" aria-hidden="true"></span><span class="answer-copy"></span><span class="answer-points"></span>';
      return tile;
    }

    function renderSession() {
      const session = current.session;
      const ready = session?.status === 'ready';
      const question = session?.question;
      const activeGame = Boolean(question && ['playing', 'steal'].includes(question.status));
      const finalScoreShown = Boolean(session?.finalScoreShown);
      $('#start-session').hidden = Boolean(session);
      $('#start-session').disabled = !current.isTestMode && current.players.filter((player) => player.waiting && player.connected).length < 4;
      $('#start-question').hidden = !ready;
      $('#question-editor-open').disabled = Boolean(session);
      $('#question-editor-open').title = session ? 'End the round before editing questions' : '';
      $('#end-session').hidden = !session;
      $('#ready-view').hidden = Boolean(question);
      $('#ready-view').querySelector('p:not(.eyebrow):not(.ready-ornament)').textContent = current.isTestMode
        ? `Start a solo test round anytime; when no players are waiting, simulated ${teamName('blue')} and ${teamName('red')} players fill both teams.`
        : 'Start a round when at least four players are waiting. Odd players and extras stay in the room for the next round.';
      $('#board-view').hidden = !question || (session?.status === 'complete' && !finalScoreShown);
      $('#final-score').hidden = session?.status !== 'complete';
      $('#round-complete-note').hidden = !finalScoreShown;
      if (session?.status === 'complete') {
        $('#final-copy').textContent = `Round ${session.number}: ${teamName('blue')} ${session.scores.blue}–${teamName('red')} ${session.scores.red}.`;
      }
      if (!question) return;

      $('#question-number').textContent = `QUESTION ${session.questionIndex + 1} OF ${session.questionCount}`;
      $('#board-mode').textContent = question.status === 'steal' ? 'STEAL ATTEMPT' : question.status === 'ended' ? 'QUESTION COMPLETE' : 'REGULAR TURN';
      $('#board-mode').classList.toggle('steal', question.status === 'steal');
      $('#active-team').className = `active-team ${question.activeTeam}`;
      $('#active-team').lastElementChild.textContent = `${teamName(question.activeTeam).toUpperCase()} TEAM ${question.status === 'steal' ? '· STEAL' : '· ACTIVE'}`;
      $('#question-points').textContent = question.accumulated;
      const answerBoard = $('#answer-board');
      const questionKey = `${session.number}:${session.questionIndex}`;
      const animationQuestionKey = `${questionKey}:${question.text}`;
      const isSameQuestion = renderedHostQuestionKey === animationQuestionKey;
      if (!isSameQuestion) {
        $('#question-text').textContent = question.text;
        $('#question-text').classList.remove('presentation-question-enter');
        void $('#question-text').offsetWidth;
        $('#question-text').classList.add('presentation-question-enter');
      }
      if (!isSameQuestion) answerBoard.replaceChildren();
      const existingTiles = new Map(Array.from(answerBoard.children, (tile) => [tile.dataset.revealAnswer, tile]));
      const retainedTiles = new Set();
      question.answers.forEach((answer, index) => {
        const revealed = question.revealed.includes(index) || question.status === 'ended';
        const pending = pendingReveals.has(index) && pendingRevealQuestionKey === questionKey;
        const owner = revealed ? (question.revealedBy?.[index] ?? null) : null;
        const ownerClass = owner === 'blue' ? 'blue' : owner === 'red' ? 'red' : 'unmatched';
        let tile = existingTiles.get(String(index));
        const isNewTile = !tile;
        if (!tile) {
          tile = createHostAnswerTile();
          tile.dataset.revealAnswer = String(index);
          answerBoard.appendChild(tile);
        }
        const wasRevealed = tile.classList.contains('revealed');
        const wasAnimating = tile.classList.contains('host-answer-reveal');
        const animateReveal = revealed && isSameQuestion && !isNewTile && !wasRevealed;
        const revealAnimation = revealed && (animateReveal || wasAnimating);
        tile.className = `answer-tile host-answer-tile${revealed ? ` revealed ${ownerClass}` : ''}${pending ? ' pending-reveal' : ''}${revealAnimation ? ' host-answer-reveal' : ''}${!isSameQuestion ? ' presentation-answer-enter' : ''}`;
        tile.style.animationDelay = !isSameQuestion ? `${index * 0.1}s` : '';
        tile.querySelector('.answer-index').textContent = String(index + 1);
        tile.querySelector('.answer-state').className = `answer-state ${revealed ? 'is-revealed' : 'is-hidden'}`;
        const indicator = revealed ? '✓' : '✗';
        tile.querySelector('.answer-state').textContent = indicator;
        tile.querySelector('.answer-copy').textContent = answer.text;
        tile.querySelector('.answer-points').textContent = String(answer.points);
        tile.setAttribute('aria-label', `${pending ? 'Pending reveal, click again to cancel' : revealed ? 'Revealed' : 'Unrevealed'} answer ${index + 1}: ${answer.text}, ${answer.points} points`);
        retainedTiles.add(tile);
      });
      Array.from(answerBoard.children).forEach((tile) => {
        if (!retainedTiles.has(tile)) tile.remove();
      });
      renderedHostQuestionKey = animationQuestionKey;
      ['blue', 'red'].forEach((team) => {
        const element = $(`#${team}-strikes`);
        element.className = `strike-team ${team}`;
        element.querySelector('b').textContent = teamName(team).toUpperCase();
        const maxStrikes = question.maxStrikes ?? 3;
        const count = Number(question.strikes[team]) || 0;
        element.setAttribute('aria-label', `${team.toUpperCase()} team: ${count} of ${maxStrikes} strikes`);
        element.querySelector('i').innerHTML = Array.from({ length: maxStrikes }, (_, index) => `<span class="${index < count ? 'strike-on' : ''}">${index < count ? '×' : '○'}</span>`).join(' ');
      });
      $('#submission-box').hidden = !question.submission || !activeGame;
      $('#submission-box').className = `submission-box${question.submission ? ` ${question.submission.team}` : ''}`;
      if (question.submission) {
        $('#submitted-answer').textContent = question.submission.text;
        $('#submitted-by').textContent = `${question.submission.team.toUpperCase()} TEAM · Submitted by ${question.submission.playerName}`;
      }
      const simulateForm = $('#simulate-answer-form');
      simulateForm.hidden = !current.isTestMode || !activeGame || Boolean(question.submission);
      $('#simulate-answer-team').textContent = activeGame ? `· ${question.activeTeam.toUpperCase()} team` : '';
      $('#add-strike').hidden = !activeGame;
      $('#add-strike').textContent = question.status === 'steal' ? 'Fail Steal' : 'Add Strike';
      $('#pass-control').hidden = !activeGame || question.status === 'steal' || Boolean(question.submission);
      const isLastQuestion = session.questionIndex === session.questionCount - 1;
      $('#next-question').hidden = question.status !== 'ended' || isLastQuestion;
      $('#show-final-score').hidden = finalScoreShown || question.status !== 'ended' || !isLastQuestion;
      $('#round-result').hidden = !question.result;
      $('#round-result').textContent = question.result || '';
    }

    function renderLogGroups(sessions, openLatest = false) {
      if (!sessions.length) return '<p class="empty-log">No submissions yet.</p>';
      return sessions.map((item, sessionIndex) => {
        const groups = item.log || [];
        const questions = groups.map((group, groupIndex) => {
          const entries = group.entries.map((entry) => `
            <div class="submission-log-entry">
              <time>${escape(new Date(entry.timestamp).toLocaleString())}</time>
              <span class="team-mini ${escape(entry.team)}">${escape(teamName(entry.team))}</span>
              <strong>${escape(entry.playerName)}</strong>
              <span class="log-raw">${escape(entry.rawInput || '(no answer)')}</span>
              <span class="log-result">${escape(entry.result)}${entry.points ? ` · +${entry.points} pts` : ''}</span>
              ${entry.note ? `<small>${escape(entry.note)}</small>` : ''}
            </div>`).join('');
          const questionOpen = openLatest && sessionIndex === sessions.length - 1 && groupIndex === groups.length - 1;
          return `<details class="question-log" ${questionOpen ? 'open' : ''}>
            <summary>Show question ${group.questionNumber}: ${escape(group.questionText)}</summary>
            <div class="question-log-entries">${entries || '<p class="empty-log">No submissions yet.</p>'}</div>
          </details>`;
        }).join('');
        const isCurrentSession = item.current;
        const sessionOpen = openLatest && isCurrentSession;
        return `<details class="session-log-group" ${sessionOpen ? 'open' : ''}>
          <summary>Round ${item.number}${isCurrentSession ? ' · in progress' : ''}</summary>
          ${questions || '<p class="empty-log">No submissions yet.</p>'}
        </details>`;
      }).join('');
    }

    function renderSubmissionLog() {
      const historySessions = current.history.map((item) => ({
        number: item.number,
        log: item.submissionLog || [],
        current: false
      }));
      const sessions = current.session
        ? [...historySessions, {
          number: current.session.number,
          log: current.session.submissionLog || [],
          current: true
        }]
        : historySessions;
      $('#submission-log-panel').hidden = !sessions.length;
      $('#submission-log').innerHTML = renderLogGroups(sessions, Boolean(current.session));
      const latest = current.session
        ? (current.session.status === 'complete' ? sessions[sessions.length - 1] : null)
        : sessions[sessions.length - 1];
      $('#summary-submission-log').innerHTML = latest
        ? `<h3><span data-theme-title></span> · Round ${latest.number} submission log</h3><div class="summary-log-scroll">${renderLogGroups([latest], true)}</div>`
        : '';
      if (latest) {
        $('#summary-submission-log [data-theme-title]').textContent = THEMES[getTheme(current.themeId).id].title;
      }
    }

    function renderHistory() {
      const pastRounds = current.roundHistory || [];
      const historyPanel = $('#round-history-panel');
      const historyContent = $('#round-history');
      historyPanel.hidden = !pastRounds.length;
      historyContent.innerHTML = pastRounds.length
        ? pastRounds.map((round) => `<div class="round-history-item">Round ${round.roundNumber} — ${escape(teamName('blue'))} ${round.blue} / ${escape(teamName('red'))} ${round.red} (${round.questionCount} question${round.questionCount === 1 ? '' : 's'})</div>`).join('')
        : '';
      if (!current.session && current.history.length) {
        const latest = current.history[current.history.length - 1];
        $('#final-score').hidden = false;
        $('#final-copy').textContent = `Round ${latest.number}: ${teamName('blue')} ${latest.blue}–${teamName('red')} ${latest.red}.`;
      } else if (!current.session) {
        $('#final-score').hidden = true;
      }
    }

    function openEditor() {
      if (!current || current.session) return;
      editorQuestions = clone(current.questions);
      $('#editor-message').hidden = true;
      $('#editor-modal').hidden = false;
      renderEditor();
    }

    function renderEditor() {
      $('#question-editor-list').innerHTML = editorQuestions.length ? editorQuestions.map((item, questionIndex) => `
        <article class="question-card" data-question="${questionIndex}">
          <div class="question-card-head">
            <input class="question-field" data-question-field="question" value="${escape(item.question)}" aria-label="Question ${questionIndex + 1}">
            <button class="button button-quiet" data-move="up" ${questionIndex === 0 ? 'disabled' : ''} title="Move question up">↑</button>
            <button class="button button-quiet" data-move="down" ${questionIndex === editorQuestions.length - 1 ? 'disabled' : ''} title="Move question down">↓</button>
            <button class="button button-quiet" data-delete-question>Delete</button>
          </div>
          <label class="question-max-strikes">Max Strikes
            <input data-question-field="maxStrikes" type="number" min="1" step="1" required value="${escape(item.maxStrikes ?? 3)}" aria-label="Maximum strikes for question ${questionIndex + 1}">
          </label>
          <div class="answer-editor-list">${item.answers.map((answer, answerIndex) => `
            <div class="answer-editor-row" data-answer="${answerIndex}">
              <input data-answer-field="text" value="${escape(answer.text)}" aria-label="Answer ${answerIndex + 1}">
              <input class="points-input" data-answer-field="points" type="number" min="1" step="1" value="${escape(answer.points)}" aria-label="Points for answer ${answerIndex + 1}">
              <button type="button" data-move-answer="up" ${answerIndex === 0 ? 'disabled' : ''} aria-label="Move answer ${answerIndex + 1} up">↑</button>
              <button type="button" data-move-answer="down" ${answerIndex === item.answers.length - 1 ? 'disabled' : ''} aria-label="Move answer ${answerIndex + 1} down">↓</button>
              <button type="button" data-delete-answer aria-label="Delete answer ${answerIndex + 1}">×</button>
            </div>`).join('')}
          </div>
          <button class="button button-outline add-answer" data-add-answer>＋ Add answer</button>
        </article>`).join('') : '<p class="empty-editor">No questions yet. Add a question or import JSON.</p>';
    }

    function closeEditor() { $('#editor-modal').hidden = true; }

    // Canonical question JSON schema: [{ "text": "...", "maxStrikes": 3, "answers": [{ "text": "...", "points": 30 }] }].
    function parseImportedQuestions(text) {
      let parsed;
      try {
        parsed = JSON.parse(text.replace(/^\uFEFF/, '').trim());
      } catch (error) {
        throw new Error(`Invalid JSON: ${error.message}`);
      }
      if (!Array.isArray(parsed)) {
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) ||
            Object.keys(parsed).some((key) => key !== 'questions')) {
          throw new Error('JSON must be a question array or an object containing only a "questions" array.');
        }
        parsed = parsed.questions;
      }
      if (!Array.isArray(parsed) || parsed.length > 100) {
        throw new Error('Provide no more than 100 questions.');
      }
      const imported = parsed.map((item, questionIndex) => {
        const q = questionIndex + 1;
        if (!item || typeof item !== 'object' || Array.isArray(item) ||
            Object.keys(item).some((key) => !['text', 'maxStrikes', 'answers'].includes(key))) {
          throw new Error(`Question ${q}: use only "text", "maxStrikes", and "answers" fields.`);
        }
        if (typeof item.text !== 'string' || !item.text.trim() || item.text.length > 180) {
          throw new Error(`Question ${q}: text must be a non-empty string of at most 180 characters.`);
        }
        const maxStrikes = item.maxStrikes === undefined ? 3 : item.maxStrikes;
        if (!Number.isSafeInteger(maxStrikes) || maxStrikes < 1) {
          throw new Error(`Question ${q}: maxStrikes must be a positive integer.`);
        }
        if (!Array.isArray(item.answers) || item.answers.length < 2 || item.answers.length > 12) {
          throw new Error(`Question ${q}: provide 2 to 12 answers.`);
        }
        const seen = new Set();
        const answers = item.answers.map((answer, answerIndex) => {
          const a = answerIndex + 1;
          if (!answer || typeof answer !== 'object' || Array.isArray(answer) ||
              Object.keys(answer).some((key) => !['text', 'points'].includes(key))) {
            throw new Error(`Question ${q}, answer ${a}: use only "text" and "points" fields.`);
          }
          if (typeof answer.text !== 'string' || !answer.text.trim() || answer.text.length > 80) {
            throw new Error(`Question ${q}, answer ${a}: text must be a non-empty string of at most 80 characters.`);
          }
          if (!Number.isInteger(answer.points) || answer.points < 1 || answer.points > 10000) {
            const got = typeof answer.points === 'string' ? `'${answer.points}'` : String(answer.points);
            throw new Error(`Question ${q}, answer ${a}: points must be a positive integer (got ${got}).`);
          }
          const normalized = answer.text.toLowerCase().normalize('NFD')
            .replace(/\p{Diacritic}/gu, '').replace(/[\p{P}\p{S}]/gu, '')
            .trim().replace(/\s+/g, ' ');
          if (!normalized) throw new Error(`Question ${q}, answer ${a}: include at least one letter or number.`);
          if (seen.has(normalized)) throw new Error(`Question ${q}: duplicate answer "${answer.text}".`);
          seen.add(normalized);
          return { text: answer.text, points: answer.points };
        });
        return { question: item.text, maxStrikes, answers };
      });
      return imported;
    }

    function importQuestionText(text) {
      const imported = parseImportedQuestions(text);
      editorQuestions = imported;
      renderEditor();
      showMessage('Imported into the editor. Save questions to apply the changes.', $('#editor-message'));
    }

    async function sync() {
      $('#host-reconnecting').hidden = false;
      $('#create-room').disabled = true;
      $('#create-room').hidden = true;
      $('#host-back-link').hidden = true;
      try {
        const result = await request('hostSync');
        render(result.state);
        $('#host-reconnecting').hidden = true;
      } catch (error) {
        hostKeys.forEach((key) => localStorage.removeItem(key));
        current = null;
        $('#dashboard').hidden = true;
        $('#create-panel').hidden = false;
        $('#host-reconnecting').hidden = true;
        $('#create-room').hidden = false;
        $('#create-room').disabled = false;
        $('#host-back-link').hidden = false;
        $('#host-leave').hidden = true;
        showMessage(error.message, undefined, 'error');
        renderRoute();
      }
    }

    async function create() {
      const button = $('#create-room');
      button.disabled = true;
      try {
        const result = await new Promise((resolve, reject) => socket.timeout(8000).emit('createRoom', {
          themeId: landingThemeId,
          isTestMode: $('#test-mode-toggle').checked
        }, (timeoutError, reply) => {
          if (timeoutError) return reject(new Error('The server did not respond. Check your connection and try again.'));
          reply?.ok ? resolve(reply) : reject(new Error(reply?.error || 'Could not create room.'));
        }));
        localStorage.setItem('feudHostCode', result.code);
        localStorage.setItem('feudHostToken', result.token);
        setRoute('host');
        render(result.state);
        showMessage('');
      } catch (error) {
        showMessage(error.message, undefined, 'error');
        button.disabled = false;
      }
    }

    async function leave() {
      if (current?.session) return;
      try {
        await request('hostLeave');
        hostKeys.forEach((key) => localStorage.removeItem(key));
        current = null;
        $('#dashboard').hidden = true;
        $('#create-panel').hidden = false;
        $('#create-room').disabled = false;
        $('#host-leave').hidden = true;
        $('#editor-modal').hidden = true;
        $('#host-error').hidden = true;
        $('#host-error').textContent = '';
        $('#message').hidden = true;
        $('#message').textContent = '';
        setRoute('');
      } catch (error) {
        showMessage(error.message, undefined, 'error');
      }
    }

    function exitToHome() {
      const credentials = hostSaved();
      hostKeys.forEach((key) => localStorage.removeItem(key));
      current = null;
      $('#dashboard').hidden = true;
      $('#create-panel').hidden = false;
      $('#create-room').hidden = false;
      $('#create-room').disabled = false;
      $('#host-leave').hidden = true;
      $('#editor-modal').hidden = true;
      setRoute('');
      if (!credentials.code || !credentials.token) return;
      socket.timeout(2500).emit('hostExit', credentials, (timeoutError, result) => {
        if (!timeoutError && result?.ok) return;
        console.error('Could not leave the host room cleanly; reconnecting the socket.', timeoutError || result?.error);
        socket.disconnect();
        socket.connect();
      });
    }

    function openPreview(team) {
      if (!current?.isTestMode) return;
      const url = new URL('/play', window.location.origin);
      url.searchParams.set('room', current.code);
      url.searchParams.set('preview', team);
      window.open(url.toString(), '_blank', 'noopener');
    }

    $('#create-room').addEventListener('click', create);
    $('#test-mode-toggle').addEventListener('change', () => {
      $('#test-mode-toggle').closest('.test-mode-option').setAttribute('aria-checked', String($('#test-mode-toggle').checked));
    });
    const updateTeamNames = () => {
      if (!current || current.session) return;
      request('updateTeamNames', {
        teamNames: { blue: $('#blue-team-name').value, red: $('#red-team-name').value }
      }).catch((error) => showMessage(error.message, undefined, 'error'));
    };
    $('#blue-team-name').addEventListener('input', updateTeamNames);
    $('#red-team-name').addEventListener('input', updateTeamNames);
    $('#host-sound-toggle').addEventListener('click', async () => {
      const toggle = $('#host-sound-toggle');
      const enabled = toggle.getAttribute('aria-checked') !== 'true';
      toggle.disabled = true;
      updateSoundToggle(enabled);
      try {
        await request('setSoundState', { enabled });
      } catch (error) {
        updateSoundToggle(Boolean(current?.soundEnabled));
        showMessage(error.message, undefined, 'error');
      } finally {
        toggle.disabled = false;
      }
    });
    $('#start-session').addEventListener('click', () => act('startSession'));
    $('#start-question').addEventListener('click', () => act('startQuestion'));
    $('#simulate-answer-form').addEventListener('submit', async (event) => {
      event.preventDefault();
      const input = $('#simulate-answer-input');
      if (!input.value.trim()) return;
      const button = $('#simulate-answer-form button');
      button.disabled = true;
      try {
        await request('simulateAnswer', { answer: input.value });
        input.value = '';
        showMessage('');
      } catch (error) {
        showMessage(error.message, undefined, 'error');
      } finally {
        button.disabled = false;
      }
    });
    $('#end-session').addEventListener('click', () => {
      armInlineConfirmation($('#end-session'), 'End round', () => act('endSession'));
    });
    $('#reset-room').addEventListener('click', () => {
      armInlineConfirmation($('#reset-room'), 'Reset room', () => act('resetRoom'));
    });
    $('#host-leave').addEventListener('click', leave);
    $('#preview-blue-screen').addEventListener('click', () => openPreview('blue'));
    $('#preview-red-screen').addEventListener('click', () => openPreview('red'));
    document.addEventListener('keydown', (event) => {
      const tag = event.target?.tagName?.toUpperCase();
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || event.target?.isContentEditable) return;
      if (/^[1-8]$/.test(event.key)) {
        const question = current?.session?.question;
        if (!question || !['playing', 'steal'].includes(question.status)) return;
        const tile = $('#answer-board').querySelector(`[data-reveal-answer="${Number(event.key) - 1}"]`);
        if (!tile) return;
        event.preventDefault();
        tile.click();
      } else if (event.key.toLowerCase() === 's') {
        const question = current?.session?.question;
        if (!question || !['playing', 'steal'].includes(question.status)) return;
        event.preventDefault();
        act('addStrike');
      } else if (event.key === 'Enter' || event.key === ' ') {
        const next = $('#next-question');
        const final = $('#show-final-score');
        if (next && !next.hidden) {
          event.preventDefault();
          next.click();
        } else if (final && !final.hidden) {
          event.preventDefault();
          final.click();
        }
      }
    });

    $('#players-list').addEventListener('click', (event) => {
      const remove = event.target.closest('[data-remove]');
      if (remove) act('removePlayer', { playerId: remove.dataset.remove });
    });
    $('#players-list').addEventListener('dragstart', (event) => {
      const playerRow = event.target.closest('[data-player-drag]');
      if (!playerRow || current?.session || playerRow.draggable !== true) {
        event.preventDefault();
        return;
      }
      const bounds = playerRow.getBoundingClientRect();
      const dragImage = playerRow.cloneNode(true);
      dragImage.classList.remove('dragging');
      Object.assign(dragImage.style, {
        position: 'absolute',
        top: '-1000px',
        left: '-1000px',
        width: `${bounds.width}px`,
        transform: 'scale(0.85)',
        opacity: '0.8',
        pointerEvents: 'none'
      });
      document.body.appendChild(dragImage);
      const dragImageBounds = dragImage.getBoundingClientRect();
      event.dataTransfer.setDragImage(dragImage, dragImageBounds.width / 2, dragImageBounds.height / 2);
      window.setTimeout(() => dragImage.remove(), 0);
      playerRow.classList.add('dragging');
      event.dataTransfer.setData('text/plain', playerRow.dataset.playerDrag);
      event.dataTransfer.effectAllowed = 'move';
    });
    $('#players-list').addEventListener('dragover', (event) => {
      const zone = event.target.closest('[data-drop-team]');
      if (!zone || current?.session) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = 'move';
      zone.classList.add('is-drag-over');
    });
    $('#players-list').addEventListener('dragleave', (event) => {
      const zone = event.target.closest('[data-drop-team]');
      if (zone && !zone.contains(event.relatedTarget)) zone.classList.remove('is-drag-over');
    });
    $('#players-list').addEventListener('drop', (event) => {
      const zone = event.target.closest('[data-drop-team]');
      if (!zone || current?.session) return;
      event.preventDefault();
      zone.classList.remove('is-drag-over');
      const team = zone.dataset.dropTeam || null;
      act('assignPlayerTeam', {
        playerId: event.dataTransfer.getData('text/plain'),
        team
      });
    });
    $('#players-list').addEventListener('dragend', (event) => {
      const playerRow = event.target.closest('[data-player-drag]');
      if (playerRow) playerRow.classList.remove('dragging');
      $('#players-list').querySelectorAll('.is-drag-over').forEach((zone) =>
        zone.classList.remove('is-drag-over'));
    });
    $('#remove-all-played').addEventListener('click', () => act('removeAllPlayedPlayers', {}, 'Played players removed.'));
    $('#answer-board').addEventListener('click', (event) => {
      const tile = event.target.closest('[data-reveal-answer]');
      if (!tile) return;
      const index = Number(tile.dataset.revealAnswer);
      const question = current?.session?.question;
      if (question?.revealed.includes(index) || question?.status === 'ended') {
        tile.classList.remove('click-feedback');
        void tile.offsetWidth;
        tile.classList.add('click-feedback');
        window.setTimeout(() => tile.classList.remove('click-feedback'), 450);
        return;
      }
      const pending = pendingReveals.get(index);
      if (pending && pending.questionKey === pendingRevealQuestionKey) {
        window.clearTimeout(pending.timer);
        pendingReveals.delete(index);
        renderSession();
        return;
      }
      const questionKey = current?.session
        ? `${current.session.number}:${current.session.questionIndex}`
        : '';
      const timer = window.setTimeout(() => {
        const reveal = pendingReveals.get(index);
        if (!reveal || reveal.timer !== timer) return;
        pendingReveals.delete(index);
        if (questionKey !== pendingRevealQuestionKey ||
            current?.session?.question?.revealed.includes(index) ||
            !['playing', 'steal'].includes(current?.session?.question?.status)) {
          renderSession();
          return;
        }
        renderSession();
        act('revealAnswer', { index });
      }, 2000);
      pendingReveals.set(index, { timer, questionKey });
      renderSession();
    });
    $('#add-strike').addEventListener('click', () => act('addStrike'));
    $('#pass-control').addEventListener('click', () => act('passControl'));
    $('#next-question').addEventListener('click', () => act('nextQuestion'));
    $('#show-final-score').addEventListener('click', () => act('showFinalScore'));
    $('#copy-link').addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText($('#join-url').href);
        window.showToast('Link Copied to Clipboard!', 'success');
      } catch (error) {
        window.showToast(`Could not copy the link: ${error.message}`, 'error');
      }
    });
    $('#question-editor-open').addEventListener('click', openEditor);
    $('#editor-close').addEventListener('click', closeEditor);
    $('[data-close-editor]').addEventListener('click', closeEditor);
    $('#add-question').addEventListener('click', () => {
      editorQuestions.push({ question: '', answers: [{ text: '', points: 10 }, { text: '', points: 5 }] });
      renderEditor();
      $('#question-editor-list').lastElementChild?.querySelector('.question-field')?.focus();
    });
    $('#question-editor-list').addEventListener('input', (event) => {
      const card = event.target.closest('[data-question]');
      if (!card) return;
      const questionIndex = Number(card.dataset.question);
      const questionField = event.target.dataset.questionField;
      if (questionField) {
        editorQuestions[questionIndex][questionField] = questionField === 'maxStrikes'
          ? event.target.valueAsNumber
          : event.target.value;
      }
      const answerRow = event.target.closest('[data-answer]');
      const answerField = event.target.dataset.answerField;
      if (answerRow && answerField) editorQuestions[questionIndex].answers[Number(answerRow.dataset.answer)][answerField] = event.target.value;
    });
    $('#question-editor-list').addEventListener('click', (event) => {
      const card = event.target.closest('[data-question]');
      if (!card) return;
      const index = Number(card.dataset.question);
      if (event.target.closest('[data-delete-question]')) {
        editorQuestions.splice(index, 1);
      } else if (event.target.closest('[data-move="up"]') && index > 0) {
        [editorQuestions[index - 1], editorQuestions[index]] = [editorQuestions[index], editorQuestions[index - 1]];
      } else if (event.target.closest('[data-move="down"]') && index < editorQuestions.length - 1) {
        [editorQuestions[index + 1], editorQuestions[index]] = [editorQuestions[index], editorQuestions[index + 1]];
      } else if (event.target.closest('[data-add-answer]')) {
        editorQuestions[index].answers.push({ text: '', points: 1 });
      } else if (event.target.closest('[data-move-answer]')) {
        const answerIndex = Number(event.target.closest('[data-answer]').dataset.answer);
        const direction = event.target.closest('[data-move-answer]').dataset.moveAnswer;
        const targetIndex = direction === 'up' ? answerIndex - 1 : answerIndex + 1;
        if (targetIndex >= 0 && targetIndex < editorQuestions[index].answers.length) {
          [editorQuestions[index].answers[answerIndex], editorQuestions[index].answers[targetIndex]] =
            [editorQuestions[index].answers[targetIndex], editorQuestions[index].answers[answerIndex]];
        }
      } else if (event.target.closest('[data-delete-answer]')) {
        const answerIndex = Number(event.target.closest('[data-answer]').dataset.answer);
        if (editorQuestions[index].answers.length <= 2) return showMessage('Each question needs at least two answers.', $('#editor-message'), 'error');
        editorQuestions[index].answers.splice(answerIndex, 1);
      } else return;
      $('#editor-message').hidden = true;
      renderEditor();
    });
    $('#save-questions').addEventListener('click', async () => {
      try {
        const result = await request('updateQuestions', { questions: editorQuestions });
        render(result.state);
        showMessage('Question bank saved.', $('#editor-message'));
      } catch (error) { showMessage(error.message, $('#editor-message'), 'error'); }
    });
    function canonicalQuestionExport(questions = editorQuestions) {
      return questions.map((item, index) => {
        const maxStrikes = item.maxStrikes ?? 3;
        if (!Number.isSafeInteger(maxStrikes) || maxStrikes < 1) {
          throw new Error(`Question ${index + 1}: maxStrikes must be a positive integer.`);
        }
        return {
          text: item.question,
          maxStrikes,
          answers: item.answers.map((answer) => ({ text: answer.text, points: answer.points }))
        };
      });
    }
    function setExportMessage(text, error = false) {
      const target = $('#export-error');
      target.textContent = text;
      target.hidden = !text;
      target.classList.toggle('is-error', error);
    }
    function openExportModal() {
      try {
        const questions = editorQuestions.length ? editorQuestions : current.questions;
        const payload = canonicalQuestionExport(questions);
        const textarea = $('#export-json');
        textarea.value = JSON.stringify(payload, null, 2);
        textarea.focus();
        textarea.select();
        setExportMessage('');
        $('#export-modal').hidden = false;
      } catch (error) {
        setExportMessage(error.message || 'Could not prepare the export.', true);
        $('#export-modal').hidden = false;
      }
    }
    $('#export-questions').addEventListener('click', () => {
      try {
        openExportModal();
      } catch (error) {
        showMessage(error.message, $('#editor-message'), 'error');
      }
    });
    $('#close-export').addEventListener('click', () => $('#export-modal').hidden = true);
    $('#close-export-inline').addEventListener('click', () => $('#export-modal').hidden = true);
    $('[data-close-export]').addEventListener('click', () => $('#export-modal').hidden = true);
    $('#copy-export').addEventListener('click', async () => {
      const text = $('#export-json').value;
      try {
        if (navigator.clipboard && window.isSecureContext) {
          await navigator.clipboard.writeText(text);
        } else {
          $('#export-json').focus();
          $('#export-json').select();
          const success = document.execCommand('copy');
          if (!success) throw new Error('copy failed');
        }
        setExportMessage('Copied!');
        window.showToast('JSON Copied to Clipboard!', 'success');
        window.setTimeout(() => setExportMessage(''), 2000);
      } catch (error) {
        $('#export-json').focus();
        $('#export-json').select();
        setExportMessage('Press Ctrl/Cmd+C to copy.', true);
      }
    });
    $('#download-export').addEventListener('click', () => {
      let url = '';
      let link = null;
      let appended = false;
      try {
        const jsonString = $('#export-json').value;
        const blob = new Blob([jsonString], { type: 'application/json' });
        url = URL.createObjectURL(blob);
        link = document.createElement('a');
        link.href = url;
        link.download = 'questions.json';
        document.body.appendChild(link);
        appended = true;
        link.click();
        setExportMessage('');
      } catch (error) {
        setExportMessage(error.message || 'Download failed.', true);
      } finally {
        try {
          if (appended) document.body.removeChild(link);
        } catch (error) {
          setExportMessage(`Download cleanup failed: ${error.message}`, true);
        }
        try {
          if (url) URL.revokeObjectURL(url);
        } catch (error) {
          setExportMessage(`Download cleanup failed: ${error.message}`, true);
        }
      }
    });
    $('#import-questions').addEventListener('click', () => $('#import-file').click());
    $('#import-file').addEventListener('change', (event) => {
      const file = event.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          importQuestionText(typeof reader.result === 'string' ? reader.result : '');
          window.showToast('Questions imported successfully!', 'success');
        } catch (error) {
          window.showToast('Invalid JSON file.', 'error');
        } finally {
          event.target.value = '';
        }
      };
      reader.onerror = () => {
        window.showToast('Invalid JSON file.', 'error');
        event.target.value = '';
      };
      try {
        reader.readAsText(file);
      } catch (error) {
        window.showToast('Invalid JSON file.', 'error');
        event.target.value = '';
      }
    });
    $('#import-pasted').addEventListener('click', async () => {
      try {
        await importQuestionText($('#import-text').value);
        window.showToast('Questions imported successfully!', 'success');
      } catch (error) { window.showToast('Invalid JSON file.', 'error'); }
    });
    socket.on('hostState', render);

    return {
      get state() { return current; },
      sync,
      setOnline: (online) => {
        setConnection(connection, online);
        const message = 'Connection lost. Check your internet connection and try again.';
        if (!online && !current && !$('#host-route').hidden) showMessage(message, undefined, 'error');
        else if (online && $('#host-error').textContent === message) showMessage('');
      },
      updateShareLink,
      exitToHome
    };
  })();

  const player = (() => {
    let current = null;
    let lastRenderedPlayerQuestionKey = '';
    let previousQuestionKey = '';
    let previousStrikes = null;
    let previousRevealed = null;
    let joining = false;
    let preview = null;
    let previewMode = false;
    let lastReactionAt = 0;
    let reactionCooldownTimer = null;
    let submitSoundActivated = false;
    const connection = $('#player-connection');

    function triggerPlayerFlash(className) {
      const flash = $('#strike-flash');
      flash.classList.remove('strike-flash-active', 'correct-flash-active');
      void flash.offsetWidth;
      flash.classList.add(className);
    }

    function updatePlayerFeedback(state) {
      const question = state.session?.question;
      const team = state.player.team;
      const questionKey = question ? `${state.session.number}:${state.session.questionIndex}` : '';
      const strikes = question && questionKey
        ? {
          blue: Number(question.strikes?.blue) || 0,
          red: Number(question.strikes?.red) || 0
        }
        : null;
      const revealed = question?.board?.map((answer) => Boolean(answer.revealed)) || null;
      if (questionKey !== previousQuestionKey) {
        previousQuestionKey = questionKey;
        previousStrikes = strikes;
        previousRevealed = revealed;
        return;
      }
      if (team && strikes && previousStrikes && strikes[team] > previousStrikes[team]) {
        triggerPlayerFlash('strike-flash-active');
        const playerView = $('#player-view');
        playerView.classList.remove('player-screen-shake');
        void playerView.offsetWidth;
        playerView.classList.add('player-screen-shake');
      } else if (team && question && revealed && previousRevealed &&
        question.board.some((answer, index) =>
          answer.revealed && !previousRevealed[index] && answer.revealedBy === team
        )) {
        triggerPlayerFlash('correct-flash-active');
      }
      previousStrikes = strikes;
      previousRevealed = revealed;
    }

    function showError(text) {
      const target = $('#player-view').hidden ? $('#join-error') : $('#player-notice');
      target.textContent = text;
      target.hidden = true;
      if (text) window.showToast(text, 'error');
    }

    function join(code, name, playerId = '') {
      if (joining) return;
      joining = true;
      socket.timeout(8000).emit('joinRoom', { code, name, playerId }, (timeoutError, result) => {
        joining = false;
        if (timeoutError) {
          $('#player-reconnecting').hidden = true;
          showError('The server did not respond. Check your connection and try again.');
          return;
        }
        if (!result?.ok) {
          $('#player-reconnecting').hidden = true;
          showError(result?.error || 'Could not join this room.');
          if (playerId) {
            playerKeys.forEach((key) => localStorage.removeItem(key));
            current = null;
            $('#player-view').hidden = true;
            $('#reaction-controls').hidden = true;
            $('#join-panel').hidden = false;
          }
          return;
        }
        localStorage.setItem('feudPlayerCode', result.code);
        localStorage.setItem('feudPlayerId', result.playerId);
        localStorage.setItem('feudPlayerName', name);
        $('#player-reconnecting').hidden = true;
        $('#join-panel').hidden = true;
        $('#player-view').hidden = false;
        showError(result.duplicateName ? 'Another player is using that name. You can still join; your team assignments stay separate.' : '');
        render(result.state);
        renderRoute();
      });
    }

    function createPlayerAnswerTile(index) {
      const tile = document.createElement('div');
      tile.className = 'answer-tile player-answer-tile';
      tile.dataset.answerIndex = String(index);
      tile.innerHTML = `<div class="card-inner player-answer-flipper">
        <div class="player-answer-face player-answer-front">
          <span class="answer-index">${index + 1}</span>
          <span class="player-answer-placeholder" aria-label="Hidden answer">?</span>
        </div>
        <div class="player-answer-face player-answer-back">
          <span class="answer-index">${index + 1}</span>
          <span class="answer-copy"></span>
          <span class="answer-points"></span>
        </div>
      </div>`;
      return tile;
    }

    function renderPlayerAnswerBoard(question, questionChanged, answerBoard) {
      if (questionChanged) answerBoard.replaceChildren();
      const existingTiles = new Map(Array.from(answerBoard.children, (tile) => [tile.dataset.answerIndex, tile]));
      const retainedTiles = new Set();
      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      question.board.forEach((answer, index) => {
        let tile = existingTiles.get(String(index));
        const isNewTile = !tile;
        if (!tile) {
          tile = createPlayerAnswerTile(index);
          answerBoard.appendChild(tile);
        }
        const wasRevealed = tile.classList.contains('revealed');
        const wasPending = tile.classList.contains('player-reveal-pending');
        const wasTurning = tile.classList.contains('player-reveal-turning');
        const animateReveal = answer.revealed && !isNewTile && !questionChanged && !wasRevealed && !reducedMotion;
        const pending = answer.revealed && (wasPending || animateReveal);
        const turning = pending && wasTurning;
        const ownerClass = answer.revealedBy === 'blue' ? 'blue'
          : answer.revealedBy === 'red' ? 'red'
            : 'unmatched';
        tile.className = `answer-tile player-answer-tile${answer.revealed ? ` revealed ${ownerClass}` : ''}${pending ? ' player-reveal-pending' : ''}${turning ? ' player-reveal-turning' : ''}${questionChanged ? ' presentation-answer-enter' : ''}`;
        tile.style.animationDelay = questionChanged ? `${index * 0.1}s` : '';
        tile.querySelectorAll('.answer-index').forEach((element) => {
          element.textContent = String(index + 1);
        });
        const copy = tile.querySelector('.player-answer-back .answer-copy');
        const points = tile.querySelector('.player-answer-back .answer-points');
        copy.textContent = answer.revealed ? answer.text : '';
        points.textContent = answer.revealed ? String(answer.points) : '';
        retainedTiles.add(tile);

        if (animateReveal) {
          const flipper = tile.querySelector('.player-answer-flipper');
          flipper.addEventListener('transitionend', (event) => {
            if (event.propertyName !== 'transform' || !tile.classList.contains('player-reveal-pending')) return;
            tile.classList.remove('player-reveal-pending');
            tile.classList.remove('player-reveal-turning');
          }, { once: true });
          window.requestAnimationFrame(() => {
            if (tile.isConnected && tile.classList.contains('player-reveal-pending')) {
              tile.classList.add('player-reveal-turning');
            }
          });
        }
      });
      Array.from(answerBoard.children).forEach((tile) => {
        if (!retainedTiles.has(tile)) tile.remove();
      });
    }

    function renderPlayerScreen(state, refs = null) {
      const get = (id) => refs ? refs.get(id) : $(`#${id}`);
      get('answer-input').disabled = Boolean(state.readOnly);
      get('answer-form').querySelector('button').disabled = Boolean(state.readOnly);
      const roundScores = state.roundScores || { blue: 0, red: 0 };
      get('player-room-code').textContent = `ROOM ${state.code}`;
      get('waiting-name').textContent = `Hi, ${state.player.name}.`;
      get('waiting-blue').textContent = roundScores.blue;
      get('waiting-red').textContent = roundScores.red;
      get('game-blue').textContent = roundScores.blue;
      get('game-red').textContent = roundScores.red;
      const teamNames = state.teamNames || { blue: 'Blue', red: 'Red' };
      const blueName = teamNames.blue;
      const redName = teamNames.red;
      get('waiting-blue').parentElement.firstChild.textContent = `${blueName} `;
      get('waiting-red').parentElement.firstChild.textContent = `${redName} `;
      get('game-blue').parentElement.firstChild.textContent = `${blueName} `;
      get('game-red').parentElement.firstChild.textContent = `${redName} `;

      const question = state.session?.question;
      const questionKey = question && state.session
        ? `${state.session.number}:${state.session.questionIndex}:${question.text}`
        : '';
      const questionChanged = Boolean(questionKey && questionKey !== lastRenderedPlayerQuestionKey);
      if (!questionKey) lastRenderedPlayerQuestionKey = '';
      const assigned = Boolean(state.player.team);
      const inSession = assigned && state.session?.teams?.[state.player.team]?.includes(state.player.id);
      const spectator = Boolean(state.isSpectator);
      const shouldWait = !state.session || (!spectator && (!inSession || !question));
      get('player-waiting').hidden = !shouldWait;
      get('player-game').hidden = shouldWait;
      const waitingMessage = !state.session
        ? 'Waiting for the host to start'
        : spectator
          ? 'Game in Progress. You are in Spectator Mode. You will be added to a team in the next round.'
          : state.session.status === 'complete'
          ? 'Round complete. Waiting for the host to finish.'
          : inSession && state.session.status === 'ready'
            ? 'Teams are set. The host will start the first question.'
            : 'Round in progress. Waiting for the next group.';
      (refs ? refs.get('waiting-message') : $('.waiting-message')).textContent = waitingMessage;
      const waitingTeam = get('waiting-team');
      waitingTeam.hidden = !assigned;
      waitingTeam.className = `waiting-team ${state.player.team || ''}`;
      waitingTeam.textContent = assigned ? `${teamNames[state.player.team].toUpperCase()} TEAM` : '';
      if (shouldWait) {
        lastRenderedPlayerQuestionKey = '';
        return;
      }

      if (spectator) {
        get('team-badge').hidden = true;
        get('answer-form').hidden = true;
        get('answer-locked').hidden = true;
        get('player-session-label').textContent = `Round ${state.session.number} — ${teamNames.blue} ${roundScores.blue} / ${teamNames.red} ${roundScores.red}`;
        if (questionChanged) {
          get('player-question').textContent = question.text;
          get('player-question').classList.remove('presentation-question-enter');
          void get('player-question').offsetWidth;
          get('player-question').classList.add('presentation-question-enter');
        }
        get('player-turn-status').textContent = 'Game in Progress. You are in Spectator Mode.';
        renderPlayerAnswerBoard(question, questionChanged, get('player-answer-board'));
      } else {
      get('team-badge').className = `team-badge ${state.player.team}`;
      get('team-badge').hidden = false;
      get('team-badge').textContent = `${teamNames[state.player.team].toUpperCase()} TEAM`;
      get('player-session-label').textContent = `Round ${state.session.number} — ${teamNames.blue} ${roundScores.blue} / ${teamNames.red} ${roundScores.red}`;
      if (questionChanged) {
        get('player-question').textContent = question.text;
        get('player-question').classList.remove('presentation-question-enter');
        void get('player-question').offsetWidth;
        get('player-question').classList.add('presentation-question-enter');
      }
      const isActive = question.activeTeam === state.player.team && ['playing', 'steal'].includes(question.status);
      const hasSubmission = question.submissionReceived;
      const status = get('player-turn-status');
      status.className = 'player-turn-status';
      if (question.status === 'ended') {
        const winner = question.awardedTeam || question.activeTeam;
        const winningTeam = winner === 'blue' ? `${teamNames.blue} Team` : `${teamNames.red} Team`;
        status.textContent = `${winningTeam} wins this question, gaining ${question.accumulated} points`;
      } else if (question.status === 'steal' && !isActive) {
        status.textContent = 'Opposing Team Stealing';
      } else if (question.status === 'steal' && isActive) {
        status.textContent = hasSubmission ? 'Steal answer submitted. The host is resolving it.' : 'Your team has the steal: discuss and submit one answer.';
        status.classList.add('steal');
      } else if (isActive) {
        status.textContent = hasSubmission ? 'Answer submitted. Your team is locked in.' : 'Your team is active — discuss and submit one answer.';
      } else {
        status.textContent = `Question Points: ${question.accumulated}`;
      }
      renderPlayerAnswerBoard(question, questionChanged, get('player-answer-board'));
      const canSubmit = isActive && !hasSubmission;
      get('answer-form').hidden = !canSubmit;
      get('answer-locked').hidden = !(isActive && hasSubmission && question.status !== 'ended');
      }
      lastRenderedPlayerQuestionKey = questionKey;
    }

    function startPreview(code, team) {
      previewMode = true;
      if (!code || !['blue', 'red'].includes(team)) {
        preview = null;
        showError('This preview link is invalid. Open the preview from the host page.');
        return;
      }
      const changed = !preview || preview.code !== code.toUpperCase() || preview.team !== team;
      preview = { code: code.toUpperCase(), team };
      $('#leave-room').hidden = true;
      if (changed) {
        current = null;
        lastRenderedPlayerQuestionKey = '';
        $('#reaction-controls').hidden = true;
        showError('');
        connectPreview();
      }
    }

    function connectPreview() {
      if (!preview || !socket.connected) return;
      socket.timeout(8000).emit('previewJoin', preview, (timeoutError, result) => {
        if (timeoutError) return showError('The server did not respond. Check your connection and try again.');
        if (!result?.ok) return showError(result?.error || 'Could not open this player preview.');
        render(result.state);
      });
    }

    function exitToHome() {
      const wasJoined = Boolean(current && !current.readOnly);
      const wasPreview = previewMode;
      playerKeys.forEach((key) => localStorage.removeItem(key));
      current = null;
      preview = null;
      previewMode = false;
      $('#player-view').hidden = true;
      $('#reaction-controls').hidden = true;
      $('#join-panel').hidden = false;
      $('#join-form').hidden = false;
      $('#join-note').hidden = false;
      $('.join-back-link').hidden = false;
      $('#player-notice').hidden = true;
      $('#join-error').hidden = true;
      setRoute('');
      if (wasJoined || wasPreview) {
        const event = wasPreview ? 'previewLeave' : 'leaveRoom';
        socket.timeout(2500).emit(event, {}, (timeoutError, result) => {
          if (!timeoutError && result?.ok) return;
          console.error('Could not leave the player room cleanly; reconnecting the socket.', timeoutError || result?.error);
          socket.disconnect();
          socket.connect();
        });
      }
    }

    function render(nextState) {
      current = nextState;
      applyTheme(current.themeId);
      $('#join-panel').hidden = true;
      $('#player-view').hidden = false;
      $('#reaction-controls').hidden = Boolean(current.readOnly && !previewMode);
      updatePlayerFeedback(current);
      renderPlayerScreen(current);
    }

    function reconnect() {
      const identity = playerSaved();
      $('#player-reconnecting').hidden = false;
      $('#join-panel').hidden = false;
      $('#player-view').hidden = true;
      $('#reaction-controls').hidden = true;
      $('#join-form').hidden = true;
      $('#join-note').hidden = true;
      $('.join-back-link').hidden = true;
      $('#room-input').value = identity.code || '';
      $('#name-input').value = identity.name || '';
      join(identity.code, identity.name, identity.playerId);
    }

    $('#join-form').addEventListener('submit', (event) => {
      event.preventDefault();
      const code = $('#room-input').value.trim().toUpperCase();
      const name = $('#name-input').value.trim().slice(0, 20);
      showError('');
      join(code, name);
    });
    $('#room-input').addEventListener('input', (event) => {
      event.target.value = event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
    });
    $('#answer-input').addEventListener('input', (event) => {
      if (current?.readOnly) return;
      socket.emit('answerTyping', { typing: Boolean(event.target.value) }, (result) => {
        if (!result?.ok) showError(result?.error || 'Typing status could not be updated.');
      });
    });
    $('#answer-form').addEventListener('submit', (event) => {
      event.preventDefault();
      if (current?.readOnly) return;
      const answer = $('#answer-input').value;
      if (!answer) return;
      const button = $('#answer-form button');
      button.disabled = true;
      submitSoundActivated = true;
      socket.emit('submitAnswer', { answer }, (result) => {
        button.disabled = false;
        if (!result?.ok) {
          showError(result?.error || 'Answer could not be submitted.');
        } else {
          $('#answer-input').value = '';
          showError('');
          if (submitSoundActivated) {
            try {
              const audio = new Audio('/sounds/submit.mp3');
              audio.play().catch((error) => console.warn('Could not play submit sound.', error));
            } catch (error) {
              console.warn('Could not play submit sound.', error);
            }
          }
        }
      });
    });
    $('#reaction-toggle').addEventListener('click', () => {
      const controls = $('#reaction-controls');
      const open = controls.classList.toggle('is-open');
      $('#reaction-toggle').setAttribute('aria-expanded', String(open));
      $('#reaction-toggle').setAttribute('aria-label', open ? 'Close emoji reactions' : 'Open emoji reactions');
    });
    $('#reaction-controls').addEventListener('click', (event) => {
      const reaction = event.target.closest('[data-reaction]');
      if (!reaction || !current || current.readOnly) return;
      const now = Date.now();
      if (now - lastReactionAt < 2000) return;
      lastReactionAt = now;
      const buttons = [...$('#reaction-controls').querySelectorAll('[data-reaction]')];
      buttons.forEach((button) => { button.disabled = true; });
      if (reactionCooldownTimer) window.clearTimeout(reactionCooldownTimer);
      reactionCooldownTimer = window.setTimeout(() => {
        buttons.forEach((button) => { button.disabled = false; });
        reactionCooldownTimer = null;
      }, 2000);
      socket.emit('emojiReaction', { code: current.code, emoji: reaction.dataset.reaction }, (result) => {
        if (!result?.ok) showError(result?.error || 'Reaction could not be sent.');
      });
    });
    $('#leave-room').addEventListener('click', () => {
      if (current) socket.emit('leaveRoom', {}, () => {});
      playerKeys.forEach((key) => localStorage.removeItem(key));
      const code = current?.code || $('#room-input').value;
      current = null;
      $('#player-view').hidden = true;
      $('#reaction-controls').hidden = true;
      $('#join-panel').hidden = false;
      $('#join-form').hidden = false;
      $('#join-note').hidden = false;
      $('.join-back-link').hidden = false;
      $('#join-error').hidden = true;
      $('#room-input').value = code || '';
      setRoute('join');
    });
    socket.on('playerState', render);
    socket.on('playerRemoved', (message) => {
      playerKeys.forEach((key) => localStorage.removeItem(key));
      current = null;
      $('#player-view').hidden = true;
      $('#reaction-controls').hidden = true;
      $('#join-panel').hidden = false;
      $('#player-reconnecting').hidden = true;
      $('#join-form').hidden = false;
      $('#join-note').hidden = false;
      $('.join-back-link').hidden = false;
      showError(message);
      renderRoute();
    });

    return {
      reconnect,
      startPreview,
      connectPreview,
      exitToHome,
      setOnline: (online) => {
        setConnection(connection, online);
        const message = 'Connection lost. Check your internet connection and try again.';
        const target = $('#player-view').hidden ? $('#join-error') : $('#player-notice');
        if (!online) showError(message);
        else if (target.textContent === message) showError('');
      },
      get isPreview() { return previewMode; }
    };
  })();

  function navigateHome(event) {
    event.preventDefault();
    const credentials = hostSaved();
    const identity = playerSaved();
    if ((credentials.code && credentials.token) || host.state) {
      host.exitToHome();
    } else if ((identity.code && identity.playerId) || player.isPreview) {
      player.exitToHome();
    } else {
      setRoute('');
    }
  }

  $('#host-back-link').addEventListener('click', navigateHome);
  $('.join-back-link').addEventListener('click', navigateHome);
  document.querySelectorAll('.wordmark').forEach((link) => link.addEventListener('click', navigateHome));

  socket.on('connect', () => {
    host.setOnline(true);
    player.setOnline(true);
    const credentials = hostSaved();
    const identity = playerSaved();
    if (player.isPreview) {
      player.connectPreview();
    } else if (credentials.code && credentials.token) {
      renderRoute();
      host.sync();
    } else if (identity.code && identity.playerId && identity.name) {
      renderRoute();
      player.reconnect();
    }
  });
  socket.on('disconnect', () => {
    host.setOnline(false);
    player.setOnline(false);
  });
  socket.on('connect_error', () => {
    host.setOnline(false);
    player.setOnline(false);
  });

  window.addEventListener('hashchange', renderRoute);
  const initialHost = hostSaved();
  const initialPlayer = playerSaved();
  if (hashRoute().route === 'presentation') {
    renderRoute();
  } else if (initialHost.code && initialHost.token) {
    $('#host-reconnecting').hidden = false;
    $('#create-room').disabled = true;
    $('#create-room').hidden = true;
    $('#host-back-link').hidden = true;
    $('#host-leave').hidden = true;
    window.location.hash = 'host';
  } else if (initialPlayer.code && initialPlayer.playerId && initialPlayer.name) {
    $('#player-reconnecting').hidden = false;
    $('#join-form').hidden = true;
    $('#join-note').hidden = true;
    $('.join-back-link').hidden = true;
    window.location.hash = 'join';
  }
  else {
    const deepLinkRoom = hashRoute().room;
    if (deepLinkRoom) window.location.hash = 'join?room=' + encodeURIComponent(deepLinkRoom);
  }
  renderRoute();
})();
