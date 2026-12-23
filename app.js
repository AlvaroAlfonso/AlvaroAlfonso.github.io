const scriptURL = 'https://script.google.com/macros/s/AKfycbwhbz32v0Il6Js1LFCI9GRMAyfL9EULZOnxDNtrZgNWEgvvUDkAsUjM6T87AmNPPAglqA/exec';
const form = document.getElementById('miFormulario');
const btn = document.getElementById('btnEnviar');

// --- FORMULARIO ---
// Con mode 'no-cors' el navegador no deja leer la respuesta de Google:
// el aviso de éxito significa "enviado", y el de error, un fallo de red.
const estadoFormulario = document.getElementById('estadoFormulario');

function mostrarEstado(texto, esError = false) {
    estadoFormulario.textContent = texto;
    estadoFormulario.classList.toggle('formulario__estado--error', esError);
}

// El formulario solo existe en la página principal
form?.addEventListener('submit', e => {
    e.preventDefault();
    btn.disabled = true;
    btn.textContent = 'Enviando…';
    mostrarEstado('');

    fetch(scriptURL, {
        method: 'POST',
        body: new FormData(form),
        mode: 'no-cors'
    })
    .then(() => {
        mostrarEstado('Mensaje enviado. Te responderé pronto.');
        form.reset();
    })
    .catch(error => {
        console.error('Error al enviar el formulario:', error.message);
        mostrarEstado('No se pudo enviar. Revisa tu conexión o escríbeme a alvaroalfonsodev@gmail.com.', true);
    })
    .finally(() => {
        btn.disabled = false;
        btn.textContent = 'Enviar mensaje';
    });
});

// --- AGENDA (GOOGLE CALENDAR) ---
// Los enlaces con data-agenda abren el modal; sin JavaScript, abren Google Calendar
const modalAgenda = document.getElementById('modalAgenda');
const marcoAgenda = document.getElementById('marcoAgenda');

function abrirAgenda(e) {
    e.preventDefault();

    if (!marcoAgenda.querySelector('iframe')) {
        const calendario = document.createElement('iframe');
        calendario.src = e.currentTarget.href;
        calendario.title = 'Horarios disponibles en Google Calendar';
        calendario.addEventListener('load', () => calendario.classList.add('listo'));
        marcoAgenda.append(calendario);
    }

    modalAgenda.showModal();
}

document.querySelectorAll('[data-agenda]').forEach(enlace => enlace.addEventListener('click', abrirAgenda));
document.getElementById('cerrarAgenda').addEventListener('click', () => modalAgenda.close());

// La caja cubre todo el modal: un clic sobre el propio dialog es un clic afuera
modalAgenda.addEventListener('click', e => {
    if (e.target === modalAgenda) modalAgenda.close();
});

// --- MENÚ ---
const cabecera = document.getElementById('cabecera');
const menu = document.getElementById('menu');
const menuBoton = document.getElementById('menuBoton');

function cambiarMenu(abierto) {
    menu.classList.toggle('menu--abierto', abierto);
    cabecera.classList.toggle('cabecera--abierta', abierto);
    menuBoton.setAttribute('aria-expanded', abierto);
    menuBoton.setAttribute('aria-label', abierto ? 'Cerrar menú' : 'Abrir menú');
}

const menuAbierto = () => menuBoton.getAttribute('aria-expanded') === 'true';

menuBoton.addEventListener('click', () => cambiarMenu(!menuAbierto()));

// Al elegir una sección, el menú móvil se cierra
menu.addEventListener('click', e => {
    if (e.target.closest('a')) cambiarMenu(false);
});

document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && menuAbierto()) {
        cambiarMenu(false);
        menuBoton.focus();
    }
});

// La cabecera gana fondo en cuanto la página se desplaza
const actualizarCabecera = () => cabecera.classList.toggle('cabecera--fija', window.scrollY > 16);
window.addEventListener('scroll', actualizarCabecera, { passive: true });
actualizarCabecera();

// Marca en el menú la sección que cruza el centro de la pantalla
const enlacesMenu = [...menu.querySelectorAll('.menu__lista a')];
const observadorSecciones = new IntersectionObserver(entradas => {
    entradas.forEach(entrada => {
        const enlace = enlacesMenu.find(a => a.hash === `#${entrada.target.id}`);
        if (!enlace) return;
        if (entrada.isIntersecting) enlace.setAttribute('aria-current', 'true');
        else enlace.removeAttribute('aria-current');
    });
}, { rootMargin: '-50% 0px -50% 0px' });

enlacesMenu.forEach(a => {
    const seccion = document.querySelector(a.hash);
    if (seccion) observadorSecciones.observe(seccion);
});

// --- APARICIÓN AL HACER SCROLL ---
const observadorRevelar = new IntersectionObserver(entradas => {
    entradas.forEach(entrada => {
        if (!entrada.isIntersecting) return;
        entrada.target.classList.add('visible');
        observadorRevelar.unobserve(entrada.target);
    });
}, { rootMargin: '0px 0px -10% 0px' });

document.querySelectorAll('.revelar').forEach(el => observadorRevelar.observe(el));

// --- SPOTLIGHT EN TARJETAS ---
// Pasa la posición del cursor al CSS, que dibuja la luz sobre el borde
document.querySelectorAll('.tarjeta').forEach(tarjeta => {
    tarjeta.addEventListener('pointermove', e => {
        const { left, top } = tarjeta.getBoundingClientRect();
        tarjeta.style.setProperty('--x', `${e.clientX - left}px`);
        tarjeta.style.setProperty('--y', `${e.clientY - top}px`);
    });
});

// --- LÍNEA DE TIEMPO ---
// La línea azul avanza hasta la altura del 60 % de la pantalla
const lineaTiempo = document.getElementById('lineaTiempo');

function actualizarLinea() {
    const { top, height } = lineaTiempo.getBoundingClientRect();
    const avance = (window.innerHeight * 0.6 - top) / height;
    lineaTiempo.style.setProperty('--avance', Math.min(Math.max(avance, 0), 1).toFixed(3));
}

if (lineaTiempo) {
    window.addEventListener('scroll', actualizarLinea, { passive: true });
    window.addEventListener('resize', actualizarLinea);
    actualizarLinea();
}
