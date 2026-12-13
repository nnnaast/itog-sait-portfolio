'use strict';

document.addEventListener("DOMContentLoaded", () => {
    const isCalm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isFine = matchMedia('(pointer:fine)').matches;

    // 1. КУРСОР
    if (isFine && !isCalm) {
        const blob = document.querySelector('.blob-cursor');
        if (blob) {
            try {
                let x = innerWidth / 2, y = innerHeight / 2, tx = x, ty = y;
                addEventListener('pointermove', e => {
                    tx = e.clientX; ty = e.clientY; blob.classList.add('on');
                });
                document.documentElement.addEventListener('pointerleave', () => blob.classList.remove('on'));
                
                (function loop() {
                    const dx = tx - x, dy = ty - y;
                    x += dx * .15; y += dy * .15;
                    blob.style.transform = `translate(${x}px,${y}px)`;
                    requestAnimationFrame(loop);
                })();
            } catch (e) { console.warn("Ошибка курсора:", e); }
        }
    }

    // 2. СПОРЫ
    if (!isCalm) {
        const c = document.getElementById('spores');
        if (c) {
            try {
                const g = c.getContext('2d');
                const dpr = Math.min(devicePixelRatio || 1, 2);
                let W, H, mx = -999, my = -999;

                const size = () => {
                    W = innerWidth; H = innerHeight;
                    c.width = W * dpr; c.height = H * dpr;
                    g.setTransform(dpr, 0, 0, dpr, 0, 0);
                };
                size(); addEventListener('resize', size);
                addEventListener('pointermove', e => { mx = e.clientX; my = e.clientY; });

                const sprite = rgb => {
                    const s = document.createElement('canvas'); s.width = s.height = 32;
                    const k = s.getContext('2d'), gr = k.createRadialGradient(16, 16, 0, 16, 16, 16);
                    gr.addColorStop(0, `rgba(${rgb},1)`); gr.addColorStop(.35, `rgba(${rgb},.35)`); gr.addColorStop(1, `rgba(${rgb},0)`);
                    k.fillStyle = gr; k.fillRect(0, 0, 32, 32); return s;
                };
                const green = sprite('150,190,140'), red = sprite('225,30,45');
                const P = Array.from({ length: 30 }, () => {
                    const base = -(Math.random() * .3 + .1);
                    return { x: Math.random() * W, y: Math.random() * H, r: Math.random() * 5 + 3, vx: 0, vy: base, base, ph: Math.random() * 6.28, red: Math.random() < .12 };
                });

                (function draw(t) {
                    g.clearRect(0, 0, W, H);
                    for (const p of P) {
                        const dx = p.x - mx, dy = p.y - my, d = Math.hypot(dx, dy) || 1;
                        if (d < 120) { const f = (1 - d / 120) * .4; p.vx += dx / d * f; p.vy += dy / d * f; }
                        p.vx *= .95; p.vy += (p.base - p.vy) * .02;
                        p.x += p.vx + Math.sin(t / 1500 + p.ph) * .3; p.y += p.vy;
                        if (p.y < -10) p.y = H + 10;
                        if (p.x < -10) p.x = W + 10; else if (p.x > W + 10) p.x = -10;
                        g.globalAlpha = p.red ? .9 : .5 + .3 * Math.sin(t / 900 + p.ph);
                        g.drawImage(p.red ? red : green, p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
                    }
                    requestAnimationFrame(draw);
                })(0);
            } catch (e) { console.warn("Ошибка спор:", e); }
        }
    }

    // 3. АНИМАЦИИ (Заголовки и карточки)
    const fogElements = document.querySelectorAll('.fog');
    
    if (typeof gsap !== 'undefined') {
        if (typeof ScrollTrigger !== 'undefined') gsap.registerPlugin(ScrollTrigger);
        
        if (!isCalm) {
            fogElements.forEach(el => {
                gsap.from(el, {
                    scrollTrigger: { trigger: el, start: "top 85%" },
                    opacity: 0, filter: "blur(15px)", y: 30, duration: 1.2, ease: "power2.out", clearProps: "all"
                });
            });

            const cards = document.querySelectorAll('.card');
            if (cards.length) {
                cards.forEach(card => {
                    gsap.from(card, {
                        scrollTrigger: { trigger: card, start: "top 85%" },
                        opacity: 0, y: 50, duration: 1, ease: "power2.out"
                    });
                });
            }
        }
    } else {
        fogElements.forEach(el => el.style.opacity = 1);
        document.querySelectorAll('.card').forEach(el => el.classList.add('in', 'done'));
    }

    // 4. РЕЗИНОВЫЙ ШАРИК
    const ball = document.getElementById('scrollBall');
    const line = document.getElementById('scrollLine');
    if (ball && line && !isCalm) {
        try {
            const root = document.documentElement.style;
            let last = scrollY, v = 0, prev = null;
            
            (function loop() {
                v += (scrollY - last - v) * .12; last = scrollY;
                const k = Math.abs(v) < .02 ? 0 : Math.max(-14, Math.min(14, v));
                if (k !== prev) {
                    prev = k;
                    root.setProperty('--v', k.toFixed(2));
                    root.setProperty('--s', Math.abs(k).toFixed(2));
                }
                requestAnimationFrame(loop);
            })();

            window.addEventListener('scroll', () => {
                const scrollTop = window.scrollY;
                const docHeight = document.documentElement.scrollHeight - window.innerHeight;
                const scrollPercent = scrollTop / docHeight;
                const maxTranslate = window.innerHeight - 100;
                const currentY = scrollPercent * maxTranslate;
                ball.style.top = `${currentY + 50}px`;
                line.style.height = `${currentY + 50}px`;
            });
        } catch (e) { console.warn("Ошибка шарика:", e); }
    }

    // 5. КНОПКА НАВЕРХ
    const topBtn = document.getElementById("scrollTopBtn");
    if (topBtn) {
        window.addEventListener('scroll', () => {
            if (document.body.scrollTop > 300 || document.documentElement.scrollTop > 300) {
                topBtn.classList.add("show");
            } else {
                topBtn.classList.remove("show");
            }
        });
        topBtn.addEventListener('click', () => {
            window.scrollTo({ top: 0, behavior: 'smooth' });
        });
    }

    // 6. БУРГЕР
    const burger = document.querySelector('.burger');
    const nav = document.getElementById('nav');
    if (burger && nav) {
        const savedState = localStorage.getItem('menuOpen');
        if (savedState === 'true') {
            nav.classList.add('active'); burger.classList.add('active');
            burger.setAttribute('aria-expanded', 'true');
        }

        burger.addEventListener('click', () => {
            const isActive = nav.classList.toggle('active');
            burger.classList.toggle('active');
            burger.setAttribute('aria-expanded', isActive);
            localStorage.setItem('menuOpen', isActive);
        });
    }

    // 7. ПЕРЕХОДЫ (ПЛАВНЫЙ СКРОЛЛ И МОНСТРИКИ)
    const links = document.querySelectorAll('a[href]');
    const monsters = document.getElementById('monsters');
    
    // При загрузке страницы с якорем (например, перешли с другой страницы)
    if (window.location.hash) {
        const target = document.querySelector(window.location.hash);
        if (target) {
            setTimeout(() => {
                target.scrollIntoView({ behavior: 'smooth' });
            }, 100);
        }
    }

    if (monsters) {
        links.forEach(link => {
            const href = link.getAttribute('href');
            
            // Внешние ссылки (Tilda, Telegram) — игнорируем
            if (href.startsWith('http')) return;

            // 1. Переход на другую страницу (portfolio.html) — С МОНСТРИКАМИ
            if (href.endsWith('.html') || href.includes('.html#')) {
                link.addEventListener('click', function(e) {
                    e.preventDefault();
                    monsters.classList.add('active');
                    setTimeout(() => { window.location.href = href; }, 600);
                });
            } 
            // 2. Якоря на этой же странице (Обо мне, Портфолио и т.д.) — ПРОСТО ПЛАВНЫЙ СКРОЛЛ
            else if (href.startsWith('#')) {
                link.addEventListener('click', function(e) {
                    e.preventDefault();
                    const target = document.querySelector(href);
                    if (!target) return;
                    
                    // Просто скроллим, без монстриков
                    target.scrollIntoView({ behavior: 'smooth' });
                });
            }
        });
    }
});