document.addEventListener('DOMContentLoaded', () => {
    // 1. Khởi tạo kéo thả cho thẻ Hub học viên
    initDragDrop('.hub-grid', '.hub-card', 'hubCardOrder');

    // 2. Khởi tạo kéo thả cho thẻ Menu trang Quản trị
    initDragDrop('.admin-menu-grid', '.admin-menu-card', 'adminMenuCardOrder');
});

function initDragDrop(gridSelector, cardSelector, storageKey) {
    const grid = document.querySelector(gridSelector);
    if (!grid) return;

    let draggedItem = null;

    // Load saved order
    const savedOrder = localStorage.getItem(storageKey);
    if (savedOrder) {
        const orderIds = JSON.parse(savedOrder);
        const cards = Array.from(grid.querySelectorAll(cardSelector));
        const cardMap = {};
        cards.forEach(card => {
            if (card.id) cardMap[card.id] = card;
        });
        
        orderIds.forEach(id => {
            if (cardMap[id]) {
                grid.appendChild(cardMap[id]);
            }
        });
    }

    const cards = grid.querySelectorAll(cardSelector);
    cards.forEach(card => {
        // Gán khả năng kéo thả
        card.setAttribute('draggable', 'true');
        card.style.cursor = 'grab';
        card.style.position = 'relative';
        
        // Thêm grab handle indicator nếu chưa có
        if (!card.querySelector('.drag-handle')) {
            const dragHandle = document.createElement('div');
            dragHandle.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="color: var(--gov-border); opacity: 0.7;"><circle cx="9" cy="12" r="1"></circle><circle cx="9" cy="5" r="1"></circle><circle cx="9" cy="19" r="1"></circle><circle cx="15" cy="12" r="1"></circle><circle cx="15" cy="5" r="1"></circle><circle cx="15" cy="19" r="1"></circle></svg>`;
            dragHandle.style.cssText = 'position: absolute; top: 12px; right: 12px; cursor: grab; pointer-events: none; z-index: 10;';
            dragHandle.className = 'drag-handle';
            card.appendChild(dragHandle);
        }

        card.addEventListener('dragstart', function(e) {
            draggedItem = this;
            this.style.opacity = '0.5';
            e.dataTransfer.effectAllowed = 'move';
        });

        card.addEventListener('dragend', function(e) {
            this.style.opacity = '1';
            draggedItem = null;
            saveOrder();
        });

        card.addEventListener('dragover', function(e) {
            e.preventDefault();
            e.dataTransfer.dropEffect = 'move';
            
            if (draggedItem === this) return;
            
            const bounding = this.getBoundingClientRect();
            const offset = bounding.y + (bounding.height / 2);
            const offsetX = bounding.x + (bounding.width / 2);
            
            if (e.clientY > offset || (Math.abs(e.clientY - offset) < bounding.height/2 && e.clientX > offsetX)) {
                this.after(draggedItem);
            } else {
                this.before(draggedItem);
            }
        });
    });

    function saveOrder() {
        const currentCards = grid.querySelectorAll(cardSelector);
        const order = Array.from(currentCards)
            .map(card => card.id)
            .filter(id => !!id); // Chỉ lưu các phần tử có ID hợp lệ
        localStorage.setItem(storageKey, JSON.stringify(order));
    }
}
