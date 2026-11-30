// 냥빌더 식스샵 공통 움직임. 블록이 늦게 그려지거나 다시 그려져도 새로 붙은 요소만 한 번씩 처리한다.
(() => {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const once = (el, k) => (el.dataset['nb' + k] ? false : (el.dataset['nb' + k] = '1'));
  const pad = n => String(n).padStart(2, '0');
  // 식스샵이 메뉴 블록을 두 번 그리는 경우가 있어 맨 위(마지막) 것만 씀
  const theNav = () => [...document.querySelectorAll('.nav')].pop();

  // 섹션 사이 물결: 같은 모양을 두 번 이어 붙여 끊김 없이 흐르게
  const wavePath = (amp, phase) => {
    let d = 'M0 40';
    for (let x = 0; x <= 2880; x += 24) d += ` L${x} ${(40 + amp * Math.sin((x / 720) * 2 * Math.PI + phase)).toFixed(1)}`;
    return d + ' L2880 80 L0 80 Z';
  };
  const WAVE = `<svg class="back" viewBox="0 0 2880 80" preserveAspectRatio="none"><path d="${wavePath(14, 1.4)}"/></svg>` +
    `<svg viewBox="0 0 2880 80" preserveAspectRatio="none"><path d="${wavePath(11, 0)}"/></svg>`;

  // 스크롤하면 떠오르기
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .15 });

  // 성과 숫자: 화면에 들어오면 0부터 올라감 (글자 노드만 바꿔서 감시를 다시 깨우지 않게)
  const cio = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    cio.unobserve(e.target);
    const el = e.target, end = +el.dataset.count, t0 = performance.now();
    if (!el.firstChild) el.append('0');
    const step = t => { const k = Math.min(1, (t - t0) / 1400); el.firstChild.data = Math.round(end * (1 - Math.pow(1 - k, 3))).toLocaleString(); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }), { threshold: .5 });

  // 히어로 바다: 선 여러 개가 일렁이고 마우스 근처에서 조금 더 높아짐
  const sea = cv => {
    const ctx = cv.getContext('2d');
    let W, H, mx = -9999, t = 0;
    const size = () => { const r = devicePixelRatio || 1; W = cv.clientWidth; H = cv.clientHeight; cv.width = W * r; cv.height = H * r; ctx.setTransform(r, 0, 0, r, 0, 0); };
    const draw = () => {
      ctx.clearRect(0, 0, W, H);
      for (let i = 0; i < 9; i++) {
        const base = H * (0.25 + i * 0.085), amp = 10 + i * 2.2;
        ctx.beginPath();
        for (let x = 0; x <= W; x += 8) {
          const lift = 26 * Math.exp(-((x - mx) ** 2) / 26000);
          const y = base + Math.sin(x * 0.006 + t * (0.6 + i * 0.05) + i) * amp - lift * (1 - i / 12);
          x ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        }
        ctx.strokeStyle = `rgba(142,197,255,${0.08 + i * 0.035})`;
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
    };
    const loop = () => { if (!cv.isConnected) return; t += 0.012; draw(); requestAnimationFrame(loop); };
    size(); addEventListener('resize', () => { if (cv.isConnected) { size(); if (calm) draw(); } });
    cv.parentElement.addEventListener('pointermove', e => { mx = e.clientX; });
    cv.parentElement.addEventListener('pointerleave', () => { mx = -9999; });
    calm ? draw() : loop();
  };

  // 첫 화면 뷰파인더 타임코드 (24fps)
  const timecode = tc => {
    if (calm) return;
    const t0 = performance.now();
    if (!tc.firstChild) tc.append('');
    const id = setInterval(() => {
      if (!tc.isConnected) return clearInterval(id);
      const f = Math.floor((performance.now() - t0) / (1000 / 24)), s = Math.floor(f / 24);
      tc.firstChild.data = `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}:${pad(f % 24)}`;
    }, 1000 / 24);
  };

  // 상단 메뉴: 현재 페이지 표시, 햄버거, 로그인 줄 맞춤
  const setMenu = (nav, open) => {
    const b = nav.querySelector('.burger');
    nav.classList.toggle('open', open);
    b.setAttribute('aria-expanded', open);
    b.setAttribute('aria-label', open ? '메뉴 닫기' : '메뉴 열기');
    document.documentElement.style.overflow = open ? 'hidden' : '';
  };
  const alignUtil = () => {
    const g = theNav()?.querySelector('.util-g'), btn = theNav()?.querySelector('.wrap > .btn');
    if (g && btn) g.style.width = btn.offsetWidth ? btn.offsetWidth + 'px' : '';
  };
  // 작업물 카드: 오목한 원통 안쪽 벽을 따라 천천히 도는 3D 슬라이드 (가운데는 정면, 양옆은 이쪽으로 돌아오며 조금 커짐)
  // 손으로 끄는 기능 없이 계속 흐르고, 마우스를 올리면 잠깐 멈춤. 가운데 카드만 제 색으로 재생, 양옆은 파랗게 가라앉음.
  const arc = rail => {
    const base = [...rail.children];
    rail.classList.add('arc');
    let cards = base, step = 0, W = 0, R = 0, mid = 0, pos = 0, seen = false, hold = false, cur = -1;
    const MAX = .9; // 이 각도(약 50도)보다 더 돈 카드는 화면 밖이라 숨김
    const fill = () => {
      W = base[0].offsetWidth; step = W + (innerWidth > 700 ? 30 : 16);
      // 원통 반지름: 작을수록 많이 휨. 화면 폭 정도면 끝 카드가 25도쯤 돌아옴 (더 휘면 카드가 찌그러져 보임)
      R = Math.max(step * 4.5, document.documentElement.clientWidth * 1.1);
      // 띠가 화면보다 넓게 그려지는 경우가 있어 '보이는 화면'의 가운데를 기준으로 삼음
      mid = document.documentElement.clientWidth / 2 - rail.getBoundingClientRect().left;
      // 원통 양끝(MAX 각도 밖)은 숨기므로, 띠가 한 바퀴 이어 붙는 자리가 그 숨은 구간에 오도록 카드를 넉넉히 채움
      // (원근 때문에 옆으로 돌아온 카드는 크게 보여 화면 안으로 들어오니, 화면 폭이 아니라 각도로 잼)
      const need = 2 * R * MAX + step * 2;
      while (cards.length * step < need && cards.length < base.length * 12) {
        const more = base.map(c => { const k = c.cloneNode(true); k.setAttribute('aria-hidden', 'true'); return k; });
        rail.append(...more); cards = cards.concat(more);
      }
      // 양옆 카드가 커져도 위아래가 잘리지 않게 여유를 두고, 원근의 중심을 카드 한가운데에
      const H = base[0].offsetHeight;
      rail.style.height = H * 1.3 + 40 + 'px';
      rail.style.setProperty('--top', H * .15 + 20 + 'px');
      rail.style.perspectiveOrigin = `${mid}px ${H * .65 + 20}px`;
    };
    const place = () => {
      const total = cards.length * step;
      let near = 0, best = 1e9;
      cards.forEach((c, i) => {
        let x = ((i * step - pos) % total + total) % total;
        if (x > total / 2) x -= total;
        // 원통 벽을 x 만큼 따라간 자리: 각도 a, 가로 R·sin a, 이쪽으로 다가옴 R·(1-cos a), 카드는 원통 중심을 바라보게 회전
        const a = x / R, far = Math.min(1, Math.abs(x) / step);
        if (Math.abs(x) < best) { best = Math.abs(x); near = i; }
        c.style.transform = `translate3d(${mid - W / 2 + R * Math.sin(a)}px,0,${R * (1 - Math.cos(a))}px) rotateY(${-a}rad)`;
        c.style.setProperty('--far', far.toFixed(3));
        // 숨길 카드는 아예 빼 둠: 원통 뒤쪽 카드는 눈(원근 시점)보다 뒤로 넘어가는데, 그런 3D 카드가 남아 있으면 크롬이 띠 전체를 안 그리는 경우가 있음
        c.style.display = Math.abs(a) > MAX ? 'none' : '';
      });
      if (near !== cur) {
        cur = near;
        cards.forEach((c, i) => { const v = c.querySelector('video'); if (v) i === near ? v.play().catch(() => {}) : v.pause(); });
      }
    };
    let last = performance.now();
    const loop = t => {
      if (!rail.isConnected) return;
      requestAnimationFrame(loop);
      const dt = Math.min(64, t - last); last = t;
      if (!seen) return;
      // .rail.rev 는 반대(왼→오)로 흐름
      if (!calm && !hold) pos += dt * .07 * (rail.classList.contains('rev') ? -1 : 1);
      place();
    };
    // 카드(이미지) 위에 커서가 있을 때만 멈춤. 띠 빈자리에 커서가 있을 땐 계속 돎
    rail.addEventListener('mouseover', e => { hold = !!e.target.closest('.shot'); });
    rail.addEventListener('mouseleave', () => { hold = false; });
    new IntersectionObserver(es => es.forEach(e => { seen = e.isIntersecting; })).observe(rail);
    fill(); place(); requestAnimationFrame(loop);
    // 창 크기뿐 아니라 편집기 미리보기처럼 띠 너비만 바뀌어도 다시 계산
    new ResizeObserver(() => { if (rail.isConnected && base[0].offsetWidth) { fill(); place(); } }).observe(rail);
  };

  // 하위 메뉴: 블록 설정의 링크 묶음을 '붙일 메뉴 주소'와 같은 메뉴 밑에 붙임 (PC는 펼침 상자, 모바일은 들여쓴 줄)
  const addSub = nav => {
    const src = nav.querySelector('.nav-sub-src');
    if (!src || !src.children.length) return;
    const key = (src.dataset.for || '').replace(/\/$/, '');
    const same = a => new URL(a.href, location.href).pathname.replace(/\/$/, '') === key;
    const li = [...nav.querySelectorAll('.wrap ul > li')].find(l => same(l.querySelector('a')));
    // 지금 페이지가 하위 메뉴 중 하나면 부모 메뉴(예: CLASS)도 현재 위치로 표시
    const here = decodeURI(location.pathname).replace(/\/$/, '');
    const inSub = [...src.querySelectorAll('a')].some(a => decodeURI(new URL(a.href, location.href).pathname).replace(/\/$/, '') === here);
    if (inSub) [li?.querySelector('a'), [...nav.querySelectorAll('.m-menu > a')].find(same)].forEach(a => { if (a) { a.classList.add('on'); a.setAttribute('aria-current', 'page'); } });
    if (li) {
      const box = document.createElement('div');
      box.className = 'sub';
      box.innerHTML = '<div class="sub-in"><small class="sub-head"></small>' + src.innerHTML + '</div>';
      // 상자 맨 위에 어느 메뉴의 하위인지 작게 (예: CLASS)
      box.querySelector('.sub-head').textContent = li.querySelector('a').textContent.trim();
      li.classList.add('has-sub');
      li.append(box);
    }
    let m = [...nav.querySelectorAll('.m-menu > a')].find(same);
    if (m) {
      // 식스샵이 링크 클릭을 가로채 페이지를 옮기므로, 주소 없는 복제본(가로채기 없음)으로 바꿔 펼침 버튼으로 씀
      const t = m.cloneNode(true);
      ['href', 'data-intercepted'].forEach(k => t.removeAttribute(k));
      t.setAttribute('role', 'button'); t.tabIndex = 0;
      m.replaceWith(t); m = t;
      const box = document.createElement('div');
      box.className = 'm-sub';
      box.innerHTML = src.innerHTML;
      m.after(box);
      // 모바일은 펼침 메뉴: 누르면 하위 메뉴가 열리고 닫힘 (지금 그 안의 페이지면 처음부터 열어 둠)
      m.classList.add('m-has-sub');
      const show = v => { box.classList.toggle('open', v); m.setAttribute('aria-expanded', String(v)); };
      show(inSub);
      m.addEventListener('click', e => { e.preventDefault(); show(!box.classList.contains('open')); });
      m.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); m.click(); } });
    }
  };
  const navInit = nav => {
    // 식스샵 섹션 틀이 쌓임 순서를 따로 만들어서 본문이 메뉴를 덮음 → 메뉴를 감싼 틀을 맨 위로
    for (let el = nav.parentElement; el && el !== document.body; el = el.parentElement) el.style.zIndex = '1000';
    const path = decodeURI(location.pathname).replace(/\/$/, '');
    nav.querySelectorAll('ul a, .m-menu a').forEach(a => {
      const p = decodeURI(new URL(a.href, location.href).pathname).replace(/\/$/, '');
      if (p && p === path) { a.classList.add('on'); a.setAttribute('aria-current', 'page'); }
    });
    addSub(nav);
    nav.querySelector('.burger')?.addEventListener('click', () => setMenu(nav, !nav.classList.contains('open')));
    nav.querySelectorAll('.m-menu a:not(.m-has-sub)').forEach(a => a.addEventListener('click', () => setMenu(nav, false)));
    // 같은 페이지 안의 하위 메뉴(#web 등)는 주소가 같아도 다시 눌리면 그 위치로
    nav.querySelectorAll('.sub a, .m-sub a').forEach(a => a.addEventListener('click', e => {
      const u = new URL(a.href, location.href);
      if (u.pathname !== location.pathname || !u.hash) return;
      e.preventDefault();
      history.replaceState(null, '', u.hash);
      goHash();
    }));
    alignUtil();
  };
  addEventListener('keydown', e => { const n = theNav(); if (e.key === 'Escape' && n) setMenu(n, false); });
  addEventListener('resize', alignUtil);
  document.fonts?.ready.then(alignUtil);

  // 상단 메뉴: 어두운 첫 화면을 지나면 흰 배경으로
  const onScroll = () => {
    const nav = theNav();
    if (!nav) return;
    const hero = document.querySelector('.hero');
    nav.classList.toggle('solid', !hero || scrollY > hero.offsetHeight * .7);
    nav.classList.toggle('dim', scrollY > 8);
  };
  addEventListener('scroll', onScroll, { passive: true });

  // 탭: 주소 끝 #ebook / #order 로 바로 열 수도 있음
  const openTab = id => document.querySelectorAll('[role="tab"][data-tab]').forEach(b => {
    const on = b.dataset.tab === id, panel = document.getElementById(b.dataset.tab);
    b.setAttribute('aria-selected', on);
    if (!panel) return;
    panel.hidden = !on;
    if (on) panel.querySelectorAll('.reveal').forEach(el => el.classList.add('in'));
  });
  const hashTab = () => [...document.querySelectorAll('[role="tab"][data-tab]')].some(b => '#' + b.dataset.tab === location.hash);
  // 주소 끝 #이름 위치로: 탭이면 그 탭을 열고 탭 고르는 줄로, 아니면 그 섹션으로 (위 고정 메뉴만큼 띄움)
  const goHash = instant => {
    const id = decodeURIComponent(location.hash.slice(1));
    if (!id) return false;
    const tab = [...document.querySelectorAll('[role="tab"][data-tab]')].find(b => b.dataset.tab === id);
    if (tab) openTab(id);
    const el = tab ? tab.parentElement : document.getElementById(id);
    if (!el) return false;
    const navH = theNav()?.querySelector('.wrap')?.getBoundingClientRect().bottom || 0;
    scrollTo({ top: el.getBoundingClientRect().top + scrollY - navH - 24, behavior: instant === true ? 'instant' : 'smooth' });
    return true;
  };
  addEventListener('hashchange', () => goHash());
  let jumped = false;


  // 칼럼 코드 상자와 "복사" 상자에 복사 버튼
  const addCopy = (box, getText) => {
    const b = document.createElement('button');
    b.className = 'copy'; b.type = 'button'; b.textContent = '복사';
    b.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(getText()); b.textContent = '복사됨 ✓'; }
      catch { b.textContent = '직접 드래그해 복사해 주세요'; }
      setTimeout(() => (b.textContent = '복사'), 1800);
    });
    box.append(b);
  };

  // 칼럼 글 표지에 썸네일 3D 그림 (column/thumb_<글 주소 끝 8자리>.webp, 없으면 그림 없이)
  // @main은 CDN 캐시가 늦게 풀려서 커밋 해시로 고정 (썸네일을 새로 올리면 이 해시도 바꾸기)
  const THUMB_REV = '8c3f143';
  const THUMB = 'https://cdn.jsdelivr.net/gh/nyangbdceo/nyangbuilder-assets@' + THUMB_REV + '/column/thumb_';
  const listThumbs = () => document.querySelectorAll('img.cover-art[src*="@main/column/thumb_"]').forEach(i => { i.src = i.src.replace('@main/', '@' + THUMB_REV + '/'); });
  const postCover = () => {
    const m = /\/posts\/c-([0-9a-f]{8})/.exec(location.pathname);
    const cover = m && document.querySelector('.notion .cover-lg');
    if (!cover || !once(cover, 'art')) return;
    const img = Object.assign(new Image(), { className: 'cover-art', alt: '' });
    img.onerror = () => img.remove();
    img.src = THUMB + m[1] + '.webp';
    cover.append(img);
  };

  const init = () => {
    document.querySelectorAll('.wave').forEach(w => { if (once(w, 'w')) w.innerHTML = WAVE; });
    document.querySelectorAll('.reveal, .stream, .pile').forEach(el => { if (once(el, 'r')) io.observe(el); });
    document.querySelectorAll('[data-count]').forEach(el => { if (once(el, 'c')) cio.observe(el); });
    document.querySelectorAll('canvas.sea').forEach(cv => { if (once(cv, 's')) sea(cv); });
    document.querySelectorAll('.vf-tc').forEach(tc => { if (once(tc, 't')) timecode(tc); });
    // 본문 <br> 앞에 띄어쓰기를 넣어 둠: 모바일은 CSS로 <br>을 숨겨 PC 줄바꿈이 띄어쓰기로 바뀜
    document.querySelectorAll('.app-block p br, .app-block li br, .app-block h1 br, .app-block h2 br, .app-block h3 br').forEach(br => {
      if (!once(br, 'sp')) return;
      // 문장이 끝난 자리(. ? !)의 줄바꿈은 모바일에서도 살림
      const prev = br.previousSibling, t = prev && (prev.nodeType === 3 ? prev.nodeValue : prev.textContent);
      if (t && /[.?!。]\s*$/.test(t)) br.classList.add('sbr');
      br.before(' ');
    });
    // 엔터(줄바꿈 문자)도 문장 끝(. ? !) 뒤에 있으면 모바일에서 살림: <br class="sbr">로 바꿈 (PC 모양은 같음)
    document.querySelectorAll('.app-block p, .app-block li').forEach(el => {
      if (!once(el, 'nl')) return;
      const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); const nodes = [];
      while (w.nextNode()) if (/[.?!]\s*\n/.test(w.currentNode.nodeValue)) nodes.push(w.currentNode);
      nodes.forEach(n => {
        const parts = n.nodeValue.split(/(?<=[.?!])[ \t]*\n/); const frag = document.createDocumentFragment();
        parts.forEach((t, i) => { if (i) { frag.append(' '); const b = document.createElement('br'); b.className = 'sbr'; b.dataset.nbsp = '1'; frag.append(b); } frag.append(t); });
        n.replaceWith(frag);
      });
    });
    // 모바일 전용 문구·줄바꿈 (nb-mobile.js): 글자가 같으면 원래 서식은 두고 줄만 나누고, 글자가 다르면 모바일 문구로 바꿈. 빈 줄("")은 한 줄 띄움
    const MOB = window.NB_MOBILE || {};
    if (window.matchMedia('(max-width:900px)').matches && Object.keys(MOB).length) {
      document.querySelectorAll('.app-block h1, .app-block h2, .app-block h3, .app-block p, .app-block li, .app-block .ticket > b').forEach(el => {
        if (el.dataset.nbmob) return;
        const key = el.textContent.replace(/\s+/g, '');
        const lines = MOB[key]; if (!lines) return;
        el.dataset.nbmob = '1';
        if (lines.join('').replace(/\s+/g, '') === key) {
          const cuts = []; let acc = 0;
          lines.slice(0, -1).forEach(l => { acc += l.replace(/\s+/g, '').length; cuts.push(acc); });
          const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let cnt = 0; const pts = []; let n;
          while ((n = w.nextNode())) for (let i = 0; i < n.nodeValue.length; i++) { if (/\s/.test(n.nodeValue[i])) continue; cnt++; cuts.forEach(c => { if (c === cnt) pts.push([n, i + 1]); }); }
          pts.reverse().forEach(([node, off]) => {
            const b = document.createElement('br'); b.className = 'mbr'; b.dataset.nbsp = '1';
            // 줄 끝이 굵은 글씨 등 안쪽 끝이면 그 바깥에서 줄을 바꿈 (안에 두면 다음 글이 같은 줄에 붙음)
            if (off >= node.nodeValue.replace(/\s+$/, '').length) {
              let t = node; while (t.parentNode !== el && !t.nextSibling) t = t.parentNode;
              if (t !== node) { t.after(b); return; }
            }
            const after = node.splitText(off); after.before(b); after.nodeValue = after.nodeValue.replace(/^\s+/, '');
          });
        } else {
          el.innerHTML = lines.map(l => l.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]))).join('<br class="mbr" data-nbsp="1">');
        }
      });
    }
    // 사파리(아이폰 브라우저 전부·맥 사파리)에서만: 글 폭에 맞춰 줄어드는 칸에서 정해 둔 줄이 한 번 더 꺾이는 문제
    // → 한 줄로 늘어놨을 때 폭 +2px 를 너비로 잡아 줌. 읽기/쓰기를 한꺼번에 해서 레이아웃 계산을 몇 번으로 줄임
    const ua = navigator.userAgent, isWK = /AppleWebKit/.test(ua) && !/Chrome\/|Android/.test(ua);
    const fitMob = () => {
      const box = [];
      document.querySelectorAll('[data-nbmob]').forEach(el => {
        box.push(el);
        el.querySelectorAll('*').forEach(x => { if (x.querySelector('br.mbr') && getComputedStyle(x).display.startsWith('inline-')) box.push(x); });
      });
      box.forEach(x => { x.style.width = ''; x.style.maxWidth = ''; });
      const cur = box.map(x => x.getBoundingClientRect().width);
      const cl = box.map(x => { const c = x.cloneNode(true); c.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap;width:auto;max-width:none'; x.parentElement.append(c); return c; });
      const nat = cl.map(c => c.getBoundingClientRect().width); cl.forEach(c => c.remove());
      box.forEach((x, i) => {
        if (cur[i] > nat[i] + 1) return; // 넓은 칸은 그대로 (가운데 정렬 쏠림 방지)
        const inner = box.filter(y => y !== x && x.contains(y)).length; // 안쪽 칸이 2px씩 늘어난 만큼
        x.style.width = Math.ceil(nat[i]) + 2 + inner * 2 + 'px'; x.style.maxWidth = '100%';
      });
    };
    if (isWK && document.querySelector('[data-nbmob]')) {
      fitMob(); document.fonts && document.fonts.ready.then(fitMob);
      // 스크롤할 때 주소창이 접히며 생기는 resize 는 무시, 가로폭이 바뀔 때만
      let rt, lw = innerWidth; addEventListener('resize', () => { if (innerWidth === lw) return; lw = innerWidth; clearTimeout(rt); rt = setTimeout(fitMob, 150); });
    }
    // 모바일 메뉴 한글: 글자를 나눠 네 글자 폭에 양쪽 정렬 ('소 개')
    document.querySelectorAll('.m-menu > a:not(.m-contact) small').forEach(s => {
      const t = s.firstChild; if (!t || t.nodeType !== 3 || !t.nodeValue.trim()) return;
      const box = document.createElement('span'); box.className = 'mj';
      [...t.nodeValue.trim()].forEach(c => { const i = document.createElement('i'); i.textContent = c; box.append(i); });
      t.replaceWith(box);
    });
    // 클래스 오픈 알림 동의 문구: 모바일에서 '오픈' 빼고 한 줄로
    if (window.matchMedia('(max-width:900px)').matches) document.querySelectorAll('label.agree').forEach(l => l.childNodes.forEach(n => { if (n.nodeType === 3 && n.nodeValue.includes('오픈 안내')) n.nodeValue = n.nodeValue.replace('오픈 안내', '안내'); }));
    // 모바일 전용 줄바꿈: 문구에 || 를 쓰면 모바일에서만 줄이 바뀌고 PC에서는 아무것도 안 보임 (띄어쓰기도 안 생김)
    document.querySelectorAll('.app-block p, .app-block li, .app-block h1, .app-block h2, .app-block h3, .app-block dd').forEach(el => {
      if (!el.textContent.includes('||')) return;
      const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); const nodes = [];
      while (w.nextNode()) if (w.currentNode.nodeValue.includes('||')) nodes.push(w.currentNode);
      nodes.forEach(n => {
        const parts = n.nodeValue.split('||'); const frag = document.createDocumentFragment();
        parts.forEach((t, i) => { if (i) { const b = document.createElement('br'); b.className = 'mbr'; b.dataset.nbsp = '1'; frag.append(b); } frag.append(t); });
        n.replaceWith(frag);
      });
    });
    // 식스샵이 공통 영역(메뉴·푸터·카톡 버튼)을 두 번 그리는 경우가 있어 마지막 하나만 보이게
    ['.nav', 'footer#contact', '.kakao-float'].forEach(sel => {
      const all = [...document.querySelectorAll(sel)];
      all.forEach((el, i) => { el.style.display = i < all.length - 1 ? 'none' : ''; });
    });
    document.querySelectorAll('.nav').forEach(n => { if (once(n, 'n')) navInit(n); });
    document.querySelectorAll('.rail').forEach(rail => { if (rail.children.length && once(rail, 'rail')) arc(rail); });
    // 카톡 후기: 모바일 가로 슬라이드. 가운데 장부터 보여 주고 2초마다 다음 장으로 빠르게 (손으로 넘기면 잠깐 멈춤)
    document.querySelectorAll('.kt-grid').forEach(g => {
      if (calm || !once(g, 'kt')) return;
      let hold = 0, busy = false;
      ['touchstart', 'pointerdown', 'wheel'].forEach(ev => g.addEventListener(ev, () => { hold = Date.now() + 6000; }, { passive: true }));
      // 끝없이 이어 보이게 (모바일만): 카드 복제본을 앞뒤에 붙이고, 복제본에 닿으면 같은 원본 자리로 몰래 옮김
      const org = [...g.children], n = org.length, loop = matchMedia('(max-width:700px)').matches && n > 1;
      const dup = () => org.map(c => { const k = c.cloneNode(true); k.classList.remove('reveal'); k.classList.add('kt-dup'); k.setAttribute('aria-hidden', 'true'); return k; });
      if (loop) { g.prepend(...dup()); g.append(...dup()); }
      const base = loop ? n : 0;
      const cs = [...g.children];
      // 카드 i를 가운데에 두는 scrollLeft (scale 애니메이션과 무관하게 중심 기준)
      const at = i => { const c = cs[i].getBoundingClientRect(), r = g.getBoundingClientRect();
        return Math.max(0, Math.min(g.scrollWidth - g.clientWidth, g.scrollLeft + c.left + c.width / 2 - r.left - g.clientWidth / 2)); };
      const cur = () => { let best = 0, d = 1e9; cs.forEach((_, i) => { const x = Math.abs(at(i) - g.scrollLeft); if (x < d) { d = x; best = i; } }); return best; };
      const go = (to, ms) => {
        const from = g.scrollLeft, snap = g.style.scrollSnapType, t0 = performance.now();
        if (!ms) { g.style.scrollSnapType = 'none'; g.scrollLeft = to; requestAnimationFrame(() => { g.style.scrollSnapType = snap; }); return; }
        busy = true; g.style.scrollSnapType = 'none';
        const tick = now => { const k = Math.min(1, (now - t0) / ms), e = 1 - Math.pow(1 - k, 3);
          g.scrollLeft = from + (to - from) * e;
          if (k < 1) requestAnimationFrame(tick); else { g.style.scrollSnapType = snap; busy = false; wrap(); } };
        requestAnimationFrame(tick);
      };
      const wrap = () => { if (!loop) return; const i = cur(); if (i < n) go(at(i + n), 0); else if (i >= 2 * n) go(at(i - n), 0); };
      let st; g.addEventListener('scroll', () => { if (busy) return; clearTimeout(st); st = setTimeout(wrap, 160); }, { passive: true });
      const center = () => { if (Date.now() >= hold && cs.length > 2 && g.scrollWidth - g.clientWidth > 5) go(at(base + 1), 0); };
      center(); window.addEventListener('load', center, { once: true }); setTimeout(center, 800);
      const id = setInterval(() => {
        if (!g.isConnected) return clearInterval(id);
        // 화면 폭 대신 실제로 옆으로 넘칠 때만 (식스샵 편집기의 모바일 미리보기에서도 돌게)
        if (busy || g.scrollWidth - g.clientWidth < 5 || Date.now() < hold || cs.length < 2) return;
        let i = cur();
        if (loop && i >= 2 * n - 1) { go(at(i - n), 0); i -= n; }
        go(at(!loop && i >= cs.length - 1 ? 0 : i + 1), 420);
      }, 2000);
    });
    // 제작 가능 일정 점 (data-left / data-total 은 블록 설정값, 달은 오늘 날짜로 자동)
    document.querySelectorAll('[data-slots]').forEach(el => {
      if (!once(el, 'sl')) return;
      const left = +el.dataset.left, total = +el.dataset.total, month = `${new Date().getMonth() + 1}월`;
      const dots = Array.from({ length: total }, (_, i) => `<i class="${i >= left ? 'used' : ''}"></i>`).join('');
      el.innerHTML = left > 0
        ? `<span class="dots">${dots}</span><span>${month} 제작 가능 <b>${left}건</b> / 총 ${total}건</span>`
        : `<span class="dots">${dots}</span><span>${month} 작업 일정이 모두 찼어요. 다음 달로 안내드려요</span>`;
    });
    const tabs = [...document.querySelectorAll('[role="tab"][data-tab]')];
    const fresh = tabs.filter(b => once(b, 'tab'));
    fresh.forEach(b => b.addEventListener('click', () => { openTab(b.dataset.tab); history.replaceState(null, '', '#' + b.dataset.tab); }));
    // 탭 이름을 비워 두면 그 클래스는 이 페이지에서 숨김. 하나만 남으면 탭 줄도 숨기고 그 클래스만 보여 줌
    fresh.forEach(b => { if (!b.querySelector('b')?.textContent.trim()) { b.hidden = true; const p = document.getElementById(b.dataset.tab); if (p) p.remove(); } });
    document.querySelectorAll('[role="tablist"]').forEach(l => { if (l.querySelectorAll('[role="tab"]:not([hidden])').length < 2) l.hidden = true; });
    const shown = tabs.filter(b => !b.hidden);
    if (fresh.length && shown.length) openTab(hashTab() && shown.some(b => '#' + b.dataset.tab === location.hash) ? location.hash.slice(1) : shown[0].dataset.tab);
    // 다른 페이지에서 /class#lecture 처럼 들어오면 블록이 다 그려진 뒤 그 위치로 (식스샵이 늦게 그려서 브라우저 기본 이동이 빗나감)
    if (!jumped && location.hash && (hashTab() || document.getElementById(decodeURIComponent(location.hash.slice(1))))) {
      jumped = true;
      setTimeout(() => goHash(true), 400);
    }
    document.querySelectorAll('.notion pre').forEach(pre => { if (once(pre, 'cp')) addCopy(pre, () => pre.querySelector('code')?.innerText ?? pre.innerText); });
    document.querySelectorAll('.notion .n-callout').forEach(box => {
      const head = box.querySelector(':scope > p:first-of-type b, :scope > b');
      if (!head || !head.textContent.includes('복사') || !once(box, 'cp')) return;
      box.classList.add('copyable');
      addCopy(box, () => {
        const c = box.cloneNode(true);
        c.querySelectorAll('.copy, .n-ic').forEach(el => el.remove());
        const h = c.querySelector(':scope > p:first-of-type');
        if (h && h.textContent.includes('복사')) h.remove();
        return c.innerText.trim();
      });
    });
    productDetail();
    postCover();
    listThumbs();
    onScroll();
  };

  // 상품 상세 안의 전자책 상세: 구매 버튼은 식스샵 바로구매를 그대로 누르고, 위에 상세 메뉴를 붙임
  const productDetail = () => {
    const eb = document.querySelector('[data-section-id="6adb3e5417fb0eda57c16f58"] .eb');
    if (!eb || !once(eb, 'pd')) return;
    // PC에서는 상세를 이미지 아래로 옮겨 오른쪽 구매칸이 따라오게 함 (블록 범위 CSS가 유지되게 같은 block-id로 감쌈)
    const wide = matchMedia('(min-width:901px)').matches;
    const left = document.querySelector('[data-section-id="6adb3e5417fb0eda57c16f51"] [class*="ProductRequiredInfoT01_wrapper"] > .block-type-app');
    if (wide && left) {
      const box = document.createElement('div');
      box.dataset.blockId = eb.closest('[data-block-id]').dataset.blockId;
      left.append(box);
      box.append(eb);
    }
    const native = () => [...document.querySelectorAll('button')].find(b => b.offsetParent && b.textContent.trim() === '바로구매');
    eb.addEventListener('click', e => {
      const btn = e.target.closest('a.btn-blue');
      if (!btn || !native()) return;
      e.preventDefault();
      e.stopPropagation();
      // 아래로 내려온 상태에서는 식스샵 바로구매가 눌려도 넘어가지 않아, 맨 위로 올린 뒤 누름
      if (wide) { native().click(); return; }
      scrollTo({ top: 0, behavior: 'instant' });
      setTimeout(() => native().click(), 300);
    }, true);
    // 판매 상세 구성: 섹션 이름표(순서·배경은 CSS), 제목 강조, 질문 펼침
    const secs = [...eb.querySelectorAll('.eb-sec')];
    ['pain', 'build', 'steps', 'preview', 'toc', 'bonus', 'cost', 'who', 'faq', 'price'].forEach((n, i) => secs[i]?.classList.add('pd-' + n));
    const marks = ['안 올까요', '이렇게 바뀝니다', '먼저 펼쳐', '직접 만든', '처음부터 오픈까지', '꼭 읽어 보세요', '책 한 권', '이만큼 준비', '자주 묻는 질문', '지금 시작해 보세요'];
    eb.querySelectorAll('h2').forEach(h => {
      const m = marks.find(t => h.textContent.includes(t));
      if (m) h.innerHTML = h.innerHTML.replace(m, `<mark>${m}</mark>`);
    });
    // 섹션마다 큰 3D 이미지 (ComfyUI로 만든 파일), 특전 앞 네 장에는 구매자가 할 법한 질문을 붙임
    const art = name => Object.assign(new Image(), { className: 'pd-art', alt: '', loading: 'lazy', src: `https://cdn.jsdelivr.net/gh/nyangbdceo/nyangbuilder-assets@71f40f9/ebook/3d/${name}.webp` });
    ['steps', 'build', 'toc', 'cost', 'bonus', 'faq', 'price'].forEach(n => eb.querySelector('.pd-' + n + ' .eb-head')?.prepend(art(n)));
    eb.querySelector('.pd-pain .eb-answer')?.prepend(art('pain'));
    ['코드는 어떻게 넣을까요?', '디자인은 뭐라고 요청할까요?', 'AI에게 어떻게 시킬까요?', '내 업종은 어떻게 구성할까요?'].forEach((q, i) => {
      const cap = eb.querySelectorAll('.pd-bonus .eb-cards figcaption')[i];
      if (cap) cap.insertAdjacentHTML('afterbegin', `<small class="pd-q">${q}</small>`);
    });
    eb.querySelectorAll('.eb-faq details').forEach(d => { d.open = true; });
    const items = [['상세정보', secs[0]], ['미리보기', eb.querySelector('#eb-preview')], ['목차', secs[4]], ['자주 묻는 질문', secs[8]], ['가격', eb.querySelector('#eb-price')]].filter(i => i[1]);
    const tabs = document.createElement('nav');
    tabs.className = 'pd-tabs';
    items.forEach(([label, sec], i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      if (!i) b.className = 'on';
      b.addEventListener('click', () => scrollTo({ top: sec.getBoundingClientRect().top + scrollY - parseInt(getComputedStyle(tabs).top) - tabs.offsetHeight + 1, behavior: 'instant' }));
      tabs.append(b);
    });
    eb.prepend(tabs);
    addEventListener('scroll', () => {
      const line = tabs.getBoundingClientRect().bottom + 2;
      const at = items.reduce((n, [, s], i) => (s.getBoundingClientRect().top <= line ? i : n), 0);
      [...tabs.children].forEach((b, i) => b.classList.toggle('on', i === at));
    }, { passive: true });
  };

  // 블록은 페이지가 뜬 뒤에 그려지므로, 새 요소가 붙을 때마다 한 프레임 모아서 처리
  let queued = false;
  const schedule = () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; init(); }); } };
  new MutationObserver(schedule).observe(document.documentElement, { childList: true, subtree: true });
  schedule();
})();

// 상품 상세: 맨 위로 버튼
(() => {
  if (!location.pathname.startsWith('/products/')) return;
  const b = document.createElement('button');
  b.className = 'to-top'; b.setAttribute('aria-label', '맨 위로');
  b.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M5 12l7-7 7 7"/></svg>';
  b.addEventListener('click', () => scrollTo({ top: 0, behavior: 'smooth' }));
  document.body.appendChild(b);
  const on = () => b.classList.toggle('on', scrollY > 600);
  addEventListener('scroll', on, { passive: true }); on();
})();
