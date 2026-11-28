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
  const themeTitles = {
    default: 'Family Feud',
    christmas: 'Christmas Feud',
    easter: 'Easter Feud'
  };
  const themeNames = {
    default: 'Default',
    christmas: 'Christmas',
    easter: 'Easter'
  };
  const escape = (value) => String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[character]);
  const presentationKey = 'feudPresentationCode';
  const routeRoom = () => {
    const hashQuery = window.location.hash.includes('?')
      ? window.location.hash.slice(window.location.hash.indexOf('?') + 1)
      : '';
    return new URLSearchParams(window.location.search).get('room') ||
      new URLSearchParams(hashQuery).get('room') ||
      localStorage.getItem(presentationKey) || '';
  };
  let roomCode = routeRoom().trim().toUpperCase();
  if (roomCode) localStorage.setItem(presentationKey, roomCode);
  let publicBase = window.location.origin;
  let hasJoined = false;
  let renderedQuestionKey = '';
  let previousStrikes = { blue: 0, red: 0 };
  let previousAudioQuestionKey = '';
  let previousAudioStrikes = null;
  let previousAudioRevealed = null;
  let previousAudioFinalScore = false;
  let soundEnabled = false;
  let audioUnlocked = false;
  let audioContext = null;
  const soundBuffers = new Map();
  const activeSoundGains = new Set();
  const activeAudioElements = new Set();
  let currentTeamNames = { blue: 'Blue', red: 'Red' };
  let winningParticles = null;
  function teamName(team) {
    return currentTeamNames[team] || (team === 'blue' ? 'Blue' : 'Red');
  }

  function updateSoundEnabled(enabled) {
    soundEnabled = enabled === true;
    if (audioContext) {
      activeSoundGains.forEach((gain) => {
        gain.gain.setValueAtTime(soundEnabled ? 1 : 0, audioContext.currentTime);
      });
    }
    activeAudioElements.forEach((audio) => {
      audio.muted = !soundEnabled;
    });
    const banner = $('#presentation-audio-unlock');
    banner.hidden = !soundEnabled || audioUnlocked;
  }

  function unlockAudio() {
    if (audioUnlocked) return;
    const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextConstructor) {
      audioUnlocked = true;
      updateSoundEnabled(soundEnabled);
      return;
    }
    try {
      if (!audioContext) audioContext = new AudioContextConstructor();
      audioContext.resume().then(() => {
        if (audioContext.state !== 'running') return;
        audioUnlocked = true;
        updateSoundEnabled(soundEnabled);
      }).catch((error) => console.warn('Could not unlock presentation audio.', error));
    } catch (error) {
      console.warn('Could not initialize presentation audio.', error);
    }
  }

  function loadSoundBuffer(name, context) {
    let bufferPromise = soundBuffers.get(name);
    if (!bufferPromise) {
      bufferPromise = fetch(`/sounds/${name}.mp3`)
        .then((response) => {
          if (!response.ok) throw new Error(`Could not load ${name} sound.`);
          return response.arrayBuffer();
        })
        .then((data) => context.decodeAudioData(data));
      soundBuffers.set(name, bufferPromise);
      bufferPromise.catch(() => {
        if (soundBuffers.get(name) === bufferPromise) soundBuffers.delete(name);
      });
    }
    return bufferPromise;
  }

  function playSound(name) {
    if (!soundEnabled || !audioUnlocked) return;
    if (!audioContext) {
      const audio = new Audio(`/sounds/${name}.mp3`);
      audio.muted = !soundEnabled;
      activeAudioElements.add(audio);
      audio.addEventListener('ended', () => activeAudioElements.delete(audio), { once: true });
      audio.play().catch((error) => {
        activeAudioElements.delete(audio);
        console.warn(`Could not play ${name} sound.`, error);
      });
      return;
    }
    const context = audioContext;
    if (context.state !== 'running') {
      context.resume().then(() => {
        if (context.state === 'running') playSound(name);
      }).catch((error) => console.warn(`Could not resume audio for ${name}.`, error));
      return;
    }
    loadSoundBuffer(name, context).then((buffer) => {
      if (!soundEnabled || !audioUnlocked || context !== audioContext) return;
      const source = context.createBufferSource();
      const gain = context.createGain();
      gain.gain.value = soundEnabled ? 1 : 0;
      source.buffer = buffer;
      source.connect(gain);
      gain.connect(context.destination);
      activeSoundGains.add(gain);
      source.addEventListener('ended', () => {
        activeSoundGains.delete(gain);
        source.disconnect();
        gain.disconnect();
      }, { once: true });
      source.start();
    }).catch((error) => console.warn(`Could not play ${name} sound.`, error));
  }

  function playStateSounds(state, question) {
    updateSoundEnabled(state.soundEnabled);
    const session = state.session;
    const questionKey = question && session
      ? `${session.number}:${session.questionIndex}`
      : '';
    const strikes = question
      ? {
        blue: Number(question.strikes?.blue) || 0,
        red: Number(question.strikes?.red) || 0
      }
      : null;
    const revealed = question?.answers?.map((answer) => Boolean(answer.revealed)) || null;
    if (questionKey !== previousAudioQuestionKey) {
      previousAudioQuestionKey = questionKey;
      previousAudioStrikes = strikes;
      previousAudioRevealed = revealed;
    } else {
      const strikeAdded = strikes && previousAudioStrikes &&
        (strikes.blue > previousAudioStrikes.blue || strikes.red > previousAudioStrikes.red);
      const enteredSteal = question?.status === 'steal' && previousAudioStatus !== 'steal';
      if (enteredSteal) playSound('steal');
      else if (strikeAdded) playSound('strike');
      if (question && revealed && previousAudioRevealed &&
        question.answers.some((answer, index) =>
          answer.revealed && !previousAudioRevealed[index] &&
          ['blue', 'red'].includes(answer.revealedBy)
        )) playSound('correct');
    }
    previousAudioStrikes = strikes;
    previousAudioRevealed = revealed;
    previousAudioStatus = question?.status || '';
    const finalScoreShown = Boolean(session?.finalScoreShown);
    if (finalScoreShown && !previousAudioFinalScore) playSound('win');
    previousAudioFinalScore = finalScoreShown;
  }

  let previousAudioStatus = '';

  function applyTheme(themeId) {
    const id = Object.hasOwn(themeTitles, themeId) ? themeId : 'default';
    document.documentElement.dataset.theme = id;
    document.title = themeTitles[id];
    document.querySelectorAll('[data-theme-title]').forEach((element) => {
      element.textContent = themeTitles[id];
    });
    const themeColor = document.querySelector('meta[name="theme-color"]');
    if (themeColor) themeColor.content = getComputedStyle(document.documentElement).getPropertyValue('--theme-bg').trim();
    return id;
  }

  function startWinningParticles(winner) {
    if (winningParticles) return;
    const canvas = document.createElement('canvas');
    canvas.className = 'particle-canvas winning-particles';
    canvas.setAttribute('aria-hidden', 'true');
    document.body.appendChild(canvas);
    const context = canvas.getContext('2d');
    let width = canvas.width = window.innerWidth;
    let height = canvas.height = window.innerHeight;
    const teamColor = winner === 'blue' ? '#2E7DD1' : winner === 'red' ? '#D13B3B' : '#FFD700';
    const colors = ['#FFD700', '#FFF1A8', teamColor];
    let particles = [];
    function draw() {
      context.clearRect(0, 0, width, height);
      if (particles.length < 200) {
        particles.push({
          x: Math.random() * width, y: -10,
          vx: (Math.random() - 0.5) * 0.3,
          vy: 0.35 + Math.random() * 0.5,
          radius: 2 + Math.random() * 3,
          color: colors[Math.floor(Math.random() * colors.length)]
        });
      }
      particles = particles.filter((particle) => particle.y < height * 0.55);
      particles.forEach((particle) => {
        particle.x += particle.vx;
        particle.y += particle.vy;
        context.globalAlpha = Math.max(0, 0.85 * (1 - particle.y / (height * 0.55)));
        context.fillStyle = particle.color;
        context.beginPath();
        context.arc(particle.x, particle.y, particle.radius, 0, Math.PI * 2);
        context.fill();
      });
      context.globalAlpha = 1;
      winningParticles.frame = window.requestAnimationFrame(draw);
    }
    winningParticles = { canvas, frame: 0 };
    draw();
  }

  function stopWinningParticles() {
    if (!winningParticles) return;
    window.cancelAnimationFrame(winningParticles.frame);
    winningParticles.canvas.remove();
    winningParticles = null;
  }

  function updateJoinInfo(code) {
    $('#presentation-room-code').textContent = code;
    const joinUrl = new URL('/', publicBase || window.location.origin);
    joinUrl.searchParams.set('room', code);
    $('#presentation-join-url').href = joinUrl.toString();
    $('#presentation-join-url').textContent = joinUrl.toString();
    $('#presentation-qr-image').src = `/qr.svg?url=${encodeURIComponent(joinUrl.toString())}`;
  }

  function showError(message) {
    const error = $('#presentation-error');
    error.textContent = '';
    error.hidden = true;
    if (message) window.showToast(message, 'error');
  }

  function renderStrikes(question) {
    const strikes = question?.strikes || { blue: 0, red: 0 };
    const maxStrikes = question?.maxStrikes ?? 3;
    ['blue', 'red'].forEach((team) => {
      const count = Math.max(0, Math.min(maxStrikes, Number(strikes[team]) || 0));
      const element = $(`#presentation-${team}-strikes`);
      element.setAttribute('aria-label', `${team.toUpperCase()} team: ${count} of ${maxStrikes} strikes`);
      element.innerHTML = Array.from({ length: maxStrikes }, (_, index) => {
        const isStrike = index < count;
        const animate = isStrike && count > previousStrikes[team] && index === count - 1;
        return `<span class="${isStrike ? 'strike-on' : ''}${animate ? ' strike-arrive' : ''}" aria-hidden="true">${isStrike ? '×' : '○'}</span>`;
      }).join('') + '<span class="strike-on" aria-hidden="true" hidden>×</span>';
      previousStrikes[team] = count;
    });
  }

  function animateStrike(team) {
    const strikeBoard = $(`#presentation-${team}-strikes`);
    const source = strikeBoard.querySelector('.strike-arrive') ||
      strikeBoard.querySelector('.strike-on:not([hidden])') ||
      strikeBoard.querySelector('.strike-on[hidden]');
    const effects = $('#presentation-effects');
    if (!source || !effects) return;
    const strike = source.cloneNode(true);
    strike.removeAttribute('hidden');
    strike.classList.remove('strike-arrive');
    strike.classList.add('presentation-strike-impact');
    strike.setAttribute('aria-hidden', 'true');
    effects.appendChild(strike);
    const cleanup = () => {
      window.clearTimeout(cleanup.timer);
      strike.remove();
    };
    cleanup.timer = window.setTimeout(cleanup, 1700);
    strike.addEventListener('animationend', cleanup, { once: true });
  }

  function showReaction(emoji) {
    const effects = $('#presentation-effects');
    const element = document.createElement('span');
    element.className = 'presentation-reaction';
    element.textContent = emoji;
    element.style.left = `${10 + Math.random() * 80}%`;
    effects.appendChild(element);
    const cleanup = () => {
      window.clearTimeout(cleanup.timer);
      element.remove();
    };
    cleanup.timer = window.setTimeout(cleanup, 3200);
    element.addEventListener('animationend', cleanup, { once: true });
  }

  function renderTurn(question) {
    const isActive = Boolean(question && ['playing', 'steal'].includes(question.status));
    const activeTeam = question?.activeTeam;
    const activeTeamBanner = $('#presentation-active-team');

    document.querySelector('.score-blue').classList.toggle('is-active', isActive && activeTeam === 'blue');
    document.querySelector('.score-blue').classList.toggle('is-inactive', isActive && activeTeam !== 'blue');
    document.querySelector('.score-red').classList.toggle('is-active', isActive && activeTeam === 'red');
    document.querySelector('.score-red').classList.toggle('is-inactive', isActive && activeTeam !== 'red');

    activeTeamBanner.hidden = !isActive;
    activeTeamBanner.className = `presentation-active-team${isActive ? ` ${activeTeam}` : ''}${question?.status === 'steal' ? ' steal' : ''}`;
    activeTeamBanner.textContent = !isActive ? '' : question.status === 'steal'
      ? `STEAL ATTEMPT: ${teamName(activeTeam).toUpperCase()} TEAM`
      : `${teamName(activeTeam).toUpperCase()} TEAM IS ANSWERING`;
  }

  function render(state) {
    hasJoined = true;
    $('#presentation-reconnecting').hidden = true;
    showError('');
    roomCode = state.code;
    localStorage.setItem(presentationKey, roomCode);
    const themeId = applyTheme(state.themeId);
    const teamNames = state.teamNames || { blue: 'Blue', red: 'Red' };
    currentTeamNames = teamNames;
    document.querySelector('.presentation-scoreboard .score-blue .team-label').textContent = teamNames.blue.toUpperCase();
    document.querySelector('.presentation-scoreboard .score-red .team-label').textContent = teamNames.red.toUpperCase();
    $('#presentation-final-blue').querySelector('.presentation-final-label').textContent = teamNames.blue.toUpperCase();
    $('#presentation-final-red').querySelector('.presentation-final-label').textContent = teamNames.red.toUpperCase();
    $('#presentation-theme-name').textContent = themeNames[themeId];
    updateJoinInfo(roomCode);
    const scores = state.roundScores || { blue: 0, red: 0 };
    const questionNumber = state.session ? Number(state.session.questionIndex ?? 0) + 1 : 0;
    $('#presentation-blue-score').textContent = scores.blue;
    $('#presentation-red-score').textContent = scores.red;
    $('#presentation-question-number').textContent = questionNumber;

    const question = state.session?.question;
    const questionKey = question && state.session
      ? `${state.session.number}:${state.session.questionIndex}`
      : '';
    const isSameQuestion = renderedQuestionKey === questionKey;
    const strikeCounts = question?.strikes || { blue: 0, red: 0 };
    const previousStrikeCounts = { ...previousStrikes };
    playStateSounds(state, question);
    renderStrikes(question);
    if (isSameQuestion) {
      ['blue', 'red'].forEach((team) => {
        if (Number(strikeCounts[team]) > Number(previousStrikeCounts[team])) animateStrike(team);
      });
    }
    renderTurn(question);
    $('#steal-vignette').classList.toggle('is-active', question?.status === 'steal');

    if (state.session?.finalScoreShown) {
      $('#presentation-game').hidden = true;
      const finalScore = $('#presentation-final');
      finalScore.hidden = false;
      const winner = scores.blue === scores.red ? 'tie' : scores.blue > scores.red ? 'blue' : 'red';
      finalScore.className = `presentation-final${winner === 'tie' ? '' : ` ${winner}-wins`}`;
      $('#presentation-final-blue-score').textContent = scores.blue;
      $('#presentation-final-red-score').textContent = scores.red;
      $('#presentation-final-blue').classList.toggle('is-winner', winner === 'blue');
      $('#presentation-final-blue').classList.toggle('is-loser', winner === 'red');
      $('#presentation-final-red').classList.toggle('is-winner', winner === 'red');
      $('#presentation-final-red').classList.toggle('is-loser', winner === 'blue');
      startWinningParticles(winner);
      return;
    }

    $('#presentation-final').hidden = true;
    stopWinningParticles();
    $('#presentation-game').hidden = false;
    const questionText = question?.text || 'Waiting for the host to start a question';
    const answerBoard = $('#presentation-answer-board');
    if (!isSameQuestion) answerBoard.replaceChildren();
    const existingTiles = new Map(Array.from(answerBoard.children, (tile) => [tile.dataset.answerIndex, tile]));
    const retainedTiles = new Set();
    const questionElement = $('#presentation-question');
    questionElement.classList.remove('presentation-question-enter');
    questionElement.textContent = questionText;
    if (!isSameQuestion && question) {
      requestAnimationFrame(() => questionElement.classList.add('presentation-question-enter'));
    }
    renderedQuestionKey = questionKey;
    const submissionBox = $('#presentation-submission');
    submissionBox.hidden = !question?.submission;
    submissionBox.className = `presentation-submission${question?.submission ? ` ${question.submission.team}` : ''}`;
    submissionBox.textContent = question?.submission
      ? `${teamName(question.submission.team).toUpperCase()} TEAM SUBMITTED: "${question.submission.text}"`
      : '';
    (question?.answers || []).forEach((answer, index) => {
      let tile = existingTiles.get(String(index));
      const isNewTile = !tile;
      if (!tile) {
        tile = document.createElement('div');
        tile.dataset.answerIndex = String(index);
        tile.innerHTML = `<div class="card-inner presentation-answer-flipper">
          <div class="presentation-answer-face presentation-answer-front">
            <span class="answer-index">${index + 1}</span>
            <span class="presentation-answer-placeholder" aria-label="Hidden answer">?</span>
          </div>
          <div class="presentation-answer-face presentation-answer-back">
            <span class="answer-index">${index + 1}</span>
            <span class="answer-copy"></span>
            <span class="answer-points"></span>
          </div>
        </div>`;
        answerBoard.appendChild(tile);
      }
      const wasRevealed = tile.classList.contains('revealed');
      const wasPending = tile.classList.contains('presentation-reveal-pending');
      const wasTurning = tile.classList.contains('presentation-reveal-turning');
      const animateReveal = answer.revealed && isSameQuestion && !isNewTile && !wasRevealed;
      const reducedMotion = animateReveal && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const pending = answer.revealed && (wasPending || (animateReveal && !reducedMotion));
      const turning = pending && wasTurning;
      const ownerClass = answer.revealedBy === 'blue' ? 'blue'
        : answer.revealedBy === 'red' ? 'red'
          : 'unmatched';
      const animateQuestion = Boolean(question && !isSameQuestion);
      tile.className = `answer-tile presentation-answer-tile${answer.revealed ? ` revealed ${ownerClass}` : ''}${pending ? ' presentation-reveal-pending' : ''}${turning ? ' presentation-reveal-turning' : ''}${animateQuestion ? ' presentation-answer-enter' : ''}`;
      tile.style.animationDelay = animateQuestion ? `${index * 0.1}s` : '';
      tile.querySelectorAll('.answer-index').forEach((element) => {
        element.textContent = String(index + 1);
      });
      tile.querySelector('.presentation-answer-back .answer-copy').textContent = answer.revealed ? answer.text : '';
      tile.querySelector('.presentation-answer-back .answer-points').textContent = answer.revealed ? String(answer.points) : '';
      retainedTiles.add(tile);

      if (animateReveal && !reducedMotion) {
        const flipper = tile.querySelector('.presentation-answer-flipper');
        flipper.addEventListener('transitionend', (event) => {
          if (event.propertyName !== 'transform' || !tile.classList.contains('presentation-reveal-pending')) return;
          tile.classList.remove('presentation-reveal-pending');
          tile.classList.remove('presentation-reveal-turning');
        }, { once: true });
        requestAnimationFrame(() => {
          if (tile.isConnected && tile.classList.contains('presentation-reveal-pending')) {
            tile.classList.add('presentation-reveal-turning');
          }
        });
      }
    });
    Array.from(answerBoard.children).forEach((tile) => {
      if (!retainedTiles.has(tile)) tile.remove();
    });
  }

  function join() {
    if (!roomCode) {
      showError('Open this page with a room code, or join a room from the host page.');
      $('#presentation-reconnecting').hidden = true;
      return;
    }
    socket.emit('presentationJoin', { code: roomCode }, (result) => {
      if (!result?.ok) {
        hasJoined = false;
        $('#presentation-reconnecting').hidden = true;
        showError(result?.error || 'Could not join this room.');
        return;
      }
      if (result.state) render(result.state);
    });
  }

  fetch('/config')
    .then((response) => {
      if (!response.ok) throw new Error('Could not load public URL settings.');
      return response.json();
    })
    .then((config) => {
      if (config.publicUrl) publicBase = config.publicUrl;
      if (roomCode) updateJoinInfo(roomCode);
    })
    .catch((error) => console.error(error));

  socket.on('presentationState', render);
  socket.on('setSoundState', ({ enabled } = {}) => updateSoundEnabled(enabled));
  socket.on('emojiReaction', ({ emoji } = {}) => {
    if (['🔥', '😂', '😡', '👏', '💩'].includes(emoji)) showReaction(emoji);
  });
  socket.on('strike/fail', ({ team } = {}) => {
    if (!['blue', 'red'].includes(team)) return;
    playSound('strike');
    animateStrike(team);
  });
  socket.on('connect', () => {
    $('#presentation-reconnecting').hidden = false;
    join();
  });
  socket.on('disconnect', () => {
    $('#presentation-reconnecting').hidden = false;
  });
  document.addEventListener('pointerdown', unlockAudio);
  socket.on('connect_error', () => {
    $('#presentation-reconnecting').hidden = false;
    if (!hasJoined) showError('Unable to connect. Retrying…');
  });
  if (!roomCode) showError('Open this page with a room code, or join a room from the host page.');
})();
