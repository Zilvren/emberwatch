// Only the isolated save-off build installs this director hook. Every hit and storage update uses the game.
(() => {
    const q = new URLSearchParams(location.search),
        cfg = window.defeatReview;
    if (!cfg || q.get('save') !== 'off') return;
    const mode = q.get('mode');
    function prepare(d, g) {
        const m = g.extractionMap,
            node = cfg.node,
            edge = m.map.edges.find((e) => e.from === node || e.to === node);
        m.currentNodeId = edge.from === node ? edge.to : edge.from;
        m.revealedSectors = m.map.sectors.map((s) => s.id);
        m.exploredNodeIds = [...new Set([m.map.startNodeId, m.currentNodeId])];
        const ok = (r) => {
            if (!r.ok) throw Error(r.message);
        };
        if (q.has('full') || q.has('single') || q.has('stack')) {
            const one = Object.keys(g.content.cards).filter(
                (k) =>
                    g.content.cards[k].role === 'supply' &&
                    g.content.cards[k].weight === 1 &&
                    k !== 'supply_1'
            );
            if (!one.length) throw Error('没有可供满载试打的轻物资');
            const count = q.has('full') ? g.supplySlots.overflow.length : 4;
            if (!q.has('single'))
                for (let i = 0; i < count; i++) {
                    ok(g.inventoryRules.acceptReward(one[i % one.length]));
                    ok(g.moveSupply(g.cards[g.cards.length - 1].id, 'overflow'));
                }
            for (let i = 0; i < (q.has('full') ? g.supplySlots.base.length : 9); i++)
                ok(g.inventoryRules.acceptReward(one[(i + 1) % one.length]));
        } else if (!q.has('empty')) {
            for (const id of cfg.cargo.safe) {
                ok(g.inventoryRules.acceptReward(id));
                ok(g.moveSupply(g.cards[g.cards.length - 1].id, 'overflow'));
            }
            for (const id of cfg.cargo.bag) ok(g.inventoryRules.acceptReward(id));
        }
        ok(g.enterNode(node));
        // Resolve actual turns until the next enemy attack is lethal.
        while (g.battle && g.health > g.incomingDamage && g.battle.turn < 30) ok(g.endTurn());
        if (!g.battle || g.health <= 0 || g.health > g.incomingDamage)
            throw Error('未找到致命回合');
        d.refresh(true);
    }
    function install(d, g) {
        let frame = -1,
            first = -1,
            returned = -1,
            fired = false,
            result = null,
            oldPhase = g.phase,
            impact = -1;
        const events = [],
            wind = d.renderer.breeze.current?.scene,
            savedReturn = d.returnAfterDefeat;
        let loot;
        function capture(zone) {
            return g.supplySlots[zone].filter(Boolean).map((c) => ({
                kind: c.kind,
                weight: c.packedWeight,
                name: g.content.cards[c.kind].name,
            }));
        }
        function fire() {
            if (fired || d.ui.busy || !g.battle) return;
            fired = true;
            loot = { safe: capture('overflow'), bag: capture('base') };
            events.push({ event: 'enemy', frame });
            d.enemyTurn();
        }
        function done() {
            d.returnAfterDefeat = savedReturn;
            returned = Math.max(frame, 0);
            events.push({ event: 'camp', frame });
        }
        d.returnAfterDefeat = function () {
            if (first >= 0) return;
            first = Math.max(frame, 0);
            events.push({ event: 'result', frame });
            if (mode === 'B') {
                savedReturn.call(d);
                const button = d.defeatTransition.getChildByPath(
                    'DefeatResult/Summary/defeat-camp'
                );
                let hot = false;
                button.on('mouse-enter', () => (hot = true));
                button.on('mouse-leave', () => (hot = false));
                result = {
                    update() {},
                    hover(on) {
                        hot = on;
                        button.emit('control-key-focus', on);
                    },
                    leave() {
                        button.getComponent('ButtonAction').activate();
                    },
                    get landing() {
                        return !button.isValid || g.phase !== 'failure'
                            ? null
                            : {
                                  x: button.worldPosition.x,
                                  y: button.worldPosition.y,
                                  visible: !d.ui.busy,
                                  hot,
                              };
                    },
                };
                return;
            }
            // Non-shipping candidates replay the previous save-off presentation.
            const receipt = g.defeatLoot;
            try {
                g.defeatLoot = undefined;
                savedReturn.call(d);
            } finally {
                g.defeatLoot = receipt;
            }
            if (mode === 'base') return;
            // Reuse the stock modal input lock and cleanup. Defer retry until the player chooses it.
            d.defeatTween.stop();
            d.defeatTween = undefined;
            d.drawDefeatCurtain(0);
            d.defeatTransition.getComponentInChildren('cc.UIOpacity').opacity = 0;
            try {
                result = window.defeatResults(d, g, cfg, mode, loot, done);
            } catch (e) {
                window.intentError = e.stack || String(e);
                throw e;
            }
        };
        const tick = (dt) => {
            if (g.phase !== oldPhase) {
                if (g.phase === 'failure') {
                    impact = Math.max(frame, 0);
                    events.push({ event: 'fatal', frame });
                }
                if ((mode === 'base' || mode === 'B') && g.phase === 'shelter') done();
                oldPhase = g.phase;
            }
            if (result) result.update(dt);
            if (returned >= 0 && !d.defeatTransition.active) d.unschedule(tick);
        };
        d.schedule(tick, 0);
        window.defeatRun = {
            events,
            fire,
            advance(i) {
                frame = i;
                if (i === cfg.trigger) fire();
                if (i === cfg.hover) result?.hover(true);
                if (i === cfg.leave) result?.leave();
            },
            sample() {
                return {
                    phase: g.phase,
                    health: g.health,
                    first,
                    impact,
                    returned,
                    screen: d.renderer.activeScreen.name,
                    busy: d.ui.busy,
                    active: d.defeatTransition.active,
                    landing: result?.landing,
                    continuous: wind ? d.renderer.breeze.current?.scene === wind : null,
                    safe: loot?.safe.map((c) => c.kind),
                    bag: loot?.bag.map((c) => c.kind),
                    stored: g.storedSupplies,
                    day: g.day,
                };
            },
        };
        if (!q.has('capture') && !q.has('manual')) setTimeout(fire, 560);
    }
    let prepared = false;
    function boot() {
        try {
            const ui = window.__emberUI?.snapshot();
            if (!ui?.ready || ui.busy || ui.handMotion?.dealing) return requestAnimationFrame(boot);
            const d = cc.director.getScene().getComponentInChildren('GameDirector'),
                g = d.game;
            if (!prepared) {
                prepare(d, g);
                prepared = true;
                return requestAnimationFrame(boot);
            }
            if (!d.ui.reduced && !d.renderer.breeze.current?.scene && !d.renderer.breeze.failed)
                return requestAnimationFrame(boot);
            install(d, g);
        } catch (e) {
            window.intentError = e.stack || String(e);
            console.error(e);
        }
    }
    boot();
})();
