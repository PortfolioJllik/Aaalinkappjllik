document.addEventListener('DOMContentLoaded', () => {

    // --- SÉLECTION DES ÉLÉMENTS DU DOM ---
    const itemsGrid = document.getElementById('items-grid');
    const addLinkModal = document.getElementById('add-link-modal');
    const closeModalBtn = document.querySelector('.close-modal-btn');
    const addLinkForm = document.getElementById('add-link-form');
    const addLinkBtnMobile = document.querySelector('.add-link-btn-mobile');
    const addCategoryBtn = document.getElementById('add-category-btn');
    const searchInput = document.getElementById('search-input');
    const breadcrumbs = document.getElementById('breadcrumbs');
    const contextMenu = document.getElementById('context-menu');
    const azFilter = document.getElementById('az-filter');
    const categoryNav = document.getElementById('category-nav');
    const linkUrlInput = document.getElementById('link-url');
    const linkNameInput = document.getElementById('link-name');
    const linkDescInput = document.getElementById('link-desc');
    const linkIconInput = document.getElementById('link-icon');
    const iconPreview = document.getElementById('icon-preview');
    const loader = document.getElementById('loader');

    // --- ÉTAT DE L'APPLICATION ---
    let currentCategoryId = 'root'; // ID de la catégorie actuellement affichée
    let contextTargetId = null; // ID de l'élément ciblé par le menu contextuel
    let modalMode = 'add'; // 'add' ou 'edit'
    let itemToEditId = null; // ID de l'item en cours d'édition
    let activeLetterFilter = 'All'; // Filtre A-Z actif

    // --- STRUCTURE DE DONNÉES & PERSISTANCE ---
    let db = {};

    function setupInitialData() {
        const rootCatId = 'cat-root';
        const socialCatId = `cat-${Date.now()}`;
        const googleAppId = `app-${Date.now()}`;
        const githubAppId = `app-${Date.now() + 1}`;

        return {
            applications: {
                [googleAppId]: { id: googleAppId, name: 'Google', url: 'https://google.com', description: 'Moteur de recherche', icon: 'https://www.google.com/s2/favicons?domain=google.com&sz=64' },
                [githubAppId]: { id: githubAppId, name: 'GitHub', url: 'https://github.com', description: 'Plateforme de développement', icon: 'https://www.google.com/s2/favicons?domain=github.com&sz=64' }
            },
            categories: {
                'root': { id: 'root', name: 'Accueil', items: [googleAppId, socialCatId], parent: null },
                [socialCatId]: { id: socialCatId, name: 'Réseaux Sociaux', items: [githubAppId], parent: 'root' }
            }
        };
    }

    function saveData() {
        localStorage.setItem('linkManagerDB', JSON.stringify(db));
    }

    function loadData() {
        const savedDB = localStorage.getItem('linkManagerDB');
        if (savedDB) {
            db = JSON.parse(savedDB);
        } else {
            db = setupInitialData();
            saveData();
        }
        // S'assurer que la structure est correcte après chargement
        if (!db.applications || !db.categories) {
            db = setupInitialData();
            saveData();
        }
    }

    // --- AFFICHAGE (RENDU) DE L'INTERFACE ---

    function render() {
        // 1. Obtenir les éléments de base (de la recherche ou de la catégorie actuelle)
        let baseItems;
        const searchQuery = searchInput.value.toLowerCase().trim();
        if (searchQuery) {
            const allItems = [...Object.values(db.applications), ...Object.values(db.categories)];
            baseItems = allItems.filter(item => item.name.toLowerCase().includes(searchQuery));
            renderBreadcrumbs(true);
        } else {
            baseItems = db.categories[currentCategoryId]?.items.map(id => db.applications[id] || db.categories[id]).filter(Boolean) || [];
            renderBreadcrumbs();
        }

        // 2. Appliquer le filtre A-Z
        let filteredItems = baseItems;
        if (activeLetterFilter !== 'All') {
            filteredItems = baseItems.filter(item => {
                const firstChar = item.name.trim().charAt(0).toUpperCase();
                if (activeLetterFilter === '#') {
                    return !isNaN(parseInt(firstChar));
                }
                return firstChar === activeLetterFilter;
            });
        }

        // 3. Afficher les éléments filtrés
        itemsGrid.innerHTML = '';
        filteredItems.forEach(item => {
            const element = item.url ? createApplicationElement(item) : createCategoryElement(item);
            itemsGrid.appendChild(element);
        });

        // 4. Mettre à jour la navigation latérale
        renderSidebarNav();
    }

    function renderBreadcrumbs(isSearch = false) {
        breadcrumbs.innerHTML = '';
        if (isSearch) {
            const searchLabel = document.createElement('span');
            searchLabel.textContent = `Résultats de la recherche pour "${searchInput.value}"`;
            breadcrumbs.appendChild(searchLabel);
            return;
        }

        let path = [];
        let catId = currentCategoryId;

        while (catId && db.categories[catId]) {
            path.unshift(db.categories[catId]);
            catId = db.categories[catId].parent;
        }

        path.forEach((cat, index) => {
            const pathElement = document.createElement('span');
            pathElement.textContent = cat.name;
            if (index < path.length - 1) {
                pathElement.classList.add('path-link');
                pathElement.dataset.id = cat.id;
                pathElement.addEventListener('click', () => navigateToCategory(cat.id));
                breadcrumbs.appendChild(pathElement);
                const separator = document.createElement('span');
                separator.textContent = ' > ';
                breadcrumbs.appendChild(separator);
            } else {
                breadcrumbs.appendChild(pathElement);
            }
        });
    }

    function renderSidebarNav() {
        const buildCategoryTree = (parentId) => {
            const ul = document.createElement('ul');
            const children = Object.values(db.categories).filter(cat => cat.parent === parentId);

            children.forEach(cat => {
                const li = document.createElement('li');
                li.textContent = cat.name;
                li.dataset.id = cat.id;
                li.className = 'sidebar-nav-item';
                if (cat.id === currentCategoryId) {
                    li.classList.add('active');
                }
                li.addEventListener('click', (e) => {
                    e.stopPropagation();
                    navigateToCategory(cat.id);
                });

                const subCategories = Object.values(db.categories).filter(subCat => subCat.parent === cat.id);
                if (subCategories.length > 0) {
                    li.appendChild(buildCategoryTree(cat.id));
                }
                ul.appendChild(li);
            });
            return ul;
        };

        categoryNav.innerHTML = '';
        categoryNav.appendChild(buildCategoryTree('root'));
    }

    function createApplicationElement(app) {
        const item = document.createElement('div');
        item.className = 'item application';
        item.dataset.id = app.id;
        item.innerHTML = `
            <div class="item-icon-wrapper">
                <img src="${app.icon || 'placeholder_icon.png'}" alt="${app.name}" class="item-icon" onerror="this.onerror=null;this.src='https://via.placeholder.com/64?text=Error';">
            </div>
            <span class="item-name">${app.name}</span>
        `;
        item.addEventListener('click', () => window.open(app.url, '_blank'));
        return item;
    }

    function createCategoryElement(cat) {
        const item = document.createElement('div');
        item.className = 'item category';
        item.dataset.id = cat.id;

        // Logique pour l'aperçu des icônes
        const appIcons = cat.items
            .map(itemId => db.applications[itemId])
            .filter(app => app && app.icon) // Garde uniquement les apps qui ont une icône
            .slice(0, 4) // Prend les 4 premières
            .map(app => `<img src="${app.icon}" alt="" onerror="this.style.display='none'">`);

        let iconContent;
        if (appIcons.length > 0) {
            // Crée la grille d'aperçu
            iconContent = `<div class="category-icon-grid">${appIcons.join('')}</div>`;
        } else {
            // Icône de dossier par défaut si pas d'icônes d'apps
            iconContent = `<i class="fas fa-folder item-icon"></i>`;
        }

        item.innerHTML = `
            <div class="item-icon-wrapper">
                ${iconContent}
                <span class="item-count">${cat.items.length}</span>
            </div>
            <span class="item-name">${cat.name}</span>
        `;
        item.addEventListener('click', () => navigateToCategory(cat.id));
        return item;
    }

    // --- NAVIGATION ---
    function navigateToCategory(categoryId) {
        currentCategoryId = categoryId;
        render();
    }

    // --- GESTION DE LA FENÊTRE MODALE ---
    function showModal(mode = 'add', itemToEdit = null) {
        modalMode = mode;
        itemToEditId = itemToEdit ? itemToEdit.id : null;

        // Gérer la visibilité des champs en fonction du type d'élément (app vs category)
        const isApp = !itemToEdit || itemToEdit.hasOwnProperty('url');
        const appFields = [linkUrlInput, linkDescInput, linkIconInput, iconPreview.parentElement];
        appFields.forEach(field => {
            const label = field.previousElementSibling;
            if (label && label.tagName === 'LABEL') {
                label.style.display = isApp ? 'block' : 'none';
            }
            field.style.display = isApp ? (field.id === 'icon-preview' ? 'block' : 'flex') : 'none';
            if (field.id === 'icon-preview' && !isApp) iconPreview.style.display = 'none';
        });


        if (mode === 'edit' && itemToEdit) {
            addLinkModal.querySelector('h3').textContent = 'Modifier l\'élément';
            addLinkForm.querySelector('button[type="submit"]').textContent = 'Enregistrer';
            linkNameInput.value = itemToEdit.name;
            if (isApp) {
                linkUrlInput.value = itemToEdit.url;
                linkDescInput.value = itemToEdit.description || '';
                linkIconInput.value = itemToEdit.icon || '';
                if (itemToEdit.icon) {
                    iconPreview.src = itemToEdit.icon;
                    iconPreview.style.display = 'block';
                } else {
                    iconPreview.style.display = 'none';
                }
            }
        } else {
            addLinkModal.querySelector('h3').textContent = 'Ajouter une nouvelle application';
            addLinkForm.querySelector('button[type="submit"]').textContent = 'Ajouter';
        }
        addLinkModal.style.display = 'flex';
    }

    function hideModal() {
        addLinkModal.style.display = 'none';
        addLinkForm.reset();
        iconPreview.style.display = 'none';
        modalMode = 'add';
        itemToEditId = null;
    }

    // --- ACTIONS UTILISATEUR ---
    addCategoryBtn.addEventListener('click', () => {
        const categoryName = prompt("Entrez le nom de la nouvelle catégorie :");
        if (categoryName && categoryName.trim() !== '') {
            const newCatId = `cat-${Date.now()}`;
            db.categories[newCatId] = { id: newCatId, name: categoryName.trim(), items: [], parent: currentCategoryId };
            db.categories[currentCategoryId].items.push(newCatId);
            saveData();
            render();
        }
    });

    addLinkBtnMobile.addEventListener('click', (e) => { e.preventDefault(); showModal('add'); });
    closeModalBtn.addEventListener('click', hideModal);
    addLinkModal.addEventListener('click', (e) => { if (e.target === addLinkModal) hideModal(); });

    addLinkForm.addEventListener('submit', (e) => {
        e.preventDefault();
        if (modalMode === 'edit') {
            const item = db.applications[itemToEditId] || db.categories[itemToEditId];
            item.name = linkNameInput.value;
            if (item.hasOwnProperty('url')) { // C'est une application
                item.url = linkUrlInput.value;
                item.description = linkDescInput.value;
                item.icon = linkIconInput.value;
            }
        } else { // Mode ajout
            const newAppId = `app-${Date.now()}`;
            db.applications[newAppId] = { id: newAppId, name: linkNameInput.value, url: linkUrlInput.value, description: linkDescInput.value, icon: linkIconInput.value };
            db.categories[currentCategoryId].items.push(newAppId);
        }
        saveData();
        render();
        hideModal();
    });

    // --- RECHERCHE ---
    searchInput.addEventListener('input', (e) => {
        // La logique de recherche est maintenant dans render()
        // On réinitialise le filtre A-Z quand on commence une recherche
        if (activeLetterFilter !== 'All') {
            activeLetterFilter = 'All';
            document.querySelector('.az-filter button.active').classList.remove('active');
            document.querySelector('.az-filter button[data-filter="All"]').classList.add('active');
        }
        render();
    });

    // --- FILTRE A-Z ---
    function setupAzFilter() {
        const filters = ['All', ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split(''), '#'];
        filters.forEach(filter => {
            const button = document.createElement('button');
            button.textContent = filter;
            button.dataset.filter = filter;
            if (filter === 'All') button.classList.add('active');
            azFilter.appendChild(button);
        });

        azFilter.addEventListener('click', (e) => {
            if (e.target.tagName === 'BUTTON') {
                const filter = e.target.dataset.filter;
                activeLetterFilter = filter;

                // Met à jour la classe active
                azFilter.querySelector('.active').classList.remove('active');
                e.target.classList.add('active');

                // Efface la recherche pour éviter les conflits
                searchInput.value = '';

                render();
            }
        });
    }

    // --- MENU CONTEXTUEL ---
    function showContextMenu(x, y, targetId) {
        contextTargetId = targetId;
        const isApp = db.applications[targetId];
        document.getElementById('ctx-open').style.display = isApp ? 'flex' : 'none';

        // Positionne le menu en s'assurant qu'il ne sort pas de l'écran
        const menuWidth = contextMenu.offsetWidth;
        const menuHeight = contextMenu.offsetHeight;
        const screenWidth = window.innerWidth;
        const screenHeight = window.innerHeight;

        let left = x;
        let top = y;

        if (x + menuWidth > screenWidth) {
            left = screenWidth - menuWidth - 5;
        }
        if (y + menuHeight > screenHeight) {
            top = screenHeight - menuHeight - 5;
        }

        contextMenu.style.left = `${left}px`;
        contextMenu.style.top = `${top}px`;
        contextMenu.style.display = 'block';
    }

    function hideContextMenu() {
        contextMenu.style.display = 'none';
    }

    function deleteItem(itemId) {
        const item = db.applications[itemId] || db.categories[itemId];
        if (!item) return;

        // Si c'est une catégorie, supprimer récursivement son contenu
        if (item.items) {
            [...item.items].forEach(childId => deleteItem(childId));
        }

        // Trouver le parent et supprimer l'ID de l'item de sa liste `items`
        const parent = db.categories[item.parent];
        if (parent) {
            const index = parent.items.indexOf(itemId);
            if (index > -1) parent.items.splice(index, 1);
        }

        // Supprimer l'élément de la base de données principale
        if (db.applications[itemId]) delete db.applications[itemId];
        if (db.categories[itemId]) delete db.categories[itemId];
    }

    itemsGrid.addEventListener('contextmenu', (e) => {
        const targetItem = e.target.closest('.item');
        if (targetItem) {
            e.preventDefault();
            showContextMenu(e.clientX, e.clientY, targetItem.dataset.id);
        }
    });

    window.addEventListener('click', (e) => {
        if (!contextMenu.contains(e.target)) {
            hideContextMenu();
        }
    });
    window.addEventListener('scroll', hideContextMenu);
    window.addEventListener('resize', hideContextMenu);

    document.getElementById('ctx-open').addEventListener('click', () => {
        const item = db.applications[contextTargetId];
        if(item && item.url) window.open(item.url, '_blank');
        hideContextMenu();
    });

    document.getElementById('ctx-edit').addEventListener('click', () => {
        const item = db.applications[contextTargetId] || db.categories[contextTargetId];
        showModal('edit', item);
        hideContextMenu();
    });

    document.getElementById('ctx-delete').addEventListener('click', () => {
        hideContextMenu();
        // Timeout pour éviter que le clic ne se propage et ferme le confirm
        setTimeout(() => {
            if (confirm(`Êtes-vous sûr ? Ceci supprimera l'élément et tout son contenu de façon permanente.`)) {
                deleteItem(contextTargetId);
                saveData();
                render();
            }
        }, 50);
    });

    // --- DÉTECTION DU PRESSE-PAPIERS & RÉCUPÉRATION DES MÉTADONNÉES ---
    async function checkClipboard() {
        // Ne pas déclencher sur mobile où le focus change souvent
        if (window.innerWidth < 768) return;

        try {
            const text = await navigator.clipboard.readText();
            if (isValidHttpUrl(text) && (addLinkModal.style.display === 'none' || linkUrlInput.value !== text)) {
                showModal('add');
                linkUrlInput.value = text;
                fetchMetadata(text);
            }
        } catch (err) {
            // console.log('Permission de lecture du presse-papiers non accordée.');
        }
    }

    function isValidHttpUrl(string) {
        let url;
        try {
            url = new URL(string);
        } catch (_) {
            return false;
        }
        return url.protocol === "http:" || url.protocol === "https:";
    }

    async function fetchMetadata(url) {
        loader.style.display = 'block';
        iconPreview.style.display = 'none';
        ['link-name', 'link-desc', 'link-icon'].forEach(id => document.getElementById(id).value = '');

        const proxyUrl = `https://api.allorigins.win/get?url=${encodeURIComponent(url)}`;
        try {
            const response = await fetch(proxyUrl);
            if (!response.ok) throw new Error(`Erreur proxy: ${response.status}`);
            const data = await response.json();
            if (!data.contents) throw new Error('Contenu vide reçu du proxy.');

            const doc = new DOMParser().parseFromString(data.contents, 'text/html');

            const title = doc.querySelector('title')?.innerText.trim() || '';
            const description = doc.querySelector('meta[name="description"]')?.getAttribute('content')?.trim() || '';
            let icon = doc.querySelector('link[rel="shortcut icon"]')?.href || doc.querySelector('link[rel="icon"]')?.href;

            if (icon && !icon.startsWith('http')) {
                try { icon = new URL(icon, url).href; } catch { icon = ''; }
            }
            if (!icon) {
                icon = `https://www.google.com/s2/favicons?domain=${new URL(url).hostname}&sz=64`;
            }

            linkNameInput.value = title;
            linkDescInput.value = description;
            linkIconInput.value = icon;
            iconPreview.src = icon;
            iconPreview.style.display = 'block';
        } catch (error) {
            console.error('Erreur de métadonnées:', error);
            linkNameInput.value = new URL(url).hostname.replace('www.','');
            linkIconInput.value = `https://www.google.com/s2/favicons?domain=${new URL(url).hostname}&sz=64`;
            iconPreview.src = linkIconInput.value;
            iconPreview.style.display = 'block';
        } finally {
            loader.style.display = 'none';
        }
    }

    // --- INITIALISATION ---
    window.addEventListener('focus', checkClipboard);
    loadData();
    setupAzFilter();
    navigateToCategory('root');

});
