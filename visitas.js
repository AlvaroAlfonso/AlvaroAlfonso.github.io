// --- REGISTRO DE VISITAS ---
// Anota en Google Sheets las visitas de más de 20 segundos con la página a la vista.
// No guarda IP ni datos personales. El código que lo recibe está en apps-script/visitas.gs
(() => {
    const visitasURL = 'https://script.google.com/macros/s/AKfycbxbrqpgcjVh0lVqbbPJTH4nlyxgbmINCTnzQmZ0DdBrz_WXZ_vmPfO7TMRy1oCZAETiwQ/exec'; // URL de la aplicación web que termina en /exec
    const MINIMO = 20;     // segundos
    const MAXIMO = 1800;   // una pestaña olvidada no suma más de 30 minutos

    try {
        const esLocal = ['localhost', '127.0.0.1'].includes(location.hostname);
        if (!visitasURL || esLocal || navigator.webdriver) return;

        const origen = () => {
            if (!document.referrer) return 'Directo';
            const sitio = new URL(document.referrer).hostname.replace(/^www\./, '');
            if (/(^|\.)linkedin\.|^lnkd\.in$/.test(sitio)) return 'LinkedIn';
            if (/(^|\.)google\./.test(sitio)) return 'Google';
            return sitio === location.hostname ? 'Directo' : sitio;
        };

        // La visita dura lo que dure la pestaña, aunque se recorran varias páginas
        const visita = JSON.parse(sessionStorage.getItem('visita')) || {
            id: Date.now().toString(36) + Math.random().toString(36).slice(2, 10),
            segundos: 0,
            origen: origen(),
            dispositivo: matchMedia('(max-width: 767px)').matches ? 'Móvil'
                : matchMedia('(pointer: coarse)').matches ? 'Tablet' : 'Computador',
            paginas: [],
            cv: false,
            agenda: false
        };
        const guardar = () => sessionStorage.setItem('visita', JSON.stringify(visita));

        const pagina = location.pathname.split('/').pop().replace('.html', '') || 'index';
        const nombre = pagina === 'index' ? 'inicio' : pagina;
        if (!visita.paginas.includes(nombre)) visita.paginas.push(nombre);
        guardar();

        let ultimoEnvio = '';
        const enviar = () => {
            const datos = JSON.stringify(visita);
            if (visita.segundos < MINIMO || datos === ultimoEnvio) return;
            ultimoEnvio = datos;
            fetch(visitasURL, { method: 'POST', mode: 'no-cors', keepalive: true, body: datos }).catch(() => {});
        };

        setInterval(() => {
            if (document.visibilityState !== 'visible' || visita.segundos >= MAXIMO) return;
            visita.segundos++;
            guardar();
            if (visita.segundos === MINIMO) enviar();
        }, 1000);

        // Al salir o cambiar de pestaña se actualiza la misma fila
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'hidden') enviar();
        });
        window.addEventListener('pagehide', enviar);

        document.addEventListener('click', e => {
            if (e.target.closest('a[href*="CV-Alvaro"]')) visita.cv = true;
            if (e.target.closest('[data-agenda]')) visita.agenda = true;
            guardar();
        });
    } catch {
        // Si el navegador bloquea el almacenamiento, el sitio sigue igual y no se cuenta la visita
    }
})();
