document.addEventListener('DOMContentLoaded', () => {

    // ===== HEADER: cambio sfondo allo scroll =====
    const header = document.getElementById('main-header');
    window.addEventListener('scroll', () => {
        if (window.scrollY > 60) {
            header.style.background = 'rgba(5, 5, 5, 0.98)';
            header.style.boxShadow = '0 4px 30px rgba(0,0,0,0.4)';
        } else {
            header.style.background = 'rgba(5, 5, 5, 0.85)';
            header.style.boxShadow = 'none';
        }
    });

    // ===== MENU HAMBURGER (mobile) =====
    const hamburger = document.getElementById('hamburger');
    const navLinks = document.getElementById('nav-links');

    if (hamburger && navLinks) {
        hamburger.addEventListener('click', () => {
            const isOpen = navLinks.classList.toggle('open');
            hamburger.setAttribute('aria-expanded', isOpen);
        });

        // Chiudi il menu quando si clicca su un link
        navLinks.querySelectorAll('a').forEach(link => {
            link.addEventListener('click', () => {
                navLinks.classList.remove('open');
            });
        });
    }

    // ===== INTERSECTION OBSERVER per animazioni scroll =====
    const observerOptions = {
        threshold: 0.08,
        rootMargin: '0px 0px -40px 0px'
    };

    const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry, idx) => {
            if (entry.isIntersecting) {
                // Aggiunge un piccolo ritardo progressivo per card adiacenti
                const siblings = entry.target.parentElement
                    ? Array.from(entry.target.parentElement.children).filter(el => el.classList.contains('animate-scroll'))
                    : [];
                const delay = siblings.indexOf(entry.target) * 80;
                setTimeout(() => {
                    entry.target.classList.add('visible');
                }, delay);
                observer.unobserve(entry.target);
            }
        });
    }, observerOptions);

    document.querySelectorAll('.animate-scroll').forEach(el => {
        observer.observe(el);
    });

    // ===== HERO: animazioni al caricamento =====
    setTimeout(() => {
        document.querySelectorAll('.hero-content .animate-up').forEach(el => {
            el.classList.add('visible');
        });
    }, 150);

    // ===== SMOOTH SCROLL per tutti i link interni =====
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function (e) {
            e.preventDefault();
            const target = document.querySelector(this.getAttribute('href'));
            if (target) {
                const navHeight = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--nav-height')) || 80;
                const targetTop = target.getBoundingClientRect().top + window.scrollY - navHeight;
                window.scrollTo({ top: targetTop, behavior: 'smooth' });
            }
        });
    });

    // ===== FORM di contatto =====
    const contactForm = document.getElementById('contact-form');
    if (contactForm) {
        contactForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const submitBtn = contactForm.querySelector('.submit-btn');
            const originalHTML = submitBtn.innerHTML;

            submitBtn.innerHTML = '<i class="ph-circle-notch-bold" style="animation: spin 1s linear infinite;"></i> Invio in corso...';
            submitBtn.disabled = true;

            // Simulazione invio (sostituire con vera API)
            setTimeout(() => {
                submitBtn.innerHTML = '<i class="ph-check-circle-bold"></i> Messaggio inviato!';
                submitBtn.style.background = '#06d6a0';

                setTimeout(() => {
                    contactForm.reset();
                    submitBtn.innerHTML = originalHTML;
                    submitBtn.style.background = '';
                    submitBtn.disabled = false;
                }, 3000);
            }, 1800);
        });
    }

    // ===== CSS: animazione rotazione per il loader =====
    const style = document.createElement('style');
    style.textContent = `@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`;
    document.head.appendChild(style);

    // ===== ACTIVE NAV LINK in base alla sezione visibile o alla pagina corrente =====
    const sections = document.querySelectorAll('section[id]');
    const navItems = document.querySelectorAll('.nav-links a');
    const currentPage = window.location.pathname.split('/').pop() || 'index.html';

    // Highlight basato sulla pagina corrente
    navItems.forEach(a => {
        const linkPage = a.getAttribute('href').split('#')[0] || 'index.html';
        if (linkPage === currentPage) {
            a.style.color = 'var(--acc-color)';
        } else {
            a.style.color = '';
        }
    });

    // Highlight basato sullo scroll (solo per la home o sezioni interne)
    const sectionObserver = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                // Se siamo su una sezione, evidenzia quel link specifico se esiste
                const hash = `#${entry.target.id}`;
                const activeLink = document.querySelector(`.nav-links a[href="${hash}"], .nav-links a[href="${currentPage}${hash}"]`);

                if (activeLink) {
                    navItems.forEach(a => a.style.color = '');
                    activeLink.style.color = 'var(--acc-color)';
                } else if (currentPage === 'index.html' && entry.target.id === 'hero') {
                    // Fallback per la home
                    const homeLink = document.querySelector('.nav-links a[href="index.html"]');
                    if (homeLink) homeLink.style.color = 'var(--acc-color)';
                }
            }
        });
    }, { threshold: 0.4 });

    sections.forEach(s => sectionObserver.observe(s));
});
