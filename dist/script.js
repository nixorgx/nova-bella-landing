const editorialProducts = [
  { id: 'alba', name: 'Tacones', category: 'Tacones', color: 'Marfil', imageClass: 'shot-ivory', description: 'Una silueta delicada y contemporánea, pensada para aportar elegancia a cada ocasión.' },
  { id: 'vega', name: 'Texanas Via Marte', category: 'Botas', color: 'Negro', imageClass: 'shot-black', description: 'Una bota de líneas definidas que transforma cualquier look con carácter.' },
  { id: 'roma', name: 'Botines Via Marte', category: 'Botas', color: 'Negro', imageClass: 'shot-wine', description: 'Una forma audaz para destacar sin esfuerzo.' },
  { id: 'duna', name: 'Tenis', category: 'Casuales', color: 'Blanco', imageClass: 'shot-tan', description: 'Una propuesta cómoda para acompañarte durante todo el día.' }
];

// El catálogo comercial contiene únicamente productos publicados por gestión.
let products = [];

const slides = [
  { eyebrow: 'NUEVA TEMPORADA · CONCEPTO 2026', title: 'No es solo<br>un par.<br><em>Es tu actitud.</em>', description: 'Hay zapatos que completan un look. Y otros que lo transforman. Descubre inspiración para tu siguiente gran paso.', image: 'assets/campana-hero.webp', alt: 'Botines color vino en una sesión editorial de moda', caption: 'Inconfundible.' },
  { eyebrow: 'EL ESTILO ES UNA ACTITUD', title: 'Atrévete a<br><em>pisar fuerte.</em>', description: 'Haz espacio para nuevas versiones de ti. Una silueta puede cambiar por completo la forma de llevar tu día.', image: 'assets/editorial-pasos.webp', alt: 'Zapatos de tacón color vino sobre escalones de piedra', caption: 'Auténtica.' },
  { eyebrow: 'PARA CADA VERSIÓN DE TI', title: 'Hay días que<br>merecen<br><em>destacar.</em>', description: 'De lo cotidiano a lo extraordinario: encuentra ese detalle que hace que todo el look se sienta diferente.', image: 'assets/zapato-tacones.webp', alt: 'Zapatos de tacón marfil sobre fondo rosa', caption: 'Esencial.' }
];

const productGrid = document.getElementById('productGrid');
const catalogPreview = document.getElementById('catalogPreview');
const productCounter = document.getElementById('productCounter');
const productSort = document.getElementById('productSort');
const filterButtons = [...document.querySelectorAll('[data-filter]')];
const favoriteCount = document.getElementById('favoriteCount');
const favoriteToggle = document.getElementById('favoriteToggle');
const searchPanel = document.getElementById('searchPanel');
const searchToggle = document.getElementById('searchToggle');
const searchClose = document.getElementById('searchClose');
const searchInput = document.getElementById('searchInput');
const menuToggle = document.getElementById('menuToggle');
const mobileMenu = document.getElementById('mobileMenu');
const dialog = document.getElementById('productDialog');
const guideDialog = document.getElementById('sizeGuideDialog');
const toast = document.getElementById('toast');
const spotlightPhoto = document.getElementById('spotlightPhoto');
const spotlightOptions = [...document.querySelectorAll('[data-spotlight]')];

let currentCategory = 'Todos';
let showOnlyFavorites = false;
let currentSearch = '';
let currentSlide = 0;
let slideTimer;
let activeDialogProduct = null;
let selectedSize = null;
let currentSpotlight = 'vega';
let favorites = new Set();
let toastTimer;
let liveCatalog = false;
let catalogUnavailable = false;
let catalogLoading = true;

try {
  const stored = JSON.parse(localStorage.getItem('nova-bella-favoritos') || '[]');
  favorites = new Set(Array.isArray(stored) ? stored.filter(id => typeof id === 'string' && id.length > 0) : []);
} catch (_) {
  favorites = new Set();
}

const heartIcon = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M20.3 5.4a5.3 5.3 0 0 0-7.5 0L12 6.2l-.8-.8a5.3 5.3 0 0 0-7.5 7.5L12 21l8.3-8.1a5.3 5.3 0 0 0 0-7.5Z"/></svg>';

const escapeProductHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const visualForColor = color => {
  const tone = String(color || '').toLocaleLowerCase('es');
  if (/negro|black/.test(tone)) return 'shot-black';
  if (/vino|rojo|granate/.test(tone)) return 'shot-wine';
  if (/café|cafe|caramelo|marrón|camel/.test(tone)) return 'shot-tan';
  return 'shot-ivory';
};

/* NOVA_BELLA_TEAM_INTEGRATION_V1 */
async function hydrateCatalog() {
  const base = String(window.NOVA_BELLA_API_URL || '').trim().replace(/\/+$/, '');
  catalogLoading = true;
  catalogUnavailable = false;
  productGrid.setAttribute('aria-busy', 'true');
  renderProducts();
  try {
    const url = new URL(base);
    if (url.href !== url.origin + '/' && url.href !== url.origin) throw Error('URL inválida');
    if (url.protocol !== 'https:' && !(url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname))) throw Error('URL insegura');
    const origin = url.origin;
    const response = await fetch(origin + '/api/v1/public/products', {
      headers: { Accept: 'application/json' }, credentials: 'omit', cache: 'no-store', signal: AbortSignal.timeout(12000)
    });
    if (!response.ok) throw Error('Respuesta HTTP ' + response.status);
    const payload = await response.json();
    if (!Array.isArray(payload.items) || payload.items.length > 1000) throw Error('Catálogo inválido');
    const mapped = payload.items.map(item => {
      if (!item || typeof item.id !== 'string' || typeof item.name !== 'string' || typeof item.category !== 'string' || !Number.isFinite(Number(item.price_bs)) || Number(item.price_bs) <= 0) throw Error('Producto inválido');
      const verifyUrl = (value, prefix) => {
        if (typeof value !== 'string') return '';
        try { const url = new URL(value, origin); return url.origin === origin && url.pathname.startsWith(prefix) ? url.href : ''; }
        catch { return ''; }
      };
      const sizes = Array.isArray(item.sizes) ? item.sizes.slice(0, 40).filter(size => size && typeof size.label === 'string').map(size => ({ label: size.label, available: Boolean(size.available) })) : [];
      const imageUrl = verifyUrl(item.image_url, '/tienda/img/');
      const shopUrl = verifyUrl(item.shop_url, '/tienda/');
      return {
        id: item.id, name: item.name, category: item.category,
        color: String(item.color || 'Consultar colores'),
        price: 'Bs ' + Number(item.price_bs).toLocaleString('es-BO', { maximumFractionDigits: 2 }),
        priceValue: Number(item.price_bs),
        description: String(item.description || ''), badge: item.available ? 'DISPONIBLE' : 'AGOTADO',
        imageClass: visualForColor(item.color), imageUrl, shopUrl, sizes, available: Boolean(item.available), isCatalogProduct: true
      };
    });
    products = mapped;
    liveCatalog = true;
    const categories = [...new Set(products.map(product => product.category))];
    const slots = filterButtons.filter(button => button.dataset.filter !== 'Todos');
    slots.forEach((button, index) => {
      button.hidden = !categories[index];
      if (categories[index]) { button.dataset.filter = categories[index]; button.textContent = categories[index]; }
    });
    if (categories.length > slots.length) {
      const parent = slots[0]?.parentElement;
      categories.slice(slots.length).forEach(category => {
        const button = document.createElement('button');
        button.className = 'filter-button'; button.type = 'button';
        button.dataset.filter = category; button.textContent = category;
        button.setAttribute('aria-pressed', 'false');
        button.addEventListener('click', () => setCategory(category));
        parent?.appendChild(button);
        filterButtons.push(button);
      });
    }
    currentCategory = 'Todos';
    filterButtons.forEach(button => {
      const active = button.dataset.filter === 'Todos';
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
    });
    if (!productSort.querySelector('option[value="price-asc"]')) {
      productSort.add(new Option('Precio de menor a mayor', 'price-asc'));
      productSort.add(new Option('Precio de mayor a menor', 'price-desc'));
    }
    document.getElementById('catalogNote').textContent = 'Modelos, precios y disponibilidad consultados al inventario actualizado de Nova Bella.';
    document.getElementById('catalogFaqAnswer').textContent = 'Este catálogo muestra los modelos publicados en nuestro sistema. En la ficha de cada producto puedes elegir color y talla; confirmamos precio y disponibilidad al preparar tu pedido.';
    favorites = new Set([...favorites].filter(id => products.some(product => product.id === id)));
    try { localStorage.setItem('nova-bella-favoritos', JSON.stringify([...favorites])); } catch { /* opcional */ }
  } catch (error) {
    // Never show example products as if they were real inventory when the live API fails.
    products = [];
    liveCatalog = true;
    catalogUnavailable = true;
    document.getElementById('catalogNote').textContent = 'Catálogo temporalmente no disponible. Consulta directamente con Nova Bella.';
    console.warn('Catálogo conectado no disponible:', error.message);
  } finally {
    catalogLoading = false;
    productGrid.removeAttribute('aria-busy');
    renderProducts();
  }
}

function showToast(message) {
  window.clearTimeout(toastTimer);
  toast.textContent = message;
  toast.classList.add('is-visible');
  toastTimer = window.setTimeout(() => toast.classList.remove('is-visible'), 2800);
}

function updateFavoriteCount() {
  favoriteCount.textContent = String(favorites.size);
  favoriteCount.hidden = favorites.size === 0;
  favoriteToggle.setAttribute('aria-pressed', String(showOnlyFavorites));
  favoriteToggle.setAttribute('aria-label', showOnlyFavorites ? 'Mostrar todos los productos' : 'Ver productos favoritos');
}

function visibleProducts() {
  const term = currentSearch.trim().toLocaleLowerCase('es');
  const filtered = products.filter(product => {
    const categoryMatch = currentCategory === 'Todos' || product.category === currentCategory;
    const favoriteMatch = !showOnlyFavorites || favorites.has(product.id);
    const searchMatch = !term || [product.name, product.category, product.color].join(' ').toLocaleLowerCase('es').includes(term);
    return categoryMatch && favoriteMatch && searchMatch;
  });
  const numericPrice = product => Number(product.priceValue ?? String(product.price).replace(/[^0-9]/g, ''));
  if (productSort.value === 'price-asc') filtered.sort((a,b) => numericPrice(a) - numericPrice(b));
  if (productSort.value === 'price-desc') filtered.sort((a,b) => numericPrice(b) - numericPrice(a));
  if (productSort.value === 'name') filtered.sort((a,b) => a.name.localeCompare(b.name,'es'));
  return filtered;
}

function renderProducts() {
  catalogPreview.hidden = !catalogLoading && !catalogUnavailable && products.length > 0;
  if (catalogLoading) {
    productCounter.textContent = 'CARGANDO';
    productGrid.innerHTML = '<p class="no-products">Consultando los modelos disponibles…</p>';
    updateFavoriteCount();
    return;
  }
  const filtered = visibleProducts();
  productCounter.textContent = `${String(filtered.length).padStart(2, '0')} ${filtered.length === 1 ? 'MODELO' : 'MODELOS'}`;
  if (!filtered.length) {
    productGrid.innerHTML = `<p class="no-products">${catalogUnavailable ? 'No se pudo mostrar el catálogo. Intenta recargar la página.' : liveCatalog && products.length === 0 ? 'La tienda todavía no tiene modelos publicados.' : showOnlyFavorites ? 'No hay modelos favoritos con estos filtros. Guarda tus preferidos usando el corazón.' : 'No encontramos modelos para esa búsqueda. Prueba otra categoría.'}</p>`;
    updateFavoriteCount();
    return;
  }
  productGrid.innerHTML = filtered.map((product, index) => `
    <article class="product-card" style="animation-delay:${index * 65}ms">
      <div class="product-art">
        ${product.imageUrl ? `<img class="product-photo live-product-photo" src="${escapeProductHtml(product.imageUrl)}" alt="${escapeProductHtml(product.name)}" loading="${index < 4 ? 'eager' : 'lazy'}" decoding="async">` : product.isCatalogProduct ? `<div class="product-photo product-placeholder" role="img" aria-label="Fotografía pendiente de ${escapeProductHtml(product.name)}"><span>Fotografía próximamente</span></div>` : `<div class="product-photo product-shot ${product.imageClass}" role="img" aria-label="Imagen ilustrativa de ${escapeProductHtml(product.name)}"></div>`}
        <span class="product-badge">${escapeProductHtml(product.badge)}</span>
        <button type="button" class="product-heart ${favorites.has(product.id) ? 'is-favorite' : ''}" data-favorite="${escapeProductHtml(product.id)}" aria-label="${favorites.has(product.id) ? 'Quitar de favoritos' : 'Agregar a favoritos'}: ${escapeProductHtml(product.name)}" aria-pressed="${favorites.has(product.id)}">${heartIcon}</button>
        <button type="button" class="product-quick" data-quick-view="${escapeProductHtml(product.id)}" aria-label="Ver detalles de ${escapeProductHtml(product.name)}">Vista rápida</button>
      </div>
      <div class="product-data">
        <span class="product-category">${escapeProductHtml(product.category.toUpperCase())}</span>
        <h3>${escapeProductHtml(product.name)}</h3>
        <div class="product-meta"><span class="product-price">${escapeProductHtml(product.price)}</span><span class="product-color"><span class="card-swatch ${product.imageClass.replace('shot-','swatch-')}"></span>${escapeProductHtml(product.color)}</span></div>
      </div>
    </article>
  `).join('');
  updateFavoriteCount();
}

function setCategory(category) {
  if (liveCatalog && category !== 'Todos' && !products.some(item => item.category === category)) category = 'Todos';
  currentCategory = category;
  showOnlyFavorites = false;
  filterButtons.forEach(button => {
    const active = button.dataset.filter === category;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-pressed', String(active));
  });
  renderProducts();
}

filterButtons.forEach(button => button.addEventListener('click', () => setCategory(button.dataset.filter)));
productSort.addEventListener('change', () => { renderProducts(); showToast('Orden de productos actualizado'); });
document.querySelectorAll('[data-category-link]').forEach(link => link.addEventListener('click', () => {
  currentSearch = '';
  searchInput.value = '';
  setCategory(link.dataset.categoryLink);
}));

productGrid.addEventListener('click', event => {
  const favoriteButton = event.target.closest('[data-favorite]');
  if (favoriteButton) {
    const id = favoriteButton.dataset.favorite;
    const wasFavorite = favorites.has(id);
    if (wasFavorite) favorites.delete(id);
    else favorites.add(id);
    try { localStorage.setItem('nova-bella-favoritos', JSON.stringify([...favorites])); } catch (_) { /* Navegadores sin almacenamiento. */ }
    renderProducts();
    showToast(wasFavorite ? 'Modelo eliminado de favoritos' : 'Guardado en tus favoritos');
    return;
  }
  const detailButton = event.target.closest('[data-quick-view]');
  if (detailButton) openProductDialog(detailButton.dataset.quickView);
});

favoriteToggle.addEventListener('click', () => {
  showOnlyFavorites = !showOnlyFavorites;
  currentCategory = 'Todos';
  filterButtons.forEach(button => {
    const active = button.dataset.filter === 'Todos';
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-pressed', String(active));
  });
  renderProducts();
  document.getElementById('catalogo').scrollIntoView({ behavior: 'smooth' });
});

function selectSpotlight(id) {
  const product = editorialProducts.find(item => item.id === id) || products.find(item => item.id === id);
  if (!product || id === currentSpotlight) return;
  currentSpotlight = id;
  spotlightPhoto.classList.add('is-changing');
  spotlightOptions.forEach(button => {
    const active = button.dataset.spotlight === id;
    button.classList.toggle('is-active',active);
    button.setAttribute('aria-pressed',String(active));
  });
  window.setTimeout(() => {
    spotlightPhoto.className = `spotlight-photo product-shot ${product.imageClass}`;
    spotlightPhoto.setAttribute('aria-label',`Fotografía del modelo ${product.name}`);
    document.getElementById('spotlightName').textContent = product.name.replace(' · ',' ');
    document.getElementById('spotlightCategory').textContent = `${product.category.toUpperCase()} · ${product.color.toUpperCase()}`;
  },230);
}

spotlightOptions.forEach(button => button.addEventListener('click', () => selectSpotlight(button.dataset.spotlight)));
document.getElementById('spotlightOpen').addEventListener('click', () => openProductDialog(currentSpotlight));

function setSearchOpen(open) {
  searchPanel.hidden = !open;
  searchToggle.setAttribute('aria-expanded', String(open));
  if (open) {
    setMenuOpen(false);
    searchInput.focus();
  } else {
    currentSearch = '';
    searchInput.value = '';
    renderProducts();
  }
}
searchToggle.addEventListener('click', () => setSearchOpen(searchPanel.hidden));
searchClose.addEventListener('click', () => setSearchOpen(false));
searchPanel.addEventListener('submit', event => {
  event.preventDefault();
  document.getElementById('catalogo').scrollIntoView({ behavior: 'smooth' });
});
searchInput.addEventListener('input', () => {
  currentSearch = searchInput.value;
  setCategory('Todos');
  if (currentSearch.trim()) document.getElementById('catalogo').scrollIntoView({ behavior: 'smooth' });
});

function setMenuOpen(open) {
  mobileMenu.hidden = !open;
  menuToggle.setAttribute('aria-expanded', String(open));
  menuToggle.setAttribute('aria-label', open ? 'Cerrar menú' : 'Abrir menú');
}
menuToggle.addEventListener('click', () => {
  if (mobileMenu.hidden) setSearchOpen(false);
  setMenuOpen(mobileMenu.hidden);
});
mobileMenu.querySelectorAll('a').forEach(link => link.addEventListener('click', () => setMenuOpen(false)));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    setMenuOpen(false);
    if (!searchPanel.hidden) setSearchOpen(false);
  }
});

function updateDialogLink() {
  if (!activeDialogProduct) return;
  const sizeText = selectedSize ? ` en talla ${selectedSize}` : '';
  const message = `Hola Nova Bella. Vi el modelo ${activeDialogProduct.name}${sizeText} en su página. ¿Podrían confirmarme disponibilidad, tallas y precio?`;
  document.getElementById('dialogWhatsApp').href = `https://wa.me/59171439946?text=${encodeURIComponent(message)}`;
}

function openProductDialog(id) {
  const product = products.find(item => item.id === id) || editorialProducts.find(item => item.id === id);
  if (!product) return;
  activeDialogProduct = product;
  selectedSize = null;
  const isCatalogProduct = product.isCatalogProduct === true;
  const image = document.getElementById('dialogProductImage');
  const photoPending = isCatalogProduct && !product.imageUrl;
  image.className = isCatalogProduct ? `dialog-product-image ${photoPending ? 'product-placeholder' : 'product-shot'}` : `dialog-product-image product-shot ${product.imageClass}`;
  image.textContent = photoPending ? 'Fotografía próximamente' : '';
  image.setAttribute('aria-label', photoPending ? `Fotografía pendiente de ${product.name}` : isCatalogProduct ? `Fotografía de ${product.name}` : `Imagen de inspiración: ${product.name}`);
  image.style.backgroundImage = product.imageUrl ? `url("${product.imageUrl.replace(/["\\]/g, '')}")` : '';
  image.style.backgroundSize = product.imageUrl ? 'cover' : '';
  image.style.backgroundPosition = product.imageUrl ? 'center' : '';
  document.getElementById('dialogProductName').textContent = product.name;
  document.getElementById('dialogProductDescription').textContent = product.description;
  document.getElementById('dialogPrice').textContent = isCatalogProduct ? `${product.price} · Precio de catálogo` : 'Inspiración editorial';
  document.getElementById('dialogDisclaimer').textContent = isCatalogProduct ? 'Elige color y talla en la ficha del producto. El precio y la disponibilidad se confirman al preparar tu pedido.' : 'Esta imagen presenta un estilo de la selección editorial. Consulta el catálogo para ver los modelos, precios y tallas disponibles.';
  document.getElementById('dialogWhatsApp').textContent = isCatalogProduct ? 'Consultar disponibilidad' : 'Consultar estilo similar';
  const sizes = isCatalogProduct && product.sizes?.length ? product.sizes : [];
  document.getElementById('dialogSizes').innerHTML = sizes.map(size =>
    `<button type="button" data-size="${escapeProductHtml(size.label)}" aria-pressed="false" ${size.available ? '' : 'disabled title="Talla agotada"'}>${escapeProductHtml(size.label)}</button>`
  ).join('') || (isCatalogProduct ? '<span>Consulta las tallas en la ficha del producto</span>' : '<span>Consulta los modelos y tallas del catálogo</span>');
  let shopLink = document.getElementById('dialogBuyOnline');
  if (!shopLink) {
    shopLink = document.createElement('a');
    shopLink.id = 'dialogBuyOnline';
    shopLink.className = 'button button-outline dialog-whatsapp';
    shopLink.target = '_blank'; shopLink.rel = 'noopener noreferrer';
    document.getElementById('dialogWhatsApp').insertAdjacentElement('afterend', shopLink);
  }
  shopLink.hidden = !isCatalogProduct || !product.shopUrl;
  if (isCatalogProduct && product.shopUrl) {
    shopLink.href = product.shopUrl;
    shopLink.textContent = product.available ? 'Elegir talla y comprar' : 'Ver modelo en la tienda';
  } else {
    shopLink.removeAttribute('href');
  }
  updateDialogLink();
  dialog.showModal();
}

document.getElementById('dialogClose').addEventListener('click', () => dialog.close());
dialog.addEventListener('click', event => {
  if (event.target === dialog) dialog.close();
});
document.getElementById('dialogSizes').addEventListener('click', event => {
  const button = event.target.closest('[data-size]');
  if (!button) return;
  selectedSize = button.dataset.size;
  document.querySelectorAll('#dialogSizes button').forEach(item => {
    const active = item === button;
    item.classList.toggle('is-active', active);
    item.setAttribute('aria-pressed', String(active));
  });
  updateDialogLink();
});

function openSizeGuide() {
  if (dialog.open) dialog.close();
  guideDialog.showModal();
}
document.getElementById('openSizeGuide').addEventListener('click',openSizeGuide);
document.getElementById('dialogSizeGuide').addEventListener('click',openSizeGuide);
document.getElementById('sizeGuideClose').addEventListener('click',() => guideDialog.close());
guideDialog.addEventListener('click',event => { if(event.target === guideDialog) guideDialog.close(); });

document.querySelectorAll('.faq-item').forEach(item => item.addEventListener('toggle', () => {
  if (!item.open) return;
  document.querySelectorAll('.faq-item').forEach(other => { if (other !== item) other.open = false; });
}));

const visitMail = document.getElementById('visitMail');
const visitEnvelopeToggle = document.getElementById('visitEnvelopeToggle');
const visitLetter = document.getElementById('visitLetter');

function setVisitEnvelopeOpen(open) {
  visitMail.classList.toggle('is-open', open);
  visitEnvelopeToggle.setAttribute('aria-expanded', String(open));
  visitEnvelopeToggle.setAttribute('aria-label', open ? 'Cerrar sobre de Nova Bella' : 'Abrir sobre con la información de Nova Bella');
  visitLetter.setAttribute('aria-hidden', String(!open));
  visitLetter.inert = !open;
  document.getElementById('mailInstruction').textContent = open ? 'Con cariño, Nova Bella' : 'Una invitación especial para ti';
}

visitEnvelopeToggle.addEventListener('click', () => setVisitEnvelopeOpen(!visitMail.classList.contains('is-open')));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && visitMail.classList.contains('is-open')) setVisitEnvelopeOpen(false);
});

function goToSlide(index) {
  currentSlide = index;
  const slide = slides[index];
  const image = document.getElementById('heroImage');
  image.classList.add('is-changing');
  const swap = () => {
    image.src = slide.image;
    image.alt = slide.alt;
    document.getElementById('heroEyebrow').textContent = slide.eyebrow;
    document.getElementById('heroTitle').innerHTML = slide.title;
    document.getElementById('heroDescription').textContent = slide.description;
    document.querySelector('.caption-large').textContent = slide.caption;
    document.getElementById('heroSlideCount').textContent = `${String(index + 1).padStart(2,'0')} / 03`;
    document.querySelectorAll('[data-slide]').forEach(dot => {
      const active = Number(dot.dataset.slide) === index;
      dot.classList.toggle('is-active', active);
      if (active) dot.setAttribute('aria-current','true');
      else dot.removeAttribute('aria-current');
    });
    image.classList.remove('is-changing');
  };
  window.setTimeout(swap, 220);
}

function restartSlider() {
  if (slideTimer) window.clearInterval(slideTimer);
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  slideTimer = window.setInterval(() => goToSlide((currentSlide + 1) % slides.length), 7500);
}

document.querySelectorAll('[data-slide]').forEach(dot => dot.addEventListener('click', () => {
  goToSlide(Number(dot.dataset.slide));
  restartSlider();
}));
document.getElementById('heroPrev').addEventListener('click', () => {
  goToSlide((currentSlide + slides.length - 1) % slides.length);
  restartSlider();
});
document.getElementById('heroNext').addEventListener('click', () => {
  goToSlide((currentSlide + 1) % slides.length);
  restartSlider();
});
const hero = document.querySelector('.hero');
hero.addEventListener('mouseenter', () => { if (slideTimer) window.clearInterval(slideTimer); });
hero.addEventListener('mouseleave', restartSlider);
let heroTouchStartX = 0;
hero.addEventListener('touchstart', event => { heroTouchStartX = event.changedTouches[0].clientX; }, { passive: true });
hero.addEventListener('touchend', event => {
  const delta = event.changedTouches[0].clientX - heroTouchStartX;
  if (Math.abs(delta) < 70) return;
  goToSlide((currentSlide + (delta < 0 ? 1 : slides.length - 1)) % slides.length);
  restartSlider();
}, { passive: true });

let scrollFramePending = false;
const navLinks = [...document.querySelectorAll('.desktop-nav a[href^="#"]')];
function updateScrollDetails() {
  const limit = document.documentElement.scrollHeight - window.innerHeight;
  const progress = limit > 0 ? Math.min(100,Math.max(0,window.scrollY / limit * 100)) : 0;
  document.getElementById('scrollIndicator').style.width = `${progress}%`;
  const footer = document.querySelector('.site-footer');
  const footerVisible = footer && footer.getBoundingClientRect().top < window.innerHeight;
  document.querySelector('.floating-whatsapp').classList.toggle('is-visible', !footerVisible);
  const position = window.scrollY + window.innerHeight * .4;
  let currentSection = '';
  navLinks.forEach(link => {
    const target = document.getElementById(link.getAttribute('href').slice(1));
    if (target && target.offsetTop <= position) currentSection = target.id;
  });
  navLinks.forEach(link => {
    const active = link.getAttribute('href') === `#${currentSection}`;
    link.classList.toggle('is-current', active);
    if (active) link.setAttribute('aria-current','location');
    else link.removeAttribute('aria-current');
  });
  scrollFramePending = false;
}
window.addEventListener('scroll', () => {
  if (scrollFramePending) return;
  scrollFramePending = true;
  window.requestAnimationFrame(updateScrollDetails);
}, { passive: true });
window.addEventListener('resize', updateScrollDetails, { passive: true });
updateScrollDetails();

document.getElementById('year').textContent = String(new Date().getFullYear());

if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('is-visible');
      observer.unobserve(entry.target);
    });
  }, { threshold: 0.08 });
  document.querySelectorAll('.reveal').forEach(element => observer.observe(element));
} else {
  document.querySelectorAll('.reveal').forEach(element => element.classList.add('is-visible'));
}

renderProducts();
hydrateCatalog();
restartSlider();

