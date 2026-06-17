/* -------------------------------------------------------------
 * BigQuery Release Pulse - Frontend Logic (Vanilla JS)
 * Handles dynamic API fetching, client-side filtering, state loading & search.
 * ------------------------------------------------------------- */

document.addEventListener('DOMContentLoaded', () => {
    // DOM Elements
    const elements = {
        refreshBtn: document.getElementById('refresh-btn'),
        refreshIcon: document.getElementById('refresh-icon'),
        searchInput: document.getElementById('search-input'),
        skeletonLoader: document.getElementById('skeleton-loader'),
        errorContainer: document.getElementById('error-container'),
        errorText: document.getElementById('error-text'),
        errorRetryBtn: document.getElementById('error-retry-btn'),
        noResults: document.getElementById('no-results'),
        releaseNotesContainer: document.getElementById('release-notes-container'),
        clearFiltersBtn: document.getElementById('clear-filters-btn'),
        feedTitle: document.getElementById('feed-title'),
        feedLastUpdated: document.getElementById('feed-last-updated'),
        
        // Stats
        statTotal: document.getElementById('stat-total'),
        statFeature: document.getElementById('stat-feature'),
        statAnnouncement: document.getElementById('stat-announcement'),
        statIssue: document.getElementById('stat-issue'),
        
        // Buttons
        filterButtons: document.querySelectorAll('.filter-btn'),
        statCards: document.querySelectorAll('.stat-card')
    };

    // Application State
    let state = {
        title: 'BigQuery - Release notes',
        entries: [],
        currentFilter: 'all',
        searchQuery: ''
    };

    // Initialize application
    async function init() {
        setupEventListeners();
        await fetchReleaseNotes();
    }

    // Bind all Event Listeners
    function setupEventListeners() {
        // Sync Button
        elements.refreshBtn.addEventListener('click', () => syncFeed());
        
        // Retry Sync Button
        elements.errorRetryBtn.addEventListener('click', () => syncFeed());

        // Search input field with debounce
        let searchDebounceTimeout;
        elements.searchInput.addEventListener('input', (e) => {
            clearTimeout(searchDebounceTimeout);
            searchDebounceTimeout = setTimeout(() => {
                state.searchQuery = e.target.value.toLowerCase().trim();
                render();
            }, 150);
        });

        // Category Filter Buttons
        elements.filterButtons.forEach(btn => {
            btn.addEventListener('click', () => {
                const filter = btn.dataset.filter;
                setActiveFilter(filter);
            });
        });

        // Sidebar stats cards behave as filters
        elements.statCards.forEach(card => {
            card.addEventListener('click', () => {
                const filter = card.dataset.filter;
                setActiveFilter(filter);
            });
        });

        // Clear Filters Reset Button
        elements.clearFiltersBtn.addEventListener('click', resetFilters);
    }

    // Set active category filter
    function setActiveFilter(filter) {
        state.currentFilter = filter;
        
        // Update filter buttons active class
        elements.filterButtons.forEach(btn => {
            if (btn.dataset.filter === filter) {
                btn.classList.add('active');
            } else {
                btn.classList.remove('active');
            }
        });

        // Render with new filters
        render();
    }

    // Reset filters and search
    function resetFilters() {
        elements.searchInput.value = '';
        state.searchQuery = '';
        setActiveFilter('all');
    }

    // Add visual loading state & call API
    async function syncFeed() {
        elements.refreshIcon.classList.add('spin');
        elements.refreshBtn.disabled = true;
        
        await fetchReleaseNotes();
        
        elements.refreshIcon.classList.remove('spin');
        elements.refreshBtn.disabled = false;
    }

    // Fetch feed from Flask endpoint
    async function fetchReleaseNotes() {
        showLoader();
        
        try {
            const response = await fetch('/api/release-notes');
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            
            const data = await response.json();
            
            if (data.status === 'success') {
                state.title = data.title;
                state.entries = data.entries;
                
                // Update header title and last sync stamp
                elements.feedTitle.textContent = state.title;
                const now = new Date();
                elements.feedLastUpdated.textContent = `Last synchronized: Today at ${now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
                
                // Compute statistics
                updateStatistics();
                
                // Hide loader and show content
                hideLoader();
                render();
            } else {
                throw new Error(data.message || 'Unknown error occurred while parsing release notes feed.');
            }
        } catch (error) {
            console.error('Failed to sync release notes:', error);
            showError(error.message);
        }
    }

    // Count and update statistics
    function updateStatistics() {
        let counts = {
            total: 0,
            feature: 0,
            announcement: 0,
            issue: 0
        };

        state.entries.forEach(entry => {
            entry.items.forEach(item => {
                counts.total++;
                const itemType = item.type.toLowerCase();
                
                if (itemType.includes('feature')) counts.feature++;
                else if (itemType.includes('announcement')) counts.announcement++;
                else if (itemType.includes('issue') || itemType.includes('fix')) counts.issue++;
            });
        });

        // Update dashboard values
        elements.statTotal.textContent = counts.total;
        elements.statFeature.textContent = counts.feature;
        elements.statAnnouncement.textContent = counts.announcement;
        elements.statIssue.textContent = counts.issue;
    }

    // Show loaders/states
    function showLoader() {
        elements.skeletonLoader.classList.remove('hidden');
        elements.releaseNotesContainer.classList.add('hidden');
        elements.errorContainer.classList.add('hidden');
        elements.noResults.classList.add('hidden');
    }

    function hideLoader() {
        elements.skeletonLoader.classList.add('hidden');
    }

    function showError(message) {
        hideLoader();
        elements.releaseNotesContainer.classList.add('hidden');
        elements.noResults.classList.add('hidden');
        
        elements.errorText.textContent = message;
        elements.errorContainer.classList.remove('hidden');
    }

    // Filter, search and render notes
    function render() {
        const query = state.searchQuery;
        const filter = state.currentFilter;
        
        const container = elements.releaseNotesContainer;
        container.innerHTML = '';

        let visibleNotesCount = 0;

        state.entries.forEach(entry => {
            // Filter individual items within this entry
            const matchingItems = entry.items.filter(item => {
                const itemType = item.type.toLowerCase();
                
                // 1. Category Filter Check
                let categoryMatches = false;
                if (filter === 'all') {
                    categoryMatches = true;
                } else if (filter === 'feature' && itemType.includes('feature')) {
                    categoryMatches = true;
                } else if (filter === 'announcement' && itemType.includes('announcement')) {
                    categoryMatches = true;
                } else if (filter === 'issue' && (itemType.includes('issue') || itemType.includes('fix'))) {
                    categoryMatches = true;
                } else if (filter === 'deprecated' && itemType.includes('deprecated')) {
                    categoryMatches = true;
                }

                if (!categoryMatches) return false;

                // 2. Search Query Check
                if (!query) return true;

                const inType = itemType.includes(query);
                const inDesc = item.description.toLowerCase().includes(query);
                const inDate = entry.date.toLowerCase().includes(query);
                
                return inType || inDesc || inDate;
            });

            if (matchingItems.length > 0) {
                visibleNotesCount += matchingItems.length;

                // Create the date group container
                const dateGroup = document.createElement('div');
                dateGroup.className = 'date-group';

                // Add Date Heading
                const heading = document.createElement('h3');
                heading.className = 'date-heading';
                heading.innerHTML = `<i class="fa-regular fa-calendar"></i> ${entry.date}`;
                dateGroup.appendChild(heading);

                // Add Notes under this date
                matchingItems.forEach(item => {
                    const card = createCard(entry, item, query);
                    dateGroup.appendChild(card);
                });

                container.appendChild(dateGroup);
            }
        });

        // Handle empty state fallback
        if (visibleNotesCount === 0) {
            elements.noResults.classList.remove('hidden');
            container.classList.add('hidden');
        } else {
            elements.noResults.classList.add('hidden');
            container.classList.remove('hidden');
        }
    }

    // Generate HTML for card and apply highlights if search matches
    function createCard(entry, item, searchQuery) {
        const card = document.createElement('article');
        card.className = 'note-card';

        // Tag and Link elements
        const cardHeader = document.createElement('div');
        cardHeader.className = 'card-header';

        const tagClass = getTagStyle(item.type);
        const tag = document.createElement('span');
        tag.className = `type-tag ${tagClass}`;
        tag.innerHTML = getTagIcon(item.type) + ` ` + item.type;
        cardHeader.appendChild(tag);

        if (entry.link) {
            const link = document.createElement('a');
            link.href = entry.link;
            link.target = '_blank';
            link.className = 'note-link';
            link.innerHTML = `<span>Docs</span> <i class="fa-solid fa-arrow-up-right-from-square"></i>`;
            cardHeader.appendChild(link);
        }

        card.appendChild(cardHeader);

        // Body Content Element
        const cardBody = document.createElement('div');
        cardBody.className = 'note-body';

        let description = item.description;
        
        // Highlight search queries if matches exist
        if (searchQuery) {
            description = highlightText(description, searchQuery);
        }

        cardBody.innerHTML = description;
        card.appendChild(cardBody);

        return card;
    }

    // Map release note category to style class
    function getTagStyle(type) {
        const itemType = type.toLowerCase();
        if (itemType.includes('feature')) return 'tag-feature';
        if (itemType.includes('announcement')) return 'tag-announcement';
        if (itemType.includes('issue') || itemType.includes('fix')) return 'tag-issue';
        if (itemType.includes('deprecated')) return 'tag-deprecated';
        return 'tag-general';
    }

    // Map tag style to relevant icon
    function getTagIcon(type) {
        const itemType = type.toLowerCase();
        if (itemType.includes('feature')) return '<i class="fa-solid fa-wand-magic-sparkles"></i>';
        if (itemType.includes('announcement')) return '<i class="fa-solid fa-bullhorn"></i>';
        if (itemType.includes('issue') || itemType.includes('fix')) return '<i class="fa-solid fa-triangle-exclamation"></i>';
        if (itemType.includes('deprecated')) return '<i class="fa-solid fa-ban"></i>';
        return '<i class="fa-solid fa-circle-info"></i>';
    }

    // Highlight query matches in description safely without breaking HTML tags
    function highlightText(htmlText, query) {
        // Simple regex replace that avoids replacing inside HTML tags attributes
        // Let's create a regular expression to match the query, but only outside of tags.
        // This is safe since the description contains basic paragraph text.
        // We find strings outside of HTML tag brackets <...>
        const regex = new RegExp(`(${escapeRegExp(query)})`, 'gi');
        
        // Split by HTML tags to isolate text content from tags
        const parts = htmlText.split(/(<[^>]+>)/);
        const highlightedParts = parts.map(part => {
            if (part.startsWith('<') && part.endsWith('>')) {
                return part; // do not highlight inside tags
            }
            return part.replace(regex, '<span class="highlight">$1</span>');
        });
        
        return highlightedParts.join('');
    }

    // Helper to escape regex special characters
    function escapeRegExp(string) {
        return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }

    // Run app on load
    init();
});
