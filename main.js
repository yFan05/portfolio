(() => {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(pointer: fine)').matches;

  // 數字跳動
  const countUp = (el) => {
    const to = Number(el.dataset.to);
    if (reduce || !to) return;
    const dur = 1400;
    const start = performance.now();
    const tick = (now) => {
      const p = Math.min((now - start) / dur, 1);
      el.textContent = Math.round(to * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(tick);
    };
    el.textContent = '0';
    requestAnimationFrame(tick);
  };

  // 捲動進場
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.classList.add('in');
      e.target.querySelectorAll('.count').forEach(countUp);
      io.unobserve(e.target);
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
  document.querySelectorAll('.reveal').forEach((el) => io.observe(el));

  // 導覽列：目前所在區塊
  const links = [...document.querySelectorAll('.nav nav a')];
  const navIo = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      links.forEach((a) => a.classList.toggle('active', a.getAttribute('href') === '#' + e.target.id));
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  document.querySelectorAll('section[id]').forEach((s) => navIo.observe(s));

  // 截圖輪播
  document.querySelectorAll('.shots').forEach((box) => {
    const shots = [...box.querySelectorAll('.shot')];
    const cap = box.querySelector('.shot-cap');
    const dotsWrap = box.querySelector('.shot-dots');
    const ms = Number(box.dataset.interval) || 3800;
    box.style.setProperty('--shot-ms', ms + 'ms');
    let idx = 0;
    let timer = null;
    const dots = shots.map((img, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('aria-label', img.alt);
      b.addEventListener('click', () => { show(i); restart(); });
      dotsWrap.appendChild(b);
      return b;
    });
    const show = (i) => {
      idx = (i + shots.length) % shots.length;
      shots.forEach((s, j) => s.classList.toggle('is-on', j === idx));
      dots.forEach((d, j) => {
        d.classList.remove('is-on');
        if (j === idx) { void d.offsetWidth; d.classList.add('is-on'); }
      });
      if (cap) cap.textContent = shots[idx].dataset.cap;
    };
    const restart = () => {
      clearInterval(timer);
      if (!reduce) timer = setInterval(() => show(idx + 1), ms);
    };
    box.addEventListener('mouseenter', () => { clearInterval(timer); box.classList.add('paused'); });
    box.addEventListener('mouseleave', () => {
      if (lb.open) return;
      box.classList.remove('paused'); show(idx); restart();
    });

    // 點圖放大
    const stage = box.querySelector('.shot-stage');
    const zoomBtn = document.createElement('button');
    zoomBtn.type = 'button';
    zoomBtn.className = 'shot-zoom';
    zoomBtn.setAttribute('aria-label', '放大檢視');
    zoomBtn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7"/></svg>';
    stage.appendChild(zoomBtn);

    const lb = document.createElement('dialog');
    lb.className = 'lightbox';
    lb.innerHTML = `
      <img alt="">
      <p class="lb-cap"></p>
      <button type="button" class="lb-btn lb-close" aria-label="關閉">✕</button>
      <button type="button" class="lb-btn lb-prev" aria-label="上一張">‹</button>
      <button type="button" class="lb-btn lb-next" aria-label="下一張">›</button>`;
    document.body.appendChild(lb);
    const lbImg = lb.querySelector('img');
    const lbCap = lb.querySelector('.lb-cap');
    const render = () => {
      lbImg.src = shots[idx].src;
      lbImg.alt = shots[idx].alt;
      lbCap.textContent = `${idx + 1} / ${shots.length}　${shots[idx].alt}`;
    };
    const step = (d) => { show(idx + d); render(); };
    const open = () => {
      clearInterval(timer);
      box.classList.add('paused');
      render();
      lb.showModal();
      document.documentElement.classList.add('lb-open');
    };
    stage.addEventListener('click', open);
    lb.querySelector('.lb-close').addEventListener('click', () => lb.close());
    lb.querySelector('.lb-prev').addEventListener('click', () => step(-1));
    lb.querySelector('.lb-next').addEventListener('click', () => step(1));
    lb.addEventListener('click', (e) => { if (e.target === lb) lb.close(); });
    lb.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') step(-1);
      if (e.key === 'ArrowRight') step(1);
    });
    let touchX = null;
    lb.addEventListener('touchstart', (e) => { touchX = e.touches[0].clientX; }, { passive: true });
    lb.addEventListener('touchend', (e) => {
      if (touchX === null) return;
      const dx = e.changedTouches[0].clientX - touchX;
      if (Math.abs(dx) > 40) step(dx < 0 ? 1 : -1);
      touchX = null;
    });
    lb.addEventListener('close', () => {
      document.documentElement.classList.remove('lb-open');
      if (!box.matches(':hover')) { box.classList.remove('paused'); show(idx); restart(); }
    });

    show(0);
    restart();
  });

  if (!finePointer || reduce) return;

  // 游標光暈
  const glow = document.querySelector('.cursor-glow');
  window.addEventListener('pointermove', (e) => {
    glow.style.setProperty('--cx', e.clientX + 'px');
    glow.style.setProperty('--cy', e.clientY + 'px');
  }, { passive: true });

  // 卡片聚光
  document.querySelectorAll('.spot').forEach((el) => {
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      el.style.setProperty('--mx', (e.clientX - r.left) + 'px');
      el.style.setProperty('--my', (e.clientY - r.top) + 'px');
    });
  });
})();
