// Módulo principal: usa Axios y Vanilla JS
const TVMAZE_BASE = 'https://api.tvmaze.com';


// SVG placeholder (icono de TV, tono neutro gris oscuro). Construido como data URI para no depender de archivos externos.
const TV_SVG = `
<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64' width='210' height='295' aria-hidden='true'>
<rect x='4' y='12' width='56' height='36' rx='4' ry='4' fill='#4b5563'/>
<rect x='10' y='18' width='40' height='24' rx='2' ry='2' fill='#ffffff'/>
<rect x='12' y='20' width='36' height='20' rx='1' ry='1' fill='none' stroke='#4b5563' stroke-width='2'/>
<rect x='20' y='44' width='24' height='6' rx='2' ry='2' fill='#4b5563'/>
<line x1='18' y1='10' x2='28' y2='2' stroke='#4b5563' stroke-width='3' stroke-linecap='round'/>
<line x1='46' y1='10' x2='36' y2='2' stroke='#4b5563' stroke-width='3' stroke-linecap='round'/>
</svg>
`;
const PLACEHOLDER_SVG = 'data:image/svg+xml;utf8,' + encodeURIComponent(TV_SVG);


// Helpers de DOM
const qs = (s, el = document) => el.querySelector(s);
const qsa = (s, el = document) => Array.from(el.querySelectorAll(s));


// Elementos
const form = qs('#search-form');
const input = qs('#search-input');
const resultsList = qs('#results-list');
const stats = qs('#search-stats');
const scheduleBtn = qs('#load-schedule');
const scheduleList = qs('#schedule-list');
const modal = qs('#modal');
const modalBody = qs('#modal-body');
const modalClose = qs('#modal-close');


// Manejo del modal
function openModal() { modal.setAttribute('aria-hidden','false'); modal.classList.add('open'); }
function closeModal(){ modal.setAttribute('aria-hidden','true'); modal.classList.remove('open'); modalBody.innerHTML=''; }
modalClose.addEventListener('click', closeModal);
modal.addEventListener('click', (e)=>{ if(e.target===modal) closeModal(); });


// Render de tarjeta de show
function renderShowCard(show){
// Si existe show.image.medium usamos esa url; si no, usamos el SVG placeholder (data URI)
const imageUrl = show.image?.medium || PLACEHOLDER_SVG;


const li = document.createElement('li');
li.className = 'card';
li.innerHTML = `
    <img class="thumbnail" src="${imageUrl}" alt="Poster ${escapeHtml(show.name)}" onerror="this.onerror=null;this.src='${PLACEHOLDER_SVG}'">
    <div class="card-body">
        <h3>${escapeHtml(show.name)}</h3>
        <p class="meta">${escapeHtml(show.type || '')} ? ${escapeHtml(show.language || '')}</p>
        <p class="summary">${(show.summary) ? show.summary.replace(/<[^>]+>/g,'').slice(0,140) + '...' : 'Sin descripción'}</p>
        <div class="card-actions">
            <button class="btn-primary" data-id="${show.id}">Ver detalles</button>
            <a class="external" href="${show.officialSite || '#'}" target="_blank" rel="noopener">Sitio oficial</a>
        </div>
    </div>
`;

// evento para ver detalles
li.querySelector('button[data-id]').addEventListener('click', async (e)=>{
    const id = e.currentTarget.dataset.id;
    await showDetails(id);
    openModal();
});

return li;
}


// Escapar texto simple
function escapeHtml(text){ 
    return String(text || '').replace(/[&<>"']/g, c=>({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#39;"}[c])); 
}


// Búsqueda: endpoint /search/shows?q={query}
async function searchShows(query){
try{
    stats.textContent = 'Buscando...';
    const resp = await axios.get(`${TVMAZE_BASE}/search/shows`, { params: { q: query } });
    const hits = resp.data.map(item => item.show);
    stats.textContent = `${hits.length} resultados`;
    resultsList.innerHTML = '';
    if(hits.length === 0) 
        resultsList.innerHTML = '<li class="empty">No se encontraron resultados.</li>';
        hits.forEach(show => resultsList.appendChild(renderShowCard(show)));
    } catch(err){
        console.error(err);
        stats.textContent = 'Error al obtener resultados. Revisa la consola.';
    }
}


// Detalles: endpoint /shows/{id}?embed=episodes&embed=cast
async function showDetails(id){
try{
    modalBody.innerHTML = '<p>Cargando...</p>';
    const resp = await axios.get(`${TVMAZE_BASE}/shows/${id}`, { params: { embed: ['episodes','cast'] } });
    const show = resp.data;
    const eps = (show._embedded?.episodes || []);
    const cast = (show._embedded?.cast || []).slice(0,6);


    const poster = show.image?.original || show.image?.medium || PLACEHOLDER_SVG;


    modalBody.innerHTML = `
        <article class="show-detail">
        <header>
            <h2 id="modal-title">${escapeHtml(show.name)}</h2>
            <p class="meta">${escapeHtml(show.type)} ? ${escapeHtml(show.language)} ? ${escapeHtml(show.status)}</p>
        </header>
        <div class="detail-grid">
            <img src="${poster}" alt="Poster ${escapeHtml(show.name)}" onerror="this.onerror=null;this.src='${PLACEHOLDER_SVG}'">
            <div>
                <section>
                <h3>Sinopsis</h3>
                <div class="full-summary">${show.summary || 'Sin descripción'}</div>
                </section>

                <section>
                    <h3>Episodios (${eps.length})</h3>
                    <ul class="episodes-list">${eps.slice(0,10).map(ep=>`<li>${escapeHtml(ep.season)}x${escapeHtml(ep.number)} ? ${escapeHtml(ep.name)}</li>`).join('')}</ul>
                </section>

                <section>
                    <h3>Reparto</h3>
                    <ul class="cast-list">${cast.map(c=>`<li>${escapeHtml(c.person.name)} as ${escapeHtml(c.character.name)}</li>`).join('')}</ul>
                </section>
            </div>
        </div>
        </article>
        `;
    } catch(err){
        console.error(err);
        modalBody.innerHTML = '<p>Error al obtener detalles. Revisa la consola.</p>';
    }
}
    
// Cargar programación de hoy: endpoint /schedule
async function loadSchedule(country='US'){
    try{
        scheduleList.innerHTML = '<li>Cargando...</li>';
        const resp = await axios.get(`${TVMAZE_BASE}/schedule`, { params: { country } });
        const items = resp.data.slice(0,12);
        scheduleList.innerHTML = '';
        items.forEach(it=>{
        const li = document.createElement('li');
        li.innerHTML = `<strong>${escapeHtml(it.show.name)}</strong> ? ${escapeHtml(it.name || '')} <span class="time">${escapeHtml(it.airtime)}</span>`;
        li.addEventListener('click', async ()=>{ await showDetails(it.show.id); openModal(); });
        scheduleList.appendChild(li);
    });
    } catch(err){
        console.error(err);
        scheduleList.innerHTML = '<li>Error al cargar programación.</li>';
    }
}
    
    
// Eventos
form.addEventListener('submit', (e)=>{
    e.preventDefault();
    const q = input.value.trim();
    if(!q) return;
    searchShows(q);
    }
);
scheduleBtn.addEventListener('click', ()=> loadSchedule());
    
    
// Búsqueda inicial de ejemplo
searchShows('Friends');