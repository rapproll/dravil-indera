// App Logic
const app = {
  currentPage: 'home',
  currentType: 'novel',
  currentChapter: null,

  async init() {
    await this.loadBanners();
    await this.loadProgress();
    this.setupNav();
    this.checkAdminBar();
    const hash = window.location.hash;
    if (hash.startsWith('#read/')) {
      const [, type, id] = hash.split('/');
      this.openChapter(type, id);
    }
  },

  async loadBanners() {
    const { data } = await db.from('banners').select('*').eq('active', true).order('created_at', { ascending: false });
    const wrap = document.getElementById('bannerSlider');
    if (!wrap || !data?.length) return;
    wrap.innerHTML = data.map(b => `
      <div class="banner-slide" style="background-image:url('${b.image_url}')">
        <div class="banner-overlay"></div>
        <div class="banner-text">
          <h2>${b.title || ''}</h2>
          <p>${b.subtitle || ''}</p>
        </div>
      </div>
    `).join('');
    if (data.length > 1) this.startBannerSlide();
  },

  startBannerSlide() {
    let i = 0;
    const slides = document.querySelectorAll('.banner-slide');
    setInterval(() => {
      slides.forEach(s => s.classList.remove('active'));
      i = (i + 1) % slides.length;
      slides[i].classList.add('active');
    }, 5000);
    slides[0]?.classList.add('active');
  },

  async loadProgress() {
    const { data } = await db.from('progress').select('*').order('updated_at', { ascending: false });
    const wrap = document.getElementById('progressList');
    if (!wrap || !data?.length) return;
    wrap.innerHTML = data.map(p => `
      <div class="progress-item">
        <span class="progress-label">${p.label}</span>
        <div class="progress-bar-wrap">
          <div class="progress-bar-fill" style="width:${p.percent}%"></div>
        </div>
        <span class="progress-percent">${p.percent}%</span>
      </div>
    `).join('');
  },

  async loadChapterList(type = 'novel') {
    const { data } = await db.from('chapters').select('id,title,chapter_num,type,created_at').eq('type', type).order('chapter_num');
    const wrap = document.getElementById('chapterList');
    if (!wrap) return;
    if (!data?.length) { wrap.innerHTML = '<p class="empty-msg">Tiada bab lagi. Nantikan!</p>'; return; }
    wrap.innerHTML = data.map(c => `
      <div class="chapter-card" onclick="app.openChapter('${type}', '${c.id}')">
        <span class="chap-num">Bab ${c.chapter_num}</span>
        <span class="chap-title">${c.title}</span>
        <span class="chap-date">${new Date(c.created_at).toLocaleDateString('ms-MY')}</span>
      </div>
    `).join('');
  },

  async openChapter(type, id) {
    window.location.hash = `#read/${type}/${id}`;
    const { data } = await db.from('chapters').select('*').eq('id', id).single();
    if (!data) return;
    this.currentChapter = data;
    this.showPage('reader');
    document.getElementById('readerTitle').textContent = `Bab ${data.chapter_num}: ${data.title}`;

    if (type === 'novel') {
      document.getElementById('readerContent').innerHTML = `<div class="novel-text">${data.content.replace(/\n/g,'<br>')}</div>`;
    } else if (type === 'manga') {
      const pages = data.content.split('\n').filter(Boolean);
      document.getElementById('readerContent').innerHTML = pages.map(url => `<img src="${url}" class="manga-page" loading="lazy">`).join('');
    } else if (type === 'anime') {
      document.getElementById('readerContent').innerHTML = `<div class="anime-wrap"><iframe src="${data.content}" allowfullscreen></iframe></div>`;
    }

    await this.loadComments(id);
  },

  async loadComments(chapterId) {
    const { data } = await db.from('comments').select('*').eq('chapter_id', chapterId).order('created_at');
    const wrap = document.getElementById('commentsList');
    if (!wrap) return;
    if (!data?.length) { wrap.innerHTML = '<p class="empty-msg">Belum ada komen. Jadi yang pertama!</p>'; return; }
    wrap.innerHTML = data.map(c => `
      <div class="comment-item">
        <div class="comment-avatar">${c.username.charAt(0).toUpperCase()}</div>
        <div class="comment-body">
          <span class="comment-user">${c.username}</span>
          <span class="comment-date">${new Date(c.created_at).toLocaleDateString('ms-MY')}</span>
          <p>${c.content}</p>
        </div>
      </div>
    `).join('');
  },

  async submitComment() {
    const name = document.getElementById('commentName')?.value.trim();
    const text = document.getElementById('commentText')?.value.trim();
    if (!name || !text || !this.currentChapter) return;
    // Basic XSS protection
    const safe = text.replace(/</g,'&lt;').replace(/>/g,'&gt;');
    const { error } = await db.from('comments').insert({ chapter_id: this.currentChapter.id, username: name, content: safe });
    if (!error) {
      document.getElementById('commentText').value = '';
      await this.loadComments(this.currentChapter.id);
    }
  },

  showPage(page) {
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.getElementById(`page-${page}`)?.classList.add('active');
    this.currentPage = page;
    window.scrollTo(0, 0);
  },

  setupNav() {
    document.querySelectorAll('[data-page]').forEach(el => {
      el.addEventListener('click', () => {
        const pg = el.dataset.page;
        if (pg === 'library') this.loadChapterList(this.currentType);
        this.showPage(pg);
        if (pg === 'home') { window.location.hash = ''; }
      });
    });
    document.querySelectorAll('[data-type]').forEach(el => {
      el.addEventListener('click', () => {
        const type = el.dataset.type;
        this.currentType = type;
        document.querySelectorAll('[data-type]').forEach(t => t.classList.remove('active'));
        el.classList.add('active');
        this.loadChapterList(type);
      });
    });
  },

  checkAdminBar() {
    const session = auth.getSession();
    if (!session) return;
    document.getElementById('adminBar')?.classList.remove('hidden');
    if (auth.isOwner()) document.getElementById('ownerTools')?.classList.remove('hidden');
  },
};

// Admin upload chapter
async function adminUploadChapter() {
  const type = document.getElementById('uploadType').value;
  const num = parseInt(document.getElementById('uploadNum').value);
  const title = document.getElementById('uploadTitle').value.trim();
  const content = document.getElementById('uploadContent').value.trim();
  if (!num || !title || !content) return showToast('Isi semua ruangan!', 'error');
  const { error } = await db.from('chapters').insert({ type, chapter_num: num, title, content });
  if (error) return showToast('Gagal upload: ' + error.message, 'error');
  showToast('Bab berjaya diupload! ✅', 'success');
  document.getElementById('uploadContent').value = '';
  document.getElementById('uploadTitle').value = '';
}

async function adminAddProgress() {
  const label = document.getElementById('progLabel').value.trim();
  const percent = parseInt(document.getElementById('progPercent').value);
  if (!label || isNaN(percent)) return showToast('Isi label dan %!', 'error');
  await db.from('progress').insert({ label, percent });
  showToast('Progress ditambah! ✅', 'success');
  app.loadProgress();
}

async function adminAddBanner() {
  const url = document.getElementById('bannerUrl').value.trim();
  const title = document.getElementById('bannerTitle').value.trim();
  if (!url) return showToast('Masukkan URL gambar!', 'error');
  await db.from('banners').insert({ image_url: url, title, active: true });
  showToast('Banner ditambah! ✅', 'success');
  app.loadBanners();
}

async function ownerAddAdmin() {
  const email = document.getElementById('newAdminEmail').value.trim();
  const password = document.getElementById('newAdminPassword').value.trim();
  if (!email || !password) return showToast('Isi email dan password!', 'error');
  const hash = await hashPassword(password);
  const { error } = await db.from('admins').insert({ email, password_hash: hash });
  if (error) return showToast('Gagal: ' + error.message, 'error');
  showToast('Admin berjaya ditambah! ✅', 'success');
}

function showToast(msg, type = 'info') {
  const t = document.createElement('div');
  t.className = `toast toast-${type}`;
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.classList.add('show'), 10);
  setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 400); }, 3000);
}

window.app = app;
window.adminUploadChapter = adminUploadChapter;
window.adminAddProgress = adminAddProgress;
window.adminAddBanner = adminAddBanner;
window.ownerAddAdmin = ownerAddAdmin;
window.showToast = showToast;
