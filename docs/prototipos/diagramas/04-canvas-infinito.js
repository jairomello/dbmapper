(() => {
    const svg = document.querySelector('#canvas');
    const world = document.querySelector('#world');
    const ns = 'http://www.w3.org/2000/svg';
    const state = {
        objects: [
            {
                id: 'funcionario', type: 'rect', x: 35, y: 145, w: 250, h: 255,
                name: 'funcionario', subtitle: '5 colunas · 3 auto-relacionamentos',
                columns: [
                    { name: 'id', kind: 'PK' },
                    { name: 'nome', kind: '' },
                    { name: 'gestor_id', kind: 'FK → id' },
                    { name: 'mentor_id', kind: 'FK → id' },
                    { name: 'substituto_id', kind: 'FK → id' },
                ],
            },
            { id: 'l1', type: 'line', from: 'funcionario', to: 'funcionario', fromColumn: 'gestor_id', toColumn: 'id', label: 'gestor', loopIndex: 0 },
            { id: 'l2', type: 'line', from: 'funcionario', to: 'funcionario', fromColumn: 'mentor_id', toColumn: 'id', label: 'mentor', loopIndex: 1 },
            { id: 'l3', type: 'line', from: 'funcionario', to: 'funcionario', fromColumn: 'substituto_id', toColumn: 'id', label: 'substituto', loopIndex: 2 },
        ],
        selected: null, zoom: 1, panX: 0, panY: 0, action: null, connectMode: false,
        connectFirst: null, pendingSelfRelationship: null, nextId: 4,
    };
    const $ = (selector) => document.querySelector(selector);

    function make(tag, attrs = {}) {
        const node = document.createElementNS(ns, tag);
        for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
        return node;
    }
    function point(event) {
        const bounds = svg.getBoundingClientRect();
        return { x: (event.clientX - bounds.left - state.panX) / state.zoom, y: (event.clientY - bounds.top - state.panY) / state.zoom };
    }
    function objectById(id) { return state.objects.find((item) => item.id === id); }
    function applyTransform() {
        world.setAttribute('transform', `translate(${state.panX} ${state.panY}) scale(${state.zoom})`);
        document.querySelector('#grid').setAttribute('patternTransform', `translate(${state.panX} ${state.panY}) scale(${state.zoom})`);
        $('#zoomLabel').textContent = `${Math.round(state.zoom * 100)}%`;
    }
    function anchors(rect) {
        const positions = [.25, .5, .75];
        return [
            ...positions.map((position) => ({ x: rect.x + rect.w * position, y: rect.y, side: 'top', normalX: 0, normalY: -1 })),
            ...positions.map((position) => ({ x: rect.x + rect.w, y: rect.y + rect.h * position, side: 'right', normalX: 1, normalY: 0 })),
            ...positions.map((position) => ({ x: rect.x + rect.w * position, y: rect.y + rect.h, side: 'bottom', normalX: 0, normalY: 1 })),
            ...positions.map((position) => ({ x: rect.x, y: rect.y + rect.h * position, side: 'left', normalX: -1, normalY: 0 })),
        ];
    }
    function bestAnchorPair(from, to) {
        const centerFrom = { x: from.x + from.w / 2, y: from.y + from.h / 2 };
        const centerTo = { x: to.x + to.w / 2, y: to.y + to.h / 2 };
        let best = null;
        for (const a of anchors(from)) {
            for (const b of anchors(to)) {
                const dx = b.x - a.x, dy = b.y - a.y;
                const directionPenalty =
                    (dx * a.normalX + dy * a.normalY < 0 ? 180 : 0) +
                    (-dx * b.normalX - dy * b.normalY < 0 ? 180 : 0);
                const endpointOffset =
                    Math.abs(a.x - centerFrom.x) + Math.abs(a.y - centerFrom.y) +
                    Math.abs(b.x - centerTo.x) + Math.abs(b.y - centerTo.y);
                const score = Math.abs(dx) + Math.abs(dy) + directionPenalty + endpointOffset * .08;
                if (!best || score < best.score) best = { a, b, score };
            }
        }
        return best;
    }
    function connectionGeometry(line) {
        const from = objectById(line.from), to = objectById(line.to);
        if (!from || !to) return { d: '', handle: null };
        if (line.from === line.to) {
            const side = line.loopSide ?? chooseLoopSide(from);
            const rowY = (columnName) => {
                const index = Math.max(0, from.columns?.findIndex((column) => column.name === columnName) ?? 0);
                return from.y + 62 + 16 + index * 32;
            };
            const sourceY = rowY(line.fromColumn);
            const selfLines = state.objects
                .filter((item) => item.type === 'line' && item.from === from.id && item.to === from.id)
                .sort((a, b) => (from.columns?.findIndex((column) => column.name === a.fromColumn) ?? 0)
                    - (from.columns?.findIndex((column) => column.name === b.fromColumn) ?? 0));
            const routeRank = Math.max(0, selfLines.indexOf(line));
            // The innermost track returns lowest; each successive outer track
            // lands one step higher, keeping the arrowheads visibly nested.
            const targetY = rowY(line.toColumn) + (selfLines.length - 1 - routeRank) * 8;
            const laneOffset = 18 + routeRank * 14;
            const lane = (side === 'left' || side === 'right' ? line.bend : line.bendY)
                ?? (side === 'right' ? from.x + from.w + laneOffset
                    : side === 'left' ? from.x - laneOffset
                    : side === 'top' ? from.y - laneOffset : from.y + from.h + laneOffset);
            const sourceX = side === 'left' ? from.x : side === 'right' ? from.x + from.w : from.x + from.w / 2 - 18 - routeRank * 5;
            const targetX = side === 'left' || side === 'right' ? sourceX : from.x + from.w / 2 + 18 + routeRank * 5;
            const label = { text: line.label || line.fromColumn, x: lane, y: (sourceY + targetY) / 2 };
            if (side === 'left' || side === 'right') return {
                d: `M ${sourceX} ${sourceY} H ${lane} V ${targetY} H ${targetX}`,
                handle: { x: lane, y: (sourceY + targetY) / 2, axis: 'x' },
                arrow: { x: targetX + (side === 'left' ? -1 : 1), y: targetY, side },
                label: { ...label, x: lane + (side === 'left' ? -7 : 7) },
            };
            const sourceEdgeY = side === 'top' ? from.y : from.y + from.h;
            const targetEdgeY = sourceEdgeY;
            return {
                d: `M ${sourceX} ${sourceEdgeY} V ${lane} H ${targetX} V ${targetEdgeY}`,
                handle: { x: (sourceX + targetX) / 2, y: lane, axis: 'y' },
                arrow: { x: targetX, y: targetEdgeY + (side === 'top' ? -1 : 1), side },
                label: { x: (sourceX + targetX) / 2, y: lane - 7, text: line.label || line.fromColumn, horizontal: true },
            };
        }
        const { a, b } = bestAnchorPair(from, to);
        if (a.side === 'left' || a.side === 'right') {
            const bend = line.bend ?? (a.x + b.x) / 2;
            return {
                d: `M ${a.x} ${a.y} H ${bend} V ${b.y} H ${b.x}`,
                handle: { x: bend, y: (a.y + b.y) / 2, axis: 'x' },
            };
        }
        const bendY = line.bendY ?? (a.y + b.y) / 2;
        return {
            d: `M ${a.x} ${a.y} V ${bendY} H ${b.x} V ${b.y}`,
            handle: { x: (a.x + b.x) / 2, y: bendY, axis: 'y' },
        };
    }
    function chooseLoopSide(rect) {
        const candidates = ['right', 'left', 'top', 'bottom'];
        const others = state.objects.filter((item) => item.type === 'rect' && item.id !== rect.id);
        const clearance = (side) => {
            let nearest = Infinity, obstruction = 0;
            for (const other of others) {
                let gap;
                let overlaps;
                if (side === 'right' || side === 'left') {
                    gap = side === 'right' ? other.x - (rect.x + rect.w) : rect.x - (other.x + other.w);
                    overlaps = other.y < rect.y + rect.h + 24 && other.y + other.h > rect.y - 24;
                } else {
                    gap = side === 'bottom' ? other.y - (rect.y + rect.h) : rect.y - (other.y + other.h);
                    overlaps = other.x < rect.x + rect.w + 24 && other.x + other.w > rect.x - 24;
                }
                if (overlaps && gap >= 0) nearest = Math.min(nearest, gap);
                if (overlaps && gap < 54) obstruction += gap < 0 ? 1000 : 54 - gap;
            }
            return (Number.isFinite(nearest) ? nearest : 500) - obstruction;
        };
        return candidates.sort((a, b) => clearance(b) - clearance(a))[0];
    }
    function render() {
        world.replaceChildren();
        svg.classList.toggle('show-ports', state.action?.kind === 'move' || state.action?.kind === 'resize');
        for (const item of state.objects.filter((o) => o.type === 'line')) {
            const geometry = connectionGeometry(item);
            const path = geometry.d;
            const hit = make('path', { d: path, class: 'connection-hit', 'data-id': item.id });
            const visible = make('path', { d: path, class: `connection${state.selected === item.id ? ' selected' : ''}`, 'data-id': item.id });
            hit.addEventListener('pointerdown', (event) => { event.stopPropagation(); select(item.id); });
            visible.addEventListener('pointerdown', (event) => { event.stopPropagation(); select(item.id); });
            world.append(hit, visible);
            if (geometry.arrow) {
                const arrow = make('path', {
                    d: geometry.arrow.side === 'left'
                        ? `M ${geometry.arrow.x - 9} ${geometry.arrow.y - 4} L ${geometry.arrow.x} ${geometry.arrow.y} L ${geometry.arrow.x - 9} ${geometry.arrow.y + 4}`
                        : geometry.arrow.side === 'top'
                            ? `M ${geometry.arrow.x - 4} ${geometry.arrow.y - 9} L ${geometry.arrow.x} ${geometry.arrow.y} L ${geometry.arrow.x + 4} ${geometry.arrow.y - 9}`
                            : geometry.arrow.side === 'bottom'
                                ? `M ${geometry.arrow.x - 4} ${geometry.arrow.y + 9} L ${geometry.arrow.x} ${geometry.arrow.y} L ${geometry.arrow.x + 4} ${geometry.arrow.y + 9}`
                                : `M ${geometry.arrow.x + 9} ${geometry.arrow.y - 4} L ${geometry.arrow.x} ${geometry.arrow.y} L ${geometry.arrow.x + 9} ${geometry.arrow.y + 4}`,
                    class: 'self-relationship-arrow',
                });
                world.append(arrow);
            }
            if (geometry.label && item.label) {
                const label = make('text', {
                    x: geometry.label.x, y: geometry.label.y,
                    class: 'self-relationship-label',
                });
                if (!geometry.label.horizontal) label.setAttribute('transform', `rotate(-90 ${geometry.label.x} ${geometry.label.y})`);
                label.textContent = geometry.label.text;
                world.append(label);
            }
            if (state.selected === item.id) {
                const handle = make('rect', { x: geometry.handle.x - 5, y: geometry.handle.y - 5, width: 10, height: 10, class: 'line-handle', 'data-id': item.id });
                handle.addEventListener('pointerdown', (event) => startAction(event, { kind: 'bend', id: item.id, axis: geometry.handle.axis }));
                world.append(handle);
            }
        }
        for (const rect of state.objects.filter((o) => o.type === 'rect')) {
            const group = make('g', { 'data-id': rect.id });
            group.addEventListener('pointerdown', (event) => {
                if (event.target.closest('.port, .resize-handle')) return;
                if (state.connectMode) { event.stopPropagation(); connectTo(rect.id); return; }
                startAction(event, { kind: 'move', id: rect.id, x: point(event).x, y: point(event).y });
            });
            const box = make('rect', { x: rect.x, y: rect.y, width: rect.w, height: rect.h, rx: 11, class: `diagram-rect${state.selected === rect.id ? ' selected' : ''}`, 'data-id': rect.id });
            box.addEventListener('pointerdown', (event) => {
                if (state.connectMode) { event.stopPropagation(); connectTo(rect.id); return; }
                startAction(event, { kind: 'move', id: rect.id, x: point(event).x, y: point(event).y });
            });
            group.append(box);
            group.append(make('text', { x: rect.x + 17, y: rect.y + 29, class: 'diagram-title' }));
            group.lastChild.textContent = rect.name;
            group.append(make('text', { x: rect.x + 17, y: rect.y + 49, class: 'diagram-subtitle' }));
            group.lastChild.textContent = rect.subtitle;
            group.append(make('line', { x1: rect.x + 1, y1: rect.y + 62, x2: rect.x + rect.w - 1, y2: rect.y + 62, class: 'diagram-rule' }));
            if (rect.columns) {
                rect.columns.forEach((column, index) => {
                    const y = rect.y + 62 + 16 + index * 32;
                    const name = make('text', { x: rect.x + 17, y, class: 'column-name' });
                    name.textContent = column.name;
                    group.append(name);
                    if (column.kind) {
                        const kind = make('text', { x: rect.x + rect.w - 15, y, class: 'column-kind' });
                        kind.textContent = column.kind;
                        group.append(kind);
                    }
                });
            }
            for (const anchor of anchors(rect)) {
                const port = make('circle', { cx: anchor.x, cy: anchor.y, r: 5, class: 'port', 'data-id': rect.id });
                port.addEventListener('pointerdown', (event) => {
                    event.stopPropagation();
                    if (state.connectMode) connectTo(rect.id);
                    else select(rect.id);
                });
                group.append(port);
            }
            if (state.selected === rect.id) {
                for (const [x, y, cursor] of [[rect.x, rect.y, 'nwse-resize'], [rect.x + rect.w, rect.y, 'nesw-resize'], [rect.x, rect.y + rect.h, 'nesw-resize'], [rect.x + rect.w, rect.y + rect.h, 'nwse-resize']]) {
                    const handle = make('rect', { x: x - 5, y: y - 5, width: 10, height: 10, rx: 2, class: 'resize-handle', 'data-id': rect.id, style: `cursor:${cursor}` });
                    handle.addEventListener('pointerdown', (event) => startAction(event, { kind: 'resize', id: rect.id, cornerX: x, cornerY: y, startX: point(event).x, startY: point(event).y }));
                    group.append(handle);
                }
            }
            world.append(group);
        }
        updateSelectionUi();
        applyTransform();
    }
    function select(id) { state.selected = id; render(); }
    function updateSelectionUi() {
        const item = objectById(state.selected);
        $('#deleteItem').disabled = !item;
        $('#selectionStatus').textContent = !item ? 'Nenhum objeto selecionado' : item.type === 'rect' ? `Retângulo selecionado · ${item.name}` : 'Linha de conexão selecionada';
    }
    function startAction(event, action) {
        event.preventDefault(); event.stopPropagation();
        if (state.connectMode) { connectTo(action.id); return; }
        state.selected = action.id; state.action = action;
        svg.setPointerCapture(event.pointerId);
        svg.classList.add('is-panning');
        render();
    }
    function connectTo(id) {
        if (!state.connectFirst) {
            state.connectFirst = id;
            $('#selectionStatus').textContent = 'Agora selecione a tabela de destino da conexão';
            notify('Selecione o segundo retângulo para criar a conexão.');
            return;
        }
        const selfRelation = id === state.connectFirst;
        if (selfRelation) {
            const table = objectById(id);
            state.pendingSelfRelationship = { tableId: id };
            $('#selfRelationshipTableName').textContent = table.name;
            $('#foreignKeyName').value = '';
            $('#selfRelationshipDialog').showModal();
            $('#foreignKeyName').focus();
            return;
        }
        const sourceId = state.connectFirst;
        const targetId = id;
        state.objects.push({ id: `l${state.nextId++}`, type: 'line', from: sourceId, to: targetId });
        state.connectFirst = null;
        setConnectMode(false);
        render();
        notify('Linha de conexão criada.');
    }
    function createSelfRelationship(columnName) {
        const pending = state.pendingSelfRelationship;
        const table = pending && objectById(pending.tableId);
        if (!table) return;
        const loopIndex = state.objects.filter((item) => item.type === 'line' && item.from === table.id && item.to === table.id).length;
        table.columns ??= [];
        table.columns.push({ name: columnName, kind: 'FK → id' });
        table.h = Math.max(table.h, 62 + 16 + table.columns.length * 32 + 18);
        table.subtitle = `${table.columns.length} colunas · ${loopIndex + 1} auto-relacionamento${loopIndex ? 's' : ''}`;
        state.objects.push({
            id: `l${state.nextId++}`, type: 'line', from: table.id, to: table.id,
            fromColumn: columnName, toColumn: 'id', loopIndex, loopSide: chooseLoopSide(table), label: columnName,
        });
        state.pendingSelfRelationship = null;
        state.connectFirst = null;
        setConnectMode(false);
        render();
        notify(`Auto-relacionamento “${columnName}” criado.`);
    }
    function setConnectMode(enabled) {
        state.connectMode = enabled;
        state.connectFirst = null;
        $('#connectMode').classList.toggle('active', enabled);
        $('#connectMode').innerHTML = enabled ? '<span class="connect-icon">⌁</span> Cancelar conexão' : '<span class="connect-icon">⌁</span> Conectar';
        svg.classList.toggle('is-connecting', enabled);
        if (enabled) notify('Selecione o destino e depois a origem; use a mesma tabela para um auto-relacionamento.');
    }
    let toastTimer;
    function notify(message) {
        const toast = $('#toast');
        toast.textContent = message; toast.classList.add('visible');
        clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove('visible'), 2200);
    }
    function zoomAt(factor, cx = svg.clientWidth / 2, cy = svg.clientHeight / 2) {
        const oldZoom = state.zoom, nextZoom = Math.min(2.5, Math.max(.35, oldZoom * factor));
        state.panX = cx - (cx - state.panX) * nextZoom / oldZoom;
        state.panY = cy - (cy - state.panY) * nextZoom / oldZoom;
        state.zoom = nextZoom; applyTransform();
    }
    function deleteSelected() {
        const selected = objectById(state.selected);
        if (!selected) return;
        if (!window.confirm(`Excluir ${selected.type === 'rect' ? 'este retângulo' : 'esta conexão'}?`)) return;
        state.objects = state.objects.filter((item) => item.id !== selected.id && !(selected.type === 'rect' && item.type === 'line' && (item.from === selected.id || item.to === selected.id)));
        state.selected = null; render();
    }

    svg.addEventListener('pointerdown', (event) => {
        if (event.target.closest('.diagram-rect, .port, .resize-handle, .connection-hit, .connection, .line-handle')) return;
        if (state.connectMode) return;
        state.action = { kind: 'pan', clientX: event.clientX, clientY: event.clientY, panX: state.panX, panY: state.panY };
        svg.setPointerCapture(event.pointerId);
        svg.classList.add('is-panning');
    });
    svg.addEventListener('pointermove', (event) => {
        if (!state.action) return;
        const action = state.action;
        if (action.kind === 'pan') {
            state.panX = action.panX + event.clientX - action.clientX;
            state.panY = action.panY + event.clientY - action.clientY;
            applyTransform(); return;
        }
        const p = point(event), item = objectById(action.id);
        if (!item) return;
        if (action.kind === 'move') {
            item.x += p.x - action.x; item.y += p.y - action.y; action.x = p.x; action.y = p.y;
            state.objects.filter((object) => object.type === 'line').forEach((line) => { delete line.bend; delete line.bendY; });
        } else if (action.kind === 'resize') {
            const dx = p.x - action.startX, dy = p.y - action.startY;
            const left = action.cornerX < item.x + item.w / 2, top = action.cornerY < item.y + item.h / 2;
            if (left) { item.x += dx; item.w -= dx; } else item.w += dx;
            if (top) { item.y += dy; item.h -= dy; } else item.h += dy;
            item.w = Math.max(130, item.w); item.h = Math.max(100, item.h);
            action.startX = p.x; action.startY = p.y; action.cornerX = left ? item.x : item.x + item.w; action.cornerY = top ? item.y : item.y + item.h;
            state.objects.filter((object) => object.type === 'line').forEach((line) => { delete line.bend; delete line.bendY; });
        } else if (action.kind === 'bend') {
            if (action.axis === 'x') item.bend = p.x;
            else item.bendY = p.y;
        }
        render();
    });
    function finishAction() {
        state.action = null;
        svg.classList.remove('is-panning');
        render();
    }
    svg.addEventListener('pointerup', finishAction);
    svg.addEventListener('pointercancel', finishAction);
    svg.addEventListener('click', (event) => {
        if (event.target === svg || event.target.id === 'canvas-bg') {
            if (state.action?.kind === 'pan') return;
            state.selected = null; render();
        }
    });
    svg.addEventListener('wheel', (event) => {
        event.preventDefault();
        if (event.ctrlKey) {
            const bounds = svg.getBoundingClientRect();
            zoomAt(event.deltaY < 0 ? 1.08 : 1 / 1.08, event.clientX - bounds.left, event.clientY - bounds.top);
        } else if (event.shiftKey) state.panX -= event.deltaY || event.deltaX;
        else { state.panY -= event.deltaY; state.panX -= event.deltaX; }
        applyTransform();
    }, { passive: false });
    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') {
            state.selected = null; setConnectMode(false); render();
        } else if (event.key === 'Delete' || event.key === 'Backspace') {
            if (!['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) deleteSelected();
        }
    });
    $('#addRectangle').addEventListener('click', () => {
        const center = point({ clientX: svg.getBoundingClientRect().left + svg.clientWidth / 2, clientY: svg.getBoundingClientRect().top + svg.clientHeight / 2 });
        const rect = { id: `r${state.nextId++}`, type: 'rect', x: center.x - 105, y: center.y - 67, w: 210, h: 135, name: 'Novo objeto', subtitle: 'Clique para editar' };
        state.objects.push(rect); state.selected = rect.id; render(); notify('Retângulo adicionado ao canvas.');
    });
    $('#connectMode').addEventListener('click', () => setConnectMode(!state.connectMode));
    $('#selfRelationshipForm').addEventListener('submit', (event) => {
        event.preventDefault();
        const input = $('#foreignKeyName');
        const columnName = input.value.trim();
        const table = state.pendingSelfRelationship && objectById(state.pendingSelfRelationship.tableId);
        if (!table || !columnName) { input.reportValidity(); return; }
        if (table.columns?.some((column) => column.name.toLowerCase() === columnName.toLowerCase())) {
            input.setCustomValidity('Essa coluna já existe na tabela.');
            input.reportValidity();
            input.setCustomValidity('');
            return;
        }
        $('#selfRelationshipDialog').close();
        createSelfRelationship(columnName);
    });
    $('#foreignKeyName').addEventListener('input', (event) => event.currentTarget.setCustomValidity(''));
    $('#cancelSelfRelationship').addEventListener('click', () => $('#selfRelationshipDialog').close());
    $('#selfRelationshipDialog').addEventListener('close', () => {
        if (!state.pendingSelfRelationship) return;
        state.pendingSelfRelationship = null;
        state.connectFirst = null;
        setConnectMode(false);
        render();
    });
    $('#deleteItem').addEventListener('click', deleteSelected);
    $('#zoomOut').addEventListener('click', () => zoomAt(1 / 1.15));
    $('#zoomIn').addEventListener('click', () => zoomAt(1.15));
    $('#fitCanvas').addEventListener('click', () => { state.zoom = 1; state.panX = 0; state.panY = 0; applyTransform(); });
    $('#dismissHint').addEventListener('click', () => $('.hint-card').remove());
    render();
})();
