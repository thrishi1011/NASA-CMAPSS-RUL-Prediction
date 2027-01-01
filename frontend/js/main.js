/**
 * TurbofanIQ Shared UI Shell, Animated Aerospace Background & Utilities
 */

window.TurbofanUI = {
  async initShell(activePage) {
    this.initBackground();

    const navLinks = document.querySelectorAll('.sidebar-nav .nav-link');
    navLinks.forEach((link) => {
      if (link.dataset.page === activePage) {
        link.classList.add('active');
        link.setAttribute('aria-current', 'page');
      }
    });

    const menuToggle = document.getElementById('menuToggle');
    const sidebar = document.getElementById('sidebar');
    if (menuToggle && sidebar) {
      menuToggle.addEventListener('click', () => {
        const isOpen = sidebar.classList.toggle('open');
        menuToggle.setAttribute('aria-expanded', String(isOpen));
      });
    }

    await this.refreshApiStatusPill();
  },

  async refreshApiStatusPill() {
    const pill = document.querySelector('.topbar-right .demo-pill');
    if (!pill || !window.TurbofanAPI) return null;

    try {
      const health = await window.TurbofanAPI.checkHealth();
      const models = Array.isArray(health.available_models) ? health.available_models.join(', ') : '';
      pill.textContent = models ? `API Connected (${models})` : 'API Connected';
      pill.style.color = 'var(--status-healthy)';
      pill.style.background = 'var(--status-healthy-bg)';
      pill.style.borderColor = 'rgba(34, 197, 94, 0.35)';
      return health;
    } catch (e) {
      pill.textContent = 'API Offline (Demo Fallback)';
      pill.style.color = 'var(--status-warning)';
      pill.style.background = 'var(--status-warning-bg)';
      pill.style.borderColor = 'rgba(245, 158, 11, 0.35)';
      return null;
    }
  },

  classifyRul(rul) {
    if (rul == null || Number.isNaN(Number(rul))) return 'Unknown';
    if (rul <= 30) return 'Critical';
    if (rul <= 60) return 'Warning';
    return 'Healthy';
  },

  getStatusBadgeClass(status) {
    const normalized = String(status || '').toLowerCase();
    if (normalized === 'healthy') return 'badge-healthy';
    if (normalized === 'warning') return 'badge-warning';
    return 'badge-critical';
  },

  createBadge(status) {
    return `<span class="badge ${this.getStatusBadgeClass(status)}">${this.escapeHtml(status)}</span>`;
  },

  escapeHtml(text) {
    return String(text ?? '').replace(/[&<>"']/g, (ch) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[ch]));
  },

  initBackground() {
    const cv = document.getElementById('bg');
    if (!cv) return;
    const cx = cv.getContext('2d');
    if (!cx) return;

    let W = window.innerWidth;
    let H = window.innerHeight;
    let mx = W / 2;
    let my = H / 2;
    const mobile = () => window.innerWidth < 768;
    const DIST = () => (mobile() ? 115 : 160);

    class BgNode {
      constructor(randomY) { this.init(randomY); }
      init(ry) {
        this.x = Math.random() * W;
        this.y = ry ? Math.random() * H : H + 30;
        this.vx = (Math.random() - 0.5) * 0.22;
        this.vy = -(Math.random() * 0.14 + 0.04);
        this.r = Math.random() * 1.7 + 0.7;
        this.amber = Math.random() < 0.2;
        this.ph = Math.random() * Math.PI * 2;
        this.ps = 0.012 + Math.random() * 0.016;
        this.a = ry ? Math.random() * 0.8 + 0.2 : 0;
      }
      update() {
        this.x += this.vx;
        this.y += this.vy;
        this.ph += this.ps;
        if (this.a < 1) this.a = Math.min(1, this.a + 0.018);
        if (this.x < -60) this.x = W + 60;
        if (this.x > W + 60) this.x = -60;
        return this.y > -60;
      }
      draw() {
        const pulse = Math.sin(this.ph) * 0.5 + 0.5;
        const r = this.r + pulse * 1.4;
        const aa = this.a * (0.3 + pulse * 0.4);
        if (this.amber) {
          const g = cx.createRadialGradient(this.x, this.y, 0, this.x, this.y, r * 7);
          g.addColorStop(0, `rgba(245,158,11,${aa * 0.45})`);
          g.addColorStop(1, 'rgba(245,158,11,0)');
          cx.beginPath();
          cx.arc(this.x, this.y, r * 7, 0, Math.PI * 2);
          cx.fillStyle = g;
          cx.fill();
        }
        cx.beginPath();
        cx.arc(this.x, this.y, r, 0, Math.PI * 2);
        cx.fillStyle = this.amber
          ? `rgba(245,158,11,${Math.min(1, aa * 1.6)})`
          : `rgba(180,214,255,${Math.min(1, aa * 1.3)})`;
        cx.fill();
      }
    }

    class BgPkt {
      constructor(a, b) {
        this.a = a;
        this.b = b;
        this.t = 0;
        this.spd = 0.006 + Math.random() * 0.005;
        this.amber = Math.random() < 0.45;
        this.trail = [];
      }
      get x() { return this.a.x + (this.b.x - this.a.x) * this.t; }
      get y() { return this.a.y + (this.b.y - this.a.y) * this.t; }
      update() {
        this.t += this.spd;
        this.trail.push({ x: this.x, y: this.y });
        if (this.trail.length > 16) this.trail.shift();
        return this.t < 1;
      }
      draw() {
        for (let i = 0; i < this.trail.length; i++) {
          const p = i / this.trail.length;
          cx.beginPath();
          cx.arc(this.trail[i].x, this.trail[i].y, 1.8 * p, 0, Math.PI * 2);
          cx.fillStyle = this.amber
            ? `rgba(245,158,11,${p * 0.55})`
            : `rgba(147,197,253,${p * 0.45})`;
          cx.fill();
        }
        const g = cx.createRadialGradient(this.x, this.y, 0, this.x, this.y, 12);
        g.addColorStop(0, this.amber ? 'rgba(245,158,11,.5)' : 'rgba(147,197,253,.38)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        cx.beginPath();
        cx.arc(this.x, this.y, 12, 0, Math.PI * 2);
        cx.fillStyle = g;
        cx.fill();
        cx.beginPath();
        cx.arc(this.x, this.y, 2.8, 0, Math.PI * 2);
        cx.fillStyle = this.amber ? '#FBBF24' : '#93C5FD';
        cx.fill();
      }
    }

    let hexes = [];
    let stars = [];
    let nodes = [];
    let pkts = [];
    let pktTimer = 0;
    let auroraT = 0;

    function initHex() {
      hexes = [];
      const n = mobile() ? 5 : 10;
      for (let i = 0; i < n; i++) {
        hexes.push({
          x: Math.random() * W,
          y: Math.random() * H,
          sz: 55 + Math.random() * 170,
          rot: Math.random() * Math.PI * 2,
          rs: (Math.random() - 0.5) * 0.0008,
          a: 0.018 + Math.random() * 0.045,
          amber: Math.random() < 0.3
        });
      }
    }

    function initStars() {
      stars = [];
      const n = mobile() ? 60 : 140;
      for (let i = 0; i < n; i++) {
        stars.push({
          x: Math.random() * W,
          y: Math.random() * H,
          r: Math.random() * 0.9 + 0.15,
          ph: Math.random() * Math.PI * 2,
          spd: 0.25 + Math.random() * 1.1,
          ba: 0.05 + Math.random() * 0.16
        });
      }
    }

    function initNodes() {
      initHex();
      initStars();
      const n = mobile() ? 28 : 62;
      nodes = Array.from({ length: n }, () => new BgNode(true));
      pkts = [];
    }

    function resize() {
      W = cv.width = window.innerWidth;
      H = cv.height = window.innerHeight;
      mx = W / 2;
      my = H / 2;
      initNodes();
    }

    function frame(ts) {
      requestAnimationFrame(frame);
      if (document.hidden) return;

      cx.clearRect(0, 0, W, H);

      const bg = cx.createLinearGradient(0, 0, W, H);
      bg.addColorStop(0, '#030A18');
      bg.addColorStop(1, '#07121F');
      cx.fillStyle = bg;
      cx.fillRect(0, 0, W, H);

      auroraT += 0.007;
      const breath = Math.sin(auroraT) * 0.5 + 0.5;
      const acx = W * 0.5 + (mx - W * 0.5) * 0.05;
      const acy = H * 0.5 + (my - H * 0.5) * 0.05;
      const ar = Math.min(W, H) * 0.42 * (0.82 + breath * 0.22);

      const ag1 = cx.createRadialGradient(acx, acy, 0, acx, acy, ar);
      ag1.addColorStop(0, `rgba(245,158,11,${0.042 + breath * 0.026})`);
      ag1.addColorStop(0.45, `rgba(245,158,11,${0.013 + breath * 0.009})`);
      ag1.addColorStop(1, 'rgba(245,158,11,0)');
      cx.fillStyle = ag1;
      cx.fillRect(0, 0, W, H);

      const ag2 = cx.createRadialGradient(acx + 120, acy - 90, 0, acx, acy, ar * 1.5);
      ag2.addColorStop(0, `rgba(56,189,248,${0.025 + breath * 0.014})`);
      ag2.addColorStop(1, 'rgba(56,189,248,0)');
      cx.fillStyle = ag2;
      cx.fillRect(0, 0, W, H);

      const ag3 = cx.createRadialGradient(acx - 140, acy + 80, 0, acx, acy, ar * 1.2);
      ag3.addColorStop(0, `rgba(139,92,246,${0.018 + breath * 0.01})`);
      ag3.addColorStop(1, 'rgba(139,92,246,0)');
      cx.fillStyle = ag3;
      cx.fillRect(0, 0, W, H);

      stars.forEach((s) => {
        const a = s.ba * (0.45 + 0.55 * Math.sin(s.ph + ts * 0.001 * s.spd));
        cx.beginPath();
        cx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        cx.fillStyle = `rgba(190,215,255,${a})`;
        cx.fill();
      });

      hexes.forEach((h) => {
        h.rot += h.rs;
        cx.save();
        cx.translate(h.x, h.y);
        cx.rotate(h.rot);
        cx.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = (Math.PI / 3) * i;
          if (i === 0) cx.moveTo(h.sz * Math.cos(a), h.sz * Math.sin(a));
          else cx.lineTo(h.sz * Math.cos(a), h.sz * Math.sin(a));
        }
        cx.closePath();
        cx.strokeStyle = h.amber ? `rgba(245,158,11,${h.a})` : `rgba(148,163,184,${h.a})`;
        cx.lineWidth = 1;
        cx.stroke();
        cx.restore();
      });

      const px = (mx / (W || 1) - 0.5) * 12;
      const py = (my / (H || 1) - 0.5) * 8;
      const D = DIST();

      cx.save();
      cx.translate(px, py);
      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const a = nodes[i];
          const b = nodes[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const d = Math.sqrt(dx * dx + dy * dy);
          if (d < D) {
            const op = (1 - d / D) * 0.18 * Math.min(a.a, b.a);
            const lg = cx.createLinearGradient(a.x, a.y, b.x, b.y);
            lg.addColorStop(0, a.amber ? `rgba(245,158,11,${op})` : `rgba(148,163,184,${op})`);
            lg.addColorStop(1, b.amber ? `rgba(245,158,11,${op})` : `rgba(148,163,184,${op})`);
            cx.beginPath();
            cx.moveTo(a.x, a.y);
            cx.lineTo(b.x, b.y);
            cx.strokeStyle = lg;
            cx.lineWidth = 0.7;
            cx.stroke();
          }
        }
      }
      cx.restore();

      cx.save();
      cx.translate(px, py);
      nodes = nodes.filter((n) => n.update());
      nodes.forEach((n) => n.draw());
      cx.restore();
      while (nodes.length < (mobile() ? 28 : 62)) nodes.push(new BgNode(false));

      pktTimer++;
      const interval = mobile() ? 55 : 30;
      if (pktTimer > interval && nodes.length > 8) {
        pktTimer = 0;
        const from = nodes[Math.floor(Math.random() * nodes.length)];
        const near = nodes.filter((n) => {
          if (n === from) return false;
          const dx = n.x - from.x;
          const dy = n.y - from.y;
          return Math.sqrt(dx * dx + dy * dy) < DIST();
        });
        if (near.length) {
          pkts.push(new BgPkt(from, near[Math.floor(Math.random() * near.length)]));
          if (pkts.length > (mobile() ? 9 : 20)) pkts.splice(0, 1);
        }
      }

      pkts = pkts.filter((p) => p.update());
      cx.save();
      cx.translate(px, py);
      pkts.forEach((p) => p.draw());
      cx.restore();
    }

    document.addEventListener('mousemove', (e) => { mx = e.clientX; my = e.clientY; });
    document.addEventListener('touchmove', (e) => {
      if (e.touches[0]) { mx = e.touches[0].clientX; my = e.touches[0].clientY; }
    }, { passive: true });
    window.addEventListener('resize', resize);

    resize();
    requestAnimationFrame(frame);
  }
};
