(() => {
  const root = document.getElementById('listen');
  if (!root) return;

  const cards = [...root.querySelectorAll('.deck-card')];
  const audios = Object.fromEntries([...root.querySelectorAll('audio')].map((a) => [a.dataset.key, a]));
  const txs = Object.fromEntries([...root.querySelectorAll('.tx')].map((t) => [t.dataset.key, t]));
  const btn = root.querySelector('.player-btn');
  const seek = root.querySelector('.player-seek');
  const fill = root.querySelector('.player-fill');
  const time = root.querySelector('.player-time');
  const txStyle = root.querySelector('.tx-style');
  const scroller = root.querySelector('.tx-scroll');
  const frame = document.querySelector('#audio-video iframe');
  let video = null; // YouTube 播放器，API 載入完成後才有
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const keys = cards.map((c) => c.dataset.key);

  const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  let active = keys[0];
  let currentLine = -1;

  const audio = () => audios[active];
  const lines = () => [...txs[active].querySelectorAll('li')];
  const cardOf = (key) => cards.find((c) => c.dataset.key === key);

  const setPlaying = (on) => {
    root.classList.toggle('playing', on);
    if (on) root.classList.add('started');
    btn.setAttribute('aria-label', on ? '暫停' : '播放');
  };

  const showLine = (i, follow) => {
    if (i === currentLine) return;
    currentLine = i;
    const ls = lines();
    ls.forEach((li, j) => li.classList.toggle('is-on', j === i));
    if (follow && ls[i]) {
      // 只捲逐字稿框，不動整頁
      const li = ls[i];
      const target = li.offsetTop - scroller.clientHeight / 2 + li.offsetHeight / 2;
      scroller.scrollTo({ top: Math.max(0, target), behavior: 'smooth' });
    }
  };

  const update = () => {
    const a = audio();
    const d = a.duration || 0;
    const t = a.currentTime;
    const p = d ? t / d : 0;
    fill.style.width = `${p * 100}%`;
    seek.value = Math.round(p * 1000);
    time.textContent = d ? `${fmt(t)} / ${fmt(d)}` : '0:00';
    const ls = lines();
    let i = 0;
    while (i + 1 < ls.length && t >= Number(ls[i + 1].dataset.t)) i++;
    showLine(i, !a.paused);
  };

  const setMissing = () => {
    const missing = audio().error !== null;
    root.classList.toggle('no-audio', missing);
    btn.disabled = missing;
    seek.disabled = missing;
    if (missing) time.textContent = '準備中';
  };

  // 卡片疊排序：被選的那張移到最上面，其餘依原順序往後排
  const layout = () => {
    const order = [active, ...keys.filter((k) => k !== active)];
    cards.forEach((card) => {
      const pos = order.indexOf(card.dataset.key);
      const style = card.dataset.style;
      card.style.setProperty('--pos', pos);
      card.classList.toggle('is-active', pos === 0);
      card.setAttribute('aria-pressed', String(pos === 0));
      card.setAttribute('aria-label', pos === 0 ? `播放或暫停：${style}` : `切換到${style}`);
    });
  };

  // 從後面抽出來：先往上滑出疊外，過半時換到最上層再落回原位
  const pullToFront = (card) => {
    if (reduceMotion.matches || !card.animate) return;
    const from = getComputedStyle(card).transform;
    const lift = -Math.round(card.offsetHeight * 0.62);
    card.animate([
      { transform: from === 'none' ? 'translateY(0)' : from, zIndex: 0 },
      { transform: `translateY(${lift}px) rotate(-2.5deg)`, zIndex: 0, offset: 0.46 },
      { transform: `translateY(${lift}px) rotate(-2.5deg)`, zIndex: 9, offset: 0.47 },
      { transform: 'translateY(0) rotate(0)', zIndex: 9 },
    ], { duration: 720, easing: 'cubic-bezier(.3, .7, .2, 1)' });
  };

  const play = () => { if (!root.classList.contains('no-audio')) audio().play().catch(() => {}); };

  const select = (key, autoplay) => {
    if (key === active) return;
    const card = cardOf(key);
    audio().pause();
    // 舊音檔的 pause 事件到達時 active 已換掉，所以這裡直接把按鈕改回「播放」
    setPlaying(false);
    active = key;
    currentLine = -1;
    root.dataset.key = key;
    Object.entries(txs).forEach(([k, t]) => { t.hidden = k !== key; });
    txStyle.textContent = card.dataset.style;
    scroller.scrollTop = 0;
    root.classList.remove('started');
    pullToFront(card);
    layout();
    setMissing();
    update();
    if (autoplay) play();
  };

  Object.entries(audios).forEach(([key, a]) => {
    a.addEventListener('play', () => {
      if (key !== active) { a.pause(); return; }
      Object.values(audios).forEach((o) => { if (o !== a) o.pause(); });
      video?.pauseVideo?.();
      setPlaying(true);
    });
    a.addEventListener('pause', () => { if (key === active) setPlaying(false); });
    a.addEventListener('ended', () => { a.currentTime = 0; });
    ['timeupdate', 'loadedmetadata', 'seeked'].forEach((ev) => a.addEventListener(ev, () => { if (key === active) update(); }));
    a.addEventListener('error', () => { if (key === active) setMissing(); });
  });

  const toggle = () => (audio().paused ? play() : audio().pause());
  btn.addEventListener('click', toggle);
  seek.addEventListener('input', () => {
    const a = audio();
    if (a.duration) a.currentTime = (seek.value / 1000) * a.duration;
  });

  // 點最上面那張＝播放／暫停；點後面露出的下緣＝換到那張（原本在播就接著播）
  cards.forEach((card) => card.addEventListener('click', () => {
    const key = card.dataset.key;
    if (key === active) toggle();
    else select(key, !audio().paused);
  }));

  // 點句子從那裡播放
  Object.entries(txs).forEach(([key, tx]) => {
    tx.querySelectorAll('li').forEach((li) => li.addEventListener('click', () => {
      if (key !== active || root.classList.contains('no-audio')) return;
      audio().currentTime = Number(li.dataset.t) + 0.02;
      play();
    }));
  });

  // 影片開始播放時暫停試聽音檔
  if (frame) {
    window.onYouTubeIframeAPIReady = () => {
      video = new YT.Player(frame, {
        events: {
          onStateChange: (e) => {
            if (e.data === YT.PlayerState.PLAYING) Object.values(audios).forEach((a) => a.pause());
          },
        },
      });
    };
    const api = document.createElement('script');
    api.src = 'https://www.youtube.com/iframe_api';
    document.head.append(api);
  }

  root.dataset.key = active;
  Object.entries(txs).forEach(([k, t]) => { t.hidden = k !== active; });
  layout();
  setMissing();
  update();
})();
