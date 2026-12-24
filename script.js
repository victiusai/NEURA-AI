// Изменяйте тарифы здесь — разметка обновится автоматически.
const PRICING = [
  { duration: "1 месяц", price: "499", unit: "₽", note: "Ежемесячная подписка", featured: false },
  { duration: "6 месяцев", price: "2 490", unit: "₽", note: "Экономия на длительном тарифе", featured: false },
  { duration: "1 год", price: "4 490", unit: "₽", note: "Максимальная гибкость", featured: true },
  { duration: "Навсегда", price: "14 990", unit: "₽", note: "Разовая оплата", featured: false }
];

const loader = document.getElementById("loader");
window.addEventListener("load", () => {
  window.setTimeout(() => loader.classList.add("loaded"), 350);
});

const header = document.getElementById("header");
const menuButton = document.getElementById("menuButton");
const navLinks = document.getElementById("navLinks");

function updateHeader() {
  header.classList.toggle("scrolled", window.scrollY > 20);
}
window.addEventListener("scroll", updateHeader, { passive: true });
updateHeader();

menuButton.addEventListener("click", () => {
  const open = menuButton.classList.toggle("active");
  menuButton.setAttribute("aria-expanded", String(open));
  menuButton.setAttribute("aria-label", open ? "Закрыть меню" : "Открыть меню");
  navLinks.classList.toggle("open", open);
  document.body.classList.toggle("menu-open", open);
});

navLinks.querySelectorAll("a").forEach(link => {
  link.addEventListener("click", () => {
    menuButton.classList.remove("active");
    menuButton.setAttribute("aria-expanded", "false");
    menuButton.setAttribute("aria-label", "Открыть меню");
    navLinks.classList.remove("open");
    document.body.classList.remove("menu-open");
  });
});

const revealObserver = new IntersectionObserver(entries => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.classList.add("visible");
      revealObserver.unobserve(entry.target);
    }
  });
}, { threshold: 0.12 });

document.querySelectorAll(".reveal").forEach((element, index) => {
  if (!element.closest(".hero")) {
    element.style.transitionDelay = `${Math.min(index % 4, 3) * 70}ms`;
  }
  revealObserver.observe(element);
});

const premiumGrid = document.getElementById("premiumGrid");
premiumGrid.innerHTML = PRICING.map(plan => `
  <article class="price-card${plan.featured ? " featured" : ""} reveal">
    <div class="price-duration">${plan.duration}</div>
    <div class="price-value">${plan.price}<small>${plan.unit}</small></div>
    <div class="price-note">${plan.note}</div>
    <button class="button price-button" type="button" data-premium>Выбрать тариф</button>
  </article>
`).join("");

const premiumCards = premiumGrid.querySelectorAll(".price-card");
premiumCards.forEach(card => revealObserver.observe(card));

const toast = document.getElementById("toast");
const toastTitle = document.getElementById("toastTitle");
const toastText = document.getElementById("toastText");
let toastTimer;

function showToast(title, text) {
  toastTitle.textContent = title;
  toastText.textContent = text;
  toast.classList.add("show");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove("show"), 3600);
}

document.querySelectorAll("[data-download]").forEach(button => {
  button.addEventListener("click", () => {
    const platform = button.dataset.download === "android" ? "APK для Android" : "версия для Windows";
    showToast("Приложение в разработке", `${platform} скоро появится.`);
  });
});

document.querySelectorAll("[data-premium]").forEach(button => {
  button.addEventListener("click", () => showToast("NEURA AI Premium", "Premium скоро появится."));
});

const canvas = document.getElementById("particles");
const context = canvas.getContext("2d");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
let particles = [];
let animationFrame;

function resizeCanvas() {
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = window.innerWidth * ratio;
  canvas.height = window.innerHeight * ratio;
  canvas.style.width = `${window.innerWidth}px`;
  canvas.style.height = `${window.innerHeight}px`;
  context.setTransform(ratio, 0, 0, ratio, 0, 0);

  const count = window.innerWidth < 760 ? 24 : 58;
  particles = Array.from({ length: count }, () => ({
    x: Math.random() * window.innerWidth,
    y: Math.random() * window.innerHeight,
    radius: Math.random() * 1.1 + 0.2,
    speedX: (Math.random() - 0.5) * 0.12,
    speedY: (Math.random() - 0.5) * 0.12,
    alpha: Math.random() * 0.28 + 0.08
  }));
}

function drawParticles() {
  context.clearRect(0, 0, window.innerWidth, window.innerHeight);
  particles.forEach(particle => {
    particle.x += particle.speedX;
    particle.y += particle.speedY;
    if (particle.x < 0) particle.x = window.innerWidth;
    if (particle.x > window.innerWidth) particle.x = 0;
    if (particle.y < 0) particle.y = window.innerHeight;
    if (particle.y > window.innerHeight) particle.y = 0;
    context.beginPath();
    context.arc(particle.x, particle.y, particle.radius, 0, Math.PI * 2);
    context.fillStyle = `rgba(183, 140, 235, ${particle.alpha})`;
    context.fill();
  });
  if (!reducedMotion) animationFrame = window.requestAnimationFrame(drawParticles);
}

window.addEventListener("resize", () => {
  resizeCanvas();
  if (reducedMotion) drawParticles();
});
resizeCanvas();
drawParticles();
