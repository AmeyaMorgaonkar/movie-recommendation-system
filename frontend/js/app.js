/**
 * Movie Recommendation System - Application Logic
 * Option 1: Cinema Discovery Feed + Recommendation Studio
 */

// Application State
const state = {
    currentView: 'discovery', // 'discovery' | 'recommendation'
    currentMode: 'hybrid',    // 'hybrid' | 'content' | 'collaborative' | 'popularity' | 'compare'
    currentQueryTitle: 'Inception',
    currentQueryId: null,
    currentGenre: 'Trending',
    hybridWeights: {
        alpha: 0.5,
        beta: 0.3,
        gamma: 0.2
    },
    availableGenres: [],
    searchDebounceTimer: null,
    sliderDebounceTimer: null
};

// DOM Elements
const elements = {
    // Views
    discoveryView: document.getElementById('discovery-view'),
    recommendationView: document.getElementById('recommendation-view'),
    btnBackToFeed: document.getElementById('btn-back-to-feed'),

    // Discovery Feed Components
    spotlightSection: document.getElementById('spotlight-section'),
    carouselTrending: document.getElementById('carousel-trending'),
    carouselTopRated: document.getElementById('carousel-top-rated'),
    carouselScifi: document.getElementById('carousel-scifi'),
    carouselAction: document.getElementById('carousel-action'),
    carouselAnimation: document.getElementById('carousel-animation'),
    scrollButtons: document.querySelectorAll('.scroll-btn'),

    // Custom Dropdown Elements
    dropdown: document.getElementById('algorithm-dropdown'),
    dropdownTrigger: document.getElementById('dropdown-trigger'),
    dropdownLabel: document.getElementById('dropdown-current-label'),
    dropdownMenu: document.getElementById('dropdown-menu'),
    dropdownOptions: document.querySelectorAll('.dropdown-option'),
    btnToggleTuning: document.getElementById('btn-toggle-tuning'),

    // Search Elements
    searchInput: document.getElementById('movie-search-input'),
    clearSearchBtn: document.getElementById('clear-search-btn'),
    searchActionBtn: document.getElementById('search-action-btn'),
    autocompleteDropdown: document.getElementById('autocomplete-dropdown'),
    
    // Recommendation Studio Panels
    panelHybrid: document.getElementById('panel-hybrid'),
    panelContent: document.getElementById('panel-content'),
    panelCollab: document.getElementById('panel-collaborative'),
    panelPop: document.getElementById('panel-popularity'),
    panelCompare: document.getElementById('panel-compare'),
    
    // Sliders
    sliderAlpha: document.getElementById('slider-alpha'),
    sliderBeta: document.getElementById('slider-beta'),
    sliderGamma: document.getElementById('slider-gamma'),
    valAlpha: document.getElementById('val-alpha'),
    valBeta: document.getElementById('val-beta'),
    valGamma: document.getElementById('val-gamma'),
    btnResetWeights: document.getElementById('btn-reset-weights'),
    
    // Results
    selectedMovieSection: document.getElementById('selected-movie-section'),
    selectedMovieCard: document.getElementById('selected-movie-card'),
    resultsCountBadge: document.getElementById('results-count-badge'),
    movieGrid: document.getElementById('movie-grid'),
    compareContainer: document.getElementById('compare-container'),
    compareContentList: document.getElementById('compare-content-list'),
    compareCollabList: document.getElementById('compare-collab-list'),
    compareHybridList: document.getElementById('compare-hybrid-list'),
    loadingState: document.getElementById('loading-state'),
    emptyState: document.getElementById('empty-state'),
    genreChipsContainer: document.getElementById('genre-chips-container'),
    
    // Modal
    movieModal: document.getElementById('movie-modal'),
    modalBody: document.getElementById('modal-body'),
    modalCloseBtn: document.getElementById('modal-close-btn'),
    brandHomeBtn: document.getElementById('brand-home-btn')
};

// Initialization
document.addEventListener('DOMContentLoaded', () => {
    initEventListeners();
    loadDiscoveryFeed();
    loadGenres();
});

function initEventListeners() {
    // Brand Home Button -> Go to Discovery View
    if (elements.brandHomeBtn) {
        elements.brandHomeBtn.addEventListener('click', () => {
            showDiscoveryView();
        });
    }

    // Back to Discovery Feed Button
    if (elements.btnBackToFeed) {
        elements.btnBackToFeed.addEventListener('click', () => {
            showDiscoveryView();
        });
    }

    // Carousel Left/Right Scroll Buttons
    elements.scrollButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            const targetId = btn.dataset.target;
            const carousel = document.getElementById(targetId);
            if (carousel) {
                const direction = btn.classList.contains('prev-btn') ? -1 : 1;
                carousel.scrollBy({ left: direction * 520, behavior: 'smooth' });
            }
        });
    });

    // Custom Dropdown Interactions
    if (elements.dropdownTrigger) {
        elements.dropdownTrigger.addEventListener('click', toggleDropdown);
    }

    if (elements.btnToggleTuning) {
        elements.btnToggleTuning.addEventListener('click', () => {
            const isVisible = elements.panelHybrid.style.display === 'block';
            elements.panelHybrid.style.display = isVisible ? 'none' : 'block';
            elements.btnToggleTuning.classList.toggle('active', !isVisible);
        });
    }

    elements.dropdownOptions.forEach(opt => {
        opt.addEventListener('click', () => {
            const mode = opt.dataset.value;
            selectDropdownMode(mode);
            closeDropdown();
        });
    });

    // Close Dropdown / Autocomplete on Outside Click
    document.addEventListener('click', (e) => {
        if (!e.target.closest('#algorithm-dropdown')) {
            closeDropdown();
        }
        if (!e.target.closest('.header-search-wrapper')) {
            elements.autocompleteDropdown.style.display = 'none';
        }
    });

    // Search Input Events
    elements.searchInput.addEventListener('input', handleSearchInput);
    elements.searchInput.addEventListener('keydown', handleSearchKeydown);

    elements.clearSearchBtn.addEventListener('click', () => {
        elements.searchInput.value = '';
        elements.clearSearchBtn.style.display = 'none';
        elements.autocompleteDropdown.style.display = 'none';
        elements.searchInput.focus();
    });

    elements.searchActionBtn.addEventListener('click', () => {
        const val = elements.searchInput.value.trim();
        if (val) {
            triggerMovieRecommendation(val);
        }
    });

    // Hybrid Sliders
    elements.sliderAlpha.addEventListener('input', handleSliderChange);
    elements.sliderBeta.addEventListener('input', handleSliderChange);
    elements.sliderGamma.addEventListener('input', handleSliderChange);

    elements.btnResetWeights.addEventListener('click', () => {
        elements.sliderAlpha.value = 50;
        elements.sliderBeta.value = 30;
        elements.sliderGamma.value = 20;
        updateSliderLabels();
        if (state.currentMode === 'hybrid' && state.currentView === 'recommendation') {
            loadRecommendations();
        }
    });

    // Modal Close
    elements.modalCloseBtn.addEventListener('click', closeModal);
    elements.movieModal.addEventListener('click', (e) => {
        if (e.target === elements.movieModal) {
            closeModal();
        }
    });
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            closeModal();
            closeDropdown();
        }
    });
}

// View Transitions
function showDiscoveryView() {
    state.currentView = 'discovery';
    elements.discoveryView.style.display = 'block';
    elements.recommendationView.style.display = 'none';
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function showRecommendationView() {
    state.currentView = 'recommendation';
    elements.discoveryView.style.display = 'none';
    elements.recommendationView.style.display = 'block';
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function triggerMovieRecommendation(title, id = null) {
    state.currentQueryTitle = title;
    state.currentQueryId = id;
    elements.searchInput.value = title;
    elements.clearSearchBtn.style.display = 'block';
    elements.autocompleteDropdown.style.display = 'none';

    showRecommendationView();
    loadRecommendations();
}

// Discovery Feed Loader
async function loadDiscoveryFeed() {
    try {
        // 1. Load Spotlight (Top-Rated Acclaimed Film)
        const resTop = await fetch('/api/recommend/popularity?genre=Top Rated&n=1');
        if (resTop.ok) {
            const data = await resTop.json();
            if (data.recommendations && data.recommendations.length > 0) {
                renderSpotlight(data.recommendations[0]);
            }
        }

        // 2. Load Feed Carousels in Parallel
        loadCarousel('/api/recommend/popularity?genre=Trending&n=12', elements.carouselTrending);
        loadCarousel('/api/recommend/popularity?genre=Top Rated&n=12', elements.carouselTopRated);
        loadCarousel('/api/recommend/popularity?genre=Science Fiction&n=12', elements.carouselScifi);
        loadCarousel('/api/recommend/popularity?genre=Action&n=12', elements.carouselAction);
        loadCarousel('/api/recommend/popularity?genre=Animation&n=12', elements.carouselAnimation);
    } catch (err) {
        console.error('Error loading discovery feed:', err);
    }
}

function renderSpotlight(movie) {
    const posterHtml = movie.poster_path 
        ? `<div class="spotlight-poster-wrap">
             <img class="spotlight-poster" src="${movie.poster_path}" alt="${escapeHtml(movie.title)}" onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';">
             <div class="card-poster-fallback spotlight-poster" style="display: none;">
                 ${getSvgFilmIcon()}
                 <span class="fallback-title">${escapeHtml(movie.title)}</span>
             </div>
           </div>`
        : `<div class="card-poster-fallback spotlight-poster">
             ${getSvgFilmIcon()}
             <span class="fallback-title">${escapeHtml(movie.title)}</span>
           </div>`;

    elements.spotlightSection.innerHTML = `
        <div class="spotlight-card">
            ${posterHtml}
            <div class="spotlight-details">
                <span class="spotlight-tag">Featured Spotlight</span>
                <h2 class="spotlight-title">${escapeHtml(movie.title)}</h2>
                <div class="spotlight-meta-row">
                    <span class="spotlight-rating">★ ${movie.vote_average.toFixed(1)}</span>
                    <span>${movie.release_year > 0 ? movie.release_year : ''}</span>
                    <span>${movie.director ? escapeHtml(movie.director) : ''}</span>
                </div>
                <div class="spotlight-genres">
                    ${movie.genres.slice(0, 3).map(g => `<span class="card-genre-pill">${escapeHtml(g)}</span>`).join('')}
                </div>
                <p class="spotlight-overview">${escapeHtml(movie.overview || 'No synopsis available.')}</p>
                <button class="spotlight-action-btn" id="btn-spotlight-recommend">
                    Recommend Similar Movies
                </button>
            </div>
        </div>
    `;

    document.getElementById('btn-spotlight-recommend').addEventListener('click', () => {
        triggerMovieRecommendation(movie.title, movie.id);
    });
}

async function loadCarousel(url, container) {
    if (!container) return;
    try {
        const res = await fetch(url);
        if (!res.ok) return;
        const data = await res.json();
        const movies = data.recommendations || [];

        container.innerHTML = '';
        movies.forEach(movie => {
            const card = document.createElement('div');
            card.className = 'carousel-card';
            card.tabIndex = 0;

            const posterHtml = movie.poster_path 
                ? `<img class="carousel-poster-img" src="${movie.poster_path}" alt="${escapeHtml(movie.title)}" loading="lazy" onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';">
                   <div class="card-poster-fallback" style="display: none;">
                       ${getSvgFilmIcon()}
                       <span class="fallback-title">${escapeHtml(movie.title)}</span>
                   </div>`
                : `<div class="card-poster-fallback">
                       ${getSvgFilmIcon()}
                       <span class="fallback-title">${escapeHtml(movie.title)}</span>
                   </div>`;

            card.innerHTML = `
                <div class="carousel-poster-wrap">
                    ${posterHtml}
                </div>
                <div class="carousel-details">
                    <div class="carousel-title" title="${escapeHtml(movie.title)}">${escapeHtml(movie.title)}</div>
                    <div class="carousel-meta">
                        <span>${movie.release_year > 0 ? movie.release_year : ''}</span>
                        <span class="carousel-rating">★ ${movie.vote_average.toFixed(1)}</span>
                    </div>
                </div>
            `;

            card.addEventListener('click', () => openModal(movie.id));
            card.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') openModal(movie.id);
            });

            container.appendChild(card);
        });
    } catch (err) {
        console.error('Failed to load carousel:', err);
    }
}

// Custom Dropdown Logic
function toggleDropdown(e) {
    e.stopPropagation();
    const isOpen = elements.dropdownMenu.style.display === 'block';
    if (isOpen) {
        closeDropdown();
    } else {
        openDropdown();
    }
}

function openDropdown() {
    elements.dropdownMenu.style.display = 'block';
    elements.dropdownTrigger.setAttribute('aria-expanded', 'true');
}

function closeDropdown() {
    if (elements.dropdownMenu) {
        elements.dropdownMenu.style.display = 'none';
        elements.dropdownTrigger.setAttribute('aria-expanded', 'false');
    }
}

function selectDropdownMode(mode) {
    state.currentMode = mode;

    elements.dropdownOptions.forEach(opt => {
        const isMatch = opt.dataset.value === mode;
        opt.classList.toggle('selected', isMatch);
        if (isMatch) {
            const nameEl = opt.querySelector('.opt-name');
            if (nameEl) elements.dropdownLabel.textContent = nameEl.textContent;
        }
    });

    elements.panelHybrid.style.display = 'none';
    elements.panelContent.style.display = 'none';
    elements.panelCollab.style.display = 'none';
    elements.panelPop.style.display = 'none';
    elements.panelCompare.style.display = 'none';

    if (elements.btnToggleTuning) {
        elements.btnToggleTuning.style.display = (mode === 'hybrid') ? 'inline-flex' : 'none';
        elements.btnToggleTuning.classList.remove('active');
    }

    if (mode === 'content') {
        elements.panelContent.style.display = 'block';
    } else if (mode === 'collaborative') {
        elements.panelCollab.style.display = 'block';
    } else if (mode === 'popularity') {
        elements.panelPop.style.display = 'block';
    } else if (mode === 'compare') {
        elements.panelCompare.style.display = 'block';
    }

    elements.selectedMovieSection.style.display = (mode === 'popularity') ? 'none' : 'block';

    if (state.currentView === 'recommendation') {
        loadRecommendations();
    }
}

// Search & Autocomplete
function handleSearchInput(e) {
    const val = e.target.value;
    elements.clearSearchBtn.style.display = val ? 'block' : 'none';

    clearTimeout(state.searchDebounceTimer);
    if (!val || val.trim().length < 2) {
        elements.autocompleteDropdown.style.display = 'none';
        return;
    }

    state.searchDebounceTimer = setTimeout(async () => {
        try {
            const res = await fetch(`/api/search?q=${encodeURIComponent(val.trim())}&limit=7`);
            if (res.ok) {
                const results = await res.json();
                renderAutocomplete(results);
            }
        } catch (err) {
            console.error('Search error:', err);
        }
    }, 180);
}

function renderAutocomplete(results) {
    if (!results || results.length === 0) {
        elements.autocompleteDropdown.style.display = 'none';
        return;
    }

    elements.autocompleteDropdown.innerHTML = '';
    results.forEach(item => {
        const div = document.createElement('div');
        div.className = 'autocomplete-item';
        div.tabIndex = 0;
        div.innerHTML = `
            <div class="ac-title-group">
                <span class="ac-title">${escapeHtml(item.title)}</span>
                <span class="ac-meta">${item.release_year > 0 ? item.release_year : 'N/A'} • ${item.genres.slice(0, 2).join(', ')}</span>
            </div>
            <span class="ac-badge">★ ${item.vote_average.toFixed(1)}</span>
        `;
        div.addEventListener('click', () => {
            triggerMovieRecommendation(item.title, item.id);
        });
        div.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                triggerMovieRecommendation(item.title, item.id);
            }
        });
        elements.autocompleteDropdown.appendChild(div);
    });

    elements.autocompleteDropdown.style.display = 'block';
}

function handleSearchKeydown(e) {
    if (e.key === 'Enter') {
        const val = elements.searchInput.value.trim();
        if (val) {
            triggerMovieRecommendation(val);
        }
    }
}

// Hybrid Sliders
function handleSliderChange() {
    updateSliderLabels();

    clearTimeout(state.sliderDebounceTimer);
    state.sliderDebounceTimer = setTimeout(() => {
        if (state.currentMode === 'hybrid' && state.currentView === 'recommendation') {
            loadRecommendations();
        }
    }, 200);
}

function updateSliderLabels() {
    const a = parseInt(elements.sliderAlpha.value, 10);
    const b = parseInt(elements.sliderBeta.value, 10);
    const g = parseInt(elements.sliderGamma.value, 10);

    state.hybridWeights.alpha = a / 100;
    state.hybridWeights.beta = b / 100;
    state.hybridWeights.gamma = g / 100;

    elements.valAlpha.textContent = `${a}%`;
    elements.valBeta.textContent = `${b}%`;
    elements.valGamma.textContent = `${g}%`;
}

// Recommendation Studio Fetching
async function loadGenres() {
    try {
        const res = await fetch('/api/genres');
        if (res.ok) {
            state.availableGenres = await res.json();
            renderGenreChips();
        }
    } catch (err) {
        console.error('Failed to load genres:', err);
    }
}

function renderGenreChips() {
    elements.genreChipsContainer.innerHTML = '';
    state.availableGenres.forEach(genre => {
        const chip = document.createElement('button');
        chip.className = `genre-chip ${genre === state.currentGenre ? 'active' : ''}`;
        chip.textContent = genre;
        chip.addEventListener('click', () => {
            state.currentGenre = genre;
            document.querySelectorAll('.genre-chip').forEach(c => c.classList.remove('active'));
            chip.classList.add('active');
            loadPopularityRecommendations();
        });
        elements.genreChipsContainer.appendChild(chip);
    });
}

async function loadRecommendations() {
    showLoading(true);
    elements.emptyState.style.display = 'none';

    try {
        if (state.currentMode === 'hybrid') {
            await loadHybridRecommendations();
        } else if (state.currentMode === 'content') {
            await loadContentRecommendations();
        } else if (state.currentMode === 'collaborative') {
            await loadCollaborativeRecommendations();
        } else if (state.currentMode === 'popularity') {
            await loadPopularityRecommendations();
        } else if (state.currentMode === 'compare') {
            await loadCompareRecommendations();
        }
    } catch (err) {
        console.error('Error loading recommendations:', err);
        showLoading(false);
        elements.emptyState.style.display = 'block';
    }
}

async function loadHybridRecommendations() {
    const { alpha, beta, gamma } = state.hybridWeights;
    const url = `/api/recommend/hybrid?title=${encodeURIComponent(state.currentQueryTitle)}&alpha=${alpha}&beta=${beta}&gamma=${gamma}&n=10`;
    const res = await fetch(url);
    
    if (!res.ok) throw new Error('API Error');
    const data = await res.json();

    renderQueryBanner(data.query_movie);
    renderGrid(data.recommendations, data.cold_start_fallback);
    showLoading(false);
}

async function loadContentRecommendations() {
    const url = `/api/recommend/content?title=${encodeURIComponent(state.currentQueryTitle)}&n=10`;
    const res = await fetch(url);
    
    if (!res.ok) throw new Error('API Error');
    const data = await res.json();

    renderQueryBanner(data.query_movie);
    renderGrid(data.recommendations);
    showLoading(false);
}

async function loadCollaborativeRecommendations() {
    const url = `/api/recommend/collaborative?title=${encodeURIComponent(state.currentQueryTitle)}&n=10`;
    const res = await fetch(url);
    
    if (!res.ok) throw new Error('API Error');
    const data = await res.json();

    renderQueryBanner(data.query_movie);
    renderGrid(data.recommendations, data.cold_start_fallback);
    showLoading(false);
}

async function loadPopularityRecommendations() {
    const url = `/api/recommend/popularity?genre=${encodeURIComponent(state.currentGenre)}&n=12`;
    const res = await fetch(url);
    
    if (!res.ok) throw new Error('API Error');
    const data = await res.json();

    elements.selectedMovieSection.style.display = 'none';
    renderGrid(data.recommendations);
    showLoading(false);
}

async function loadCompareRecommendations() {
    const url = `/api/recommend/compare?title=${encodeURIComponent(state.currentQueryTitle)}&n=5`;
    const res = await fetch(url);
    
    if (!res.ok) throw new Error('API Error');
    const data = await res.json();

    renderQueryBanner(data.query_movie);
    renderCompareLists(data);
    showLoading(false);
}

// Rendering Components
function renderQueryBanner(queryMovie) {
    if (!queryMovie) {
        elements.selectedMovieSection.style.display = 'none';
        return;
    }

    elements.selectedMovieSection.style.display = 'block';

    const posterHtml = queryMovie.poster_path 
        ? `<img class="selected-movie-poster" src="${queryMovie.poster_path}" alt="${escapeHtml(queryMovie.title)}" onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';">
           <div class="card-poster-fallback selected-movie-poster" style="display: none;">
               ${getSvgFilmIcon()}
           </div>`
        : `<div class="card-poster-fallback selected-movie-poster">
               ${getSvgFilmIcon()}
           </div>`;

    elements.selectedMovieCard.innerHTML = `
        ${posterHtml}
        <div class="selected-movie-details">
            <div class="selected-badge-row">
                <span class="query-tag">Selected Movie</span>
                <span class="selected-meta">${queryMovie.release_year > 0 ? queryMovie.release_year : ''} • ${queryMovie.genres.join(', ')}</span>
            </div>
            <div class="selected-title">${escapeHtml(queryMovie.title)}</div>
            <p class="selected-overview">${escapeHtml(queryMovie.overview || 'No synopsis available.')}</p>
        </div>
    `;
}

function renderGrid(recommendations, isColdStart = false) {
    elements.movieGrid.style.display = 'grid';
    elements.compareContainer.style.display = 'none';
    elements.movieGrid.innerHTML = '';

    if (!recommendations || recommendations.length === 0) {
        elements.emptyState.style.display = 'block';
        elements.resultsCountBadge.textContent = '0 recommendations';
        return;
    }

    elements.resultsCountBadge.textContent = `${recommendations.length} recommendations`;

    recommendations.forEach(movie => {
        const card = document.createElement('div');
        card.className = 'movie-card';
        card.tabIndex = 0;

        const posterSrc = movie.poster_path;
        const simScoreDisplay = movie.similarity_score !== null 
            ? `<div class="card-similarity-badge">${(movie.similarity_score * 100).toFixed(0)}% match</div>` 
            : '';

        card.innerHTML = `
            <div class="card-poster-wrapper">
                ${posterSrc 
                    ? `<img class="card-poster-img" src="${posterSrc}" alt="${escapeHtml(movie.title)}" loading="lazy" onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';">
                       <div class="card-poster-fallback" style="display: none;">
                           ${getSvgFilmIcon()}
                           <span class="fallback-title">${escapeHtml(movie.title)}</span>
                       </div>`
                    : `<div class="card-poster-fallback">
                           ${getSvgFilmIcon()}
                           <span class="fallback-title">${escapeHtml(movie.title)}</span>
                       </div>`
                }
                <div class="card-rating-badge">★ ${movie.vote_average.toFixed(1)}</div>
                ${simScoreDisplay}
            </div>
            <div class="card-content">
                <div class="card-title" title="${escapeHtml(movie.title)}">${escapeHtml(movie.title)}</div>
                <div class="card-meta-row">
                    <span>${movie.release_year > 0 ? movie.release_year : 'N/A'}</span>
                    <span>${movie.director ? escapeHtml(movie.director) : ''}</span>
                </div>
                <div class="card-genres">
                    ${movie.genres.slice(0, 3).map(g => `<span class="card-genre-pill">${escapeHtml(g)}</span>`).join('')}
                </div>
                <p class="card-overview">${escapeHtml(movie.overview || '')}</p>
            </div>
        `;

        card.addEventListener('click', () => openModal(movie.id));
        card.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') openModal(movie.id);
        });

        elements.movieGrid.appendChild(card);
    });
}

function renderCompareLists(data) {
    elements.movieGrid.style.display = 'none';
    elements.compareContainer.style.display = 'grid';
    elements.resultsCountBadge.textContent = 'Side-by-side comparison';

    renderMiniList(elements.compareContentList, data.content_recommendations);
    renderMiniList(elements.compareCollabList, data.collaborative_recommendations);
    renderMiniList(elements.compareHybridList, data.hybrid_recommendations);
}

function renderMiniList(container, list) {
    container.innerHTML = '';
    if (!list || list.length === 0) {
        container.innerHTML = '<p class="empty-desc">No recommendations generated.</p>';
        return;
    }

    list.forEach(m => {
        const item = document.createElement('div');
        item.className = 'compare-mini-card';
        const posterSrc = m.poster_path;

        item.innerHTML = `
            ${posterSrc 
                ? `<img class="mini-poster" src="${posterSrc}" alt="${escapeHtml(m.title)}" onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';">
                   <div class="card-poster-fallback mini-poster" style="display: none;">
                       ${getSvgFilmIcon()}
                   </div>`
                : `<div class="card-poster-fallback mini-poster">
                       ${getSvgFilmIcon()}
                   </div>`
            }
            <div class="mini-details">
                <div class="mini-title">${escapeHtml(m.title)}</div>
                <div class="mini-meta">${m.release_year > 0 ? m.release_year : ''} • ★ ${m.vote_average.toFixed(1)}</div>
                <div class="mini-score">${m.similarity_score ? (m.similarity_score * 100).toFixed(0) + '% match' : ''}</div>
            </div>
        `;

        item.addEventListener('click', () => openModal(m.id));
        container.appendChild(item);
    });
}

// Modal
async function openModal(movieId) {
    try {
        const res = await fetch(`/api/movie/${movieId}`);
        if (!res.ok) return;
        const movie = await res.json();

        const posterHtml = movie.poster_path 
            ? `<img class="modal-poster" src="${movie.poster_path}" alt="${escapeHtml(movie.title)}" onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';">
               <div class="card-poster-fallback modal-poster" style="display: none;">
                   ${getSvgFilmIcon()}
                   <span class="fallback-title">${escapeHtml(movie.title)}</span>
               </div>`
            : `<div class="card-poster-fallback modal-poster">
                   ${getSvgFilmIcon()}
                   <span class="fallback-title">${escapeHtml(movie.title)}</span>
               </div>`;

        elements.modalBody.innerHTML = `
            <div class="modal-layout">
                ${posterHtml}
                <div class="modal-details">
                    <div class="modal-title">${escapeHtml(movie.title)}</div>
                    ${movie.tagline ? `<div class="modal-tagline">"${escapeHtml(movie.tagline)}"</div>` : ''}
                    
                    <div class="modal-metrics-bar">
                        <div class="modal-metric">
                            <span class="metric-val">★ ${movie.vote_average.toFixed(1)}</span>
                            <span class="metric-lbl">${movie.vote_count.toLocaleString()} votes</span>
                        </div>
                        <div class="modal-metric">
                            <span class="metric-val">${movie.release_year > 0 ? movie.release_year : 'N/A'}</span>
                            <span class="metric-lbl">Year</span>
                        </div>
                        <div class="modal-metric">
                            <span class="metric-val">${movie.runtime > 0 ? movie.runtime + ' min' : 'N/A'}</span>
                            <span class="metric-lbl">Runtime</span>
                        </div>
                    </div>

                    <div class="card-genres" style="margin-bottom: 0.75rem;">
                        ${movie.genres.map(g => `<span class="card-genre-pill">${escapeHtml(g)}</span>`).join('')}
                    </div>

                    <div class="modal-section-title">Overview</div>
                    <p class="modal-overview-text">${escapeHtml(movie.overview || 'No overview available.')}</p>

                    <div class="modal-credits">
                        <div>
                            <div class="modal-section-title">Director</div>
                            <div class="modal-credit-name">${escapeHtml(movie.director || 'Unknown')}</div>
                        </div>
                        <div>
                            <div class="modal-section-title">Top Cast</div>
                            <div class="modal-credit-name">${movie.top_cast && movie.top_cast.length ? escapeHtml(movie.top_cast.join(', ')) : 'N/A'}</div>
                        </div>
                    </div>

                    <button class="modal-recommend-btn" id="modal-explore-btn">
                        Find Similar Movies
                    </button>
                </div>
            </div>
        `;

        document.getElementById('modal-explore-btn').addEventListener('click', () => {
            closeModal();
            triggerMovieRecommendation(movie.title, movie.id);
        });

        elements.movieModal.style.display = 'flex';
        document.body.style.overflow = 'hidden';
    } catch (err) {
        console.error('Modal error:', err);
    }
}

function closeModal() {
    elements.movieModal.style.display = 'none';
    document.body.style.overflow = 'auto';
}

// Helpers & SVG Fallbacks
function showLoading(isLoading) {
    elements.loadingState.style.display = isLoading ? 'block' : 'none';
    if (isLoading) {
        elements.movieGrid.style.display = 'none';
        elements.compareContainer.style.display = 'none';
    }
}

function escapeHtml(str) {
    if (!str) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

function getSvgFilmIcon() {
    return `
        <svg class="fallback-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
            <rect x="2" y="2" width="20" height="20" rx="2.18" ry="2.18"></rect>
            <line x1="7" y1="2" x2="7" y2="22"></line>
            <line x1="17" y1="2" x2="17" y2="22"></line>
            <line x1="2" y1="12" x2="22" y2="12"></line>
            <line x1="2" y1="7" x2="7" y2="7"></line>
            <line x1="2" y1="17" x2="7" y2="17"></line>
            <line x1="17" y1="17" x2="22" y2="17"></line>
            <line x1="17" y1="7" x2="22" y2="7"></line>
        </svg>
    `;
}

function getFallbackPosterSvg(title, customClass = '') {
    return `
        <div class="card-poster-fallback ${customClass}">
            ${getSvgFilmIcon()}
            <span class="fallback-title">${escapeHtml(title)}</span>
        </div>
    `;
}
