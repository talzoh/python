(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const { routes, strings } = window.theme;
  const parse = (html) => new DOMParser().parseFromString(html, 'text/html');
  const say = (text) => { const el = $('[data-live]'); el.textContent = ''; setTimeout(() => { el.textContent = text; }, 50); };
  const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

  /* Dialogues : menu, recherche, panier */
  const open = (id) => { const d = document.getElementById(id); if (d && !d.open) d.showModal(); };
  document.addEventListener('click', (e) => {
    const opener = e.target.closest('[data-open]');
    if (opener && document.getElementById(opener.dataset.open)) {
      e.preventDefault();
      open(opener.dataset.open);
      if (opener.dataset.open === 'cart-drawer') upsell();
      return;
    }
    const dialog = e.target.closest('dialog');
    if (dialog && (e.target.closest('[data-close]') || e.target === dialog)) dialog.close();
    $$('.nav details[open]').forEach((d) => { if (!d.contains(e.target)) d.open = false; });
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const d = $('.nav details[open]');
    if (d) { d.open = false; $('summary', d).focus(); }
  });

  /* En-tête */
  const header = $('.header');
  const onScroll = () => header?.classList.toggle('is-scrolled', scrollY > 24);
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* Panier */
  function renderCart(html) {
    const next = $('[data-cart]', parse(html));
    $$('[data-cart]').forEach((el) => { el.innerHTML = next.innerHTML; });
    const count = Number(next.dataset.items);
    const now = $('[data-cart]');
    if (now) now.dataset.items = count;
    $$('[data-count]').forEach((el) => { el.textContent = count; el.hidden = count === 0; });
  }
  async function post(url, body) {
    const isForm = body instanceof FormData;
    const res = await fetch(`${url}.js`, {
      method: 'POST',
      headers: { Accept: 'application/json', ...(isForm ? {} : { 'Content-Type': 'application/json' }) },
      body: isForm ? body : JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.description || data.message || strings.error);
    return data;
  }
  async function upsell() {
    const slot = $('#cart-drawer [data-upsell]');
    if (!slot?.dataset.upsell || slot.dataset.done) return;
    slot.dataset.done = 1;
    const res = await fetch(`${routes.recommendations}?product_id=${slot.dataset.upsell}&limit=3&section_id=cart-upsell`);
    if (res.ok) slot.innerHTML = $('[data-inner]', parse(await res.text()))?.innerHTML || '';
  }
  document.addEventListener('submit', async (e) => {
    const form = e.target.closest('form[action*="/cart/add"]');
    if (!form || (!window.theme.drawer && !e.submitter?.matches('[data-buy-now]'))) return;
    e.preventDefault();
    const btn = e.submitter || $('[type=submit]', form);
    const error = $('[data-form-error]', form);
    btn.classList.add('is-loading');
    if (error) error.hidden = true;
    try {
      const data = new FormData(form);
      data.append('sections', 'cart-drawer');
      const json = await post(routes.add, data);
      if (btn.matches('[data-buy-now]')) { location.href = `${routes.cart.replace(/\/cart$/, '')}/checkout`; return; }
      renderCart(json.sections['cart-drawer']);
      open('cart-drawer');
      upsell();
      say(strings.added);
    } catch (err) {
      if (error) { error.textContent = err.message; error.hidden = false; } else say(err.message);
      if (!error) location.href = form.closest('.card')?.querySelector('a')?.href || routes.cart;
    } finally { btn.classList.remove('is-loading'); }
  });
  async function change(line, quantity) {
    const boxes = $$('[data-cart]');
    boxes.forEach((b) => b.classList.add('is-busy'));
    try {
      const json = await post(routes.change, { line, quantity, sections: 'cart-drawer' });
      if ($('.cart-page')) { location.reload(); return; }
      renderCart(json.sections['cart-drawer']);
      upsell();
    } catch (err) { say(err.message); const el = $('#cart-drawer [data-cart-error]'); if (el) { el.textContent = err.message; el.hidden = false; } }
    boxes.forEach((b) => b.classList.remove('is-busy'));
  }
  document.addEventListener('click', (e) => {
    const rm = e.target.closest('[data-remove]');
    if (rm) { e.preventDefault(); change(Number(rm.dataset.remove), 0); return; }
    const step = e.target.closest('[data-step]');
    if (step) {
      const input = $('input', step.closest('.qty'));
      const min = Number(input.min || 1);
      input.value = Math.max(min, Number(input.value) + Number(step.dataset.step));
      input.dispatchEvent(new Event('change', { bubbles: true }));
    }
  });
  document.addEventListener('change', (e) => {
    if (e.target.dataset.line) change(Number(e.target.dataset.line), Number(e.target.value));
  });

  /* Recherche prédictive */
  const search = $('#search-dialog');
  if (search) {
    const input = $('input[type=search]', search);
    const out = $('[data-suggest]', search);
    let ctrl;
    input.addEventListener('input', debounce(async () => {
      const q = input.value.trim();
      ctrl?.abort();
      if (q.length < 2) { out.innerHTML = ''; return; }
      ctrl = new AbortController();
      try {
        const url = `${routes.suggest}?q=${encodeURIComponent(q)}&resources[type]=product,collection,page&resources[limit]=6&section_id=predictive-search`;
        const res = await fetch(url, { signal: ctrl.signal });
        if (res.ok) out.innerHTML = $('[data-inner]', parse(await res.text()))?.innerHTML || '';
      } catch (err) { if (err.name !== 'AbortError') out.innerHTML = ''; }
    }, 220));
  }

  /* Filtres et tri */
  const plp = $('[data-plp]');
  if (plp) {
    const load = async (url, push = true) => {
      const target = $('[data-results]', plp);
      target.classList.add('is-busy');
      const [path, qs = ''] = url.split('?');
      const params = new URLSearchParams(qs);
      params.set('section_id', plp.dataset.plp);
      try {
        const doc = parse(await (await fetch(`${path}?${params}`)).text());
        const opened = $('.filters', plp)?.open;
        const focus = document.activeElement?.id;
        $('[data-results]', plp).replaceWith($('[data-results]', doc));
        const f = $('.filters', plp);
        if (f && opened !== undefined) f.open = opened;
        if (focus) document.getElementById(focus)?.focus({ preventScroll: true });
        if (push) history.pushState({}, '', url);
        say($('[data-results-count]', plp)?.textContent.trim() || '');
      } catch { location.href = url; }
    };
    const submit = debounce((form) => {
      const params = new URLSearchParams();
      new FormData(form).forEach((v, k) => { if (v !== '') params.append(k, v); });
      load(`${location.pathname}?${params}`);
    }, 350);
    plp.addEventListener('change', (e) => { const f = e.target.form; if (f?.matches('[data-facets]')) submit(f); });
    plp.addEventListener('submit', (e) => { const f = e.target.closest('form[data-facets]'); if (f) { e.preventDefault(); submit(f); } });
    plp.addEventListener('click', (e) => { const a = e.target.closest('.chips a'); if (a) { e.preventDefault(); load(a.getAttribute('href')); } });
    addEventListener('popstate', () => load(location.pathname + location.search, false));
  }

  /* Fiche produit */
  const product = $('[data-product]');
  if (product) {
    const goto = (i) => {
      const main = $('.gallery__main', product);
      if (!main) return;
      $$('.gallery__item', main).forEach((el, n) => el.classList.toggle('is-lead', n === i));
      main.scrollTo({ left: main.clientWidth * i });
    };
    const mark = () => {
      const main = $('.gallery__main', product);
      const i = Math.round(main.scrollLeft / main.clientWidth);
      $$('.gallery__thumbs button', product).forEach((b, n) => b.setAttribute('aria-current', n === i));
    };
    product.addEventListener('click', (e) => { const b = e.target.closest('[data-media]'); if (b) goto(Number(b.dataset.media)); });
    $('.gallery__main', product)?.addEventListener('scroll', debounce(mark, 60), { passive: true });
    product.addEventListener('change', async (e) => {
      if (!e.target.closest('[data-options]')) return;
      const ids = $$('[data-options] input:checked', product).map((i) => i.dataset.valueId).join(',');
      const id = e.target.id;
      const info = $('[data-info]', product);
      info.classList.add('is-busy');
      try {
        const doc = parse(await (await fetch(`${product.dataset.url}?option_values=${ids}&section_id=${product.dataset.product}`)).text());
        const fresh = $('[data-info]', doc);
        $$('[data-dyn]', info).forEach((el) => { const n = $(`[data-dyn="${el.dataset.dyn}"]`, fresh); if (n) el.innerHTML = n.innerHTML; });
        window.Shopify?.PaymentButton?.init();
        document.getElementById(id)?.focus();
        const v = fresh.dataset.variant;
        history.replaceState({}, '', v ? `${product.dataset.url}?variant=${v}` : product.dataset.url);
        if (fresh.dataset.mediaIndex) goto(Number(fresh.dataset.mediaIndex));
      } finally { info.classList.remove('is-busy'); }
    });
    const bar = $('.sticky-buy');
    const buy = $('[data-dyn="buy"]', product); // conteneur conservé quand la variante change
    if (bar && buy) new IntersectionObserver(([x]) => bar.classList.toggle('is-visible', !x.isIntersecting && x.boundingClientRect.top < 0)).observe(buy);
    $('[data-sticky-add]')?.addEventListener('click', () => $('.buy [name=add]', product)?.click());
  }

  /* Recommandations chargées à l'approche */
  $$('[data-recommendations]').forEach((el) => new IntersectionObserver(async ([x], io) => {
    if (!x.isIntersecting) return;
    io.disconnect();
    const res = await fetch(el.dataset.recommendations);
    if (res.ok) { el.innerHTML = $('[data-recommendations]', parse(await res.text()))?.innerHTML || ''; $$('.rail', el).forEach(rail); }
  }, { rootMargin: '500px' }).observe(el));

  /* Rails de produits */
  function rail(el) {
    const nav = $('.rail-nav', el.closest('section, [data-recommendations]'));
    if (!nav) return;
    const [prev, next] = $$('button', nav);
    const sync = () => {
      prev.disabled = el.scrollLeft < 8;
      next.disabled = el.scrollLeft + el.clientWidth > el.scrollWidth - 8;
      nav.hidden = el.scrollWidth <= el.clientWidth + 8;
    };
    prev.onclick = () => el.scrollBy({ left: -el.clientWidth * 0.8, behavior: 'smooth' });
    next.onclick = () => el.scrollBy({ left: el.clientWidth * 0.8, behavior: 'smooth' });
    el.addEventListener('scroll', debounce(sync, 60), { passive: true });
    sync();
  }
  $$('.rail').forEach(rail);

  /* Rétractation en deux étapes */
  const wd = $('[data-withdraw]');
  if (wd) {
    const [one, two] = $$('[data-step-panel]', wd);
    two.hidden = true;
    $('[data-next]', wd).hidden = false;
    $('[data-next]', wd).addEventListener('click', () => {
      const bad = $$('input,textarea', one).find((i) => !i.reportValidity());
      if (bad) return;
      $('[data-recap]', wd).replaceChildren(...$$('input,textarea', one).filter((i) => i.value).flatMap((i) => {
        const d = document.createElement('div');
        const dt = document.createElement('dt'); dt.textContent = $(`label[for="${i.id}"]`, wd).textContent;
        const dd = document.createElement('dd'); dd.textContent = i.value;
        d.append(dt, dd);
        return d;
      }));
      one.hidden = true; two.hidden = false; $('h2', two).focus();
    });
    $('[data-back]', wd).addEventListener('click', () => { one.hidden = false; two.hidden = true; $('input:not([type=hidden])', one).focus(); });
  }

  /* Pays et langue, cookies */
  document.addEventListener('change', (e) => { if (e.target.closest('.locale')) e.target.form.submit(); });
  document.addEventListener('click', (e) => { if (e.target.closest('[data-cookies]')) window.privacyBanner?.showPreferences?.(); });

  /* Apparitions */
  if (matchMedia('(prefers-reduced-motion: no-preference)').matches && !window.Shopify?.designMode) {
    const io = new IntersectionObserver((xs) => xs.forEach((x) => { if (x.isIntersecting) { x.target.classList.remove('is-waiting'); io.unobserve(x.target); } }), { rootMargin: '0px 0px -8% 0px' });
    $$('[data-reveal]').forEach((el) => { if (el.getBoundingClientRect().top > innerHeight) { el.classList.add('is-waiting'); io.observe(el); } });
  }
})();
