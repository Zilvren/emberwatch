// The review adds children only to the three live meter anchors. Leave combat and prefab assets untouched.
((kit) => {
    kit.install = async (director, screen, game) => {
        const atlas = await kit.bake();
        const nameFont = 'Georgia, "Noto Serif SC", "Source Han Serif SC", SimSun, serif';
        const numFont = 'Cambria, Georgia, "Noto Serif SC", "Source Han Serif SC", SimSun, serif';
        const color = (v) => new cc.Color().fromHEX(v);
        const size = (n) => n.getComponent('cc.UITransform');
        function node(parent, name, width, height) {
            const child = new cc.Node(name);
            child.layer = parent.layer;
            parent.addChild(child);
            child.addComponent('cc.UITransform').setContentSize(width, height);
            return child;
        }
        function image(parent, name) {
            const n = node(parent, name, 2, 2);
            const sprite = n.addComponent('cc.Sprite');
            sprite.sizeMode = 0;
            return sprite;
        }
        function setImage(sprite, key, x = 0, y = 0, scale = 1) {
            const item = atlas[key];
            if (sprite.spriteFrame !== item.frame) sprite.spriteFrame = item.frame;
            size(sprite.node).setContentSize(item.w * scale, item.h * scale);
            sprite.node.setPosition(x, y);
        }
        function label(parent, name, w, h, face = numFont) {
            const l = node(parent, name, w, h).addComponent('cc.Label');
            l.useSystemFont = true;
            l.fontFamily = face;
            l.horizontalAlign = 1;
            l.verticalAlign = 1;
            l.isBold = true;
            l.overflow = 2;
            l.enableWrapText = false;
            l.enableOutline = true;
            l.outlineColor = color('#120f18f2');
            l.outlineWidth = 1.5;
            l.enableShadow = true;
            l.shadowColor = color('#050510ec');
            l.shadowOffset = new cc.Vec2(0, -1.1);
            l.shadowBlur = 2;
            size(l.node).setContentSize(w, h);
            return l;
        }
        function words(l, s, x, y, px, ink = '#fff3de', align = 1, rim = 1.35) {
            l.fontSize = px;
            l.lineHeight = px + 4;
            l.outlineWidth = rim;
            l.color = color(ink);
            l.horizontalAlign = align;
            l.string = String(s);
            l.node.setPosition(x, y);
        }
        const magnification = () =>
            innerHeight < innerWidth
                ? Math.min(
                      1.34,
                      Math.max(1, 570 / innerHeight),
                      Math.max(1, size(screen).width / 1320)
                  )
                : 1;
        const identities = ['PlayerVitals', 'EnemyVitals', 'EnemyVitals-1'];
        const allowed = () =>
            game.phase === 'battle' &&
            !director.ui.busy &&
            !director.ui.overlay &&
            !director.ui.selectedCard &&
            !director.dragAimActive;
        let variant = '00',
            fingerprint = '',
            tipSource = null;
        const pop = node(screen, 'VitalsHint', 314, 90);
        const plate = pop.addComponent('cc.Graphics');
        const title = label(pop, 'StatusTitle', 276, 30, nameFont);
        const body = label(pop, 'StatusExplanation', 276, 51, nameFont);
        body.enableWrapText = true;
        body.isBold = false;
        function close(owner) {
            if (owner && tipSource !== owner) return;
            pop.active = false;
            tipSource = null;
        }
        function open(owner) {
            if (!owner.effect || !owner.effect.value || !allowed() || variant === '00') return;
            const definition = kit.effects[owner.effect.id];
            const voice = owner.effect.value + ' ' + definition.unit;
            const text = definition.detail;
            const height = text.length > 15 ? 106 : 82;
            const half = height / 2;
            const transform = size(screen);
            const at = transform.convertToNodeSpaceAR(owner.worldPosition);
            const scale = magnification();
            const left = at.x > 0;
            const first = screen.getChildByName('EnemyVitals');
            const enemyX = first.position.x;
            const centreX = left
                ? enemyX - (132 + 157 + 20) * scale
                : -transform.width / 2 + (245 + 157 + 26) * scale;
            const limit = transform.width / 2 - 157 * scale - 10;
            const panelX = Math.max(-limit, Math.min(limit, centreX));
            const panelY = Math.max(
                -transform.height / 2 + 288 + half * scale,
                Math.min(transform.height / 2 - 86 - half * scale, at.y + 58 * scale)
            );
            pop.setScale(scale, scale, 1);
            tipSource = owner;
            pop.active = true;
            pop.setPosition(panelX, panelY);
            size(pop).setContentSize(314, height);
            plate.clear();
            plate.fillColor = color('#171820fa');
            plate.strokeColor = color('#b9a079de');
            plate.lineWidth = 1.3;
            plate.moveTo(-150, half);
            plate.lineTo(150, half);
            plate.lineTo(157, half - 7);
            plate.lineTo(157, 7 - half);
            plate.lineTo(150, -half);
            plate.lineTo(-150, -half);
            plate.lineTo(-157, 7 - half);
            plate.lineTo(-157, half - 7);
            plate.close();
            plate.fill();
            plate.stroke();
            words(
                title,
                definition.name + '    ' + voice,
                0,
                half - 24,
                21,
                kit.tones[definition.tone][0],
                0,
                0.4
            );
            words(body, text, 0, -15, 18, '#f8eeda', 0, 0.25);
        }
        function inspectable(n) {
            const evt = cc.Node.EventType;
            for (const e of [evt.MOUSE_ENTER, evt.TOUCH_START]) n.on(e, () => open(n));
            for (const e of [evt.MOUSE_LEAVE, evt.TOUCH_END, evt.TOUCH_CANCEL])
                n.on(e, () => close(n));
        }
        close();
        function effectsFor(index, entity) {
            const s = game.battle.suit ?? game.battle.cardEffects;
            const effects =
                index === 0
                    ? [
                          ['reduction', s?.turn.reduction],
                          ['prevent', s?.preventHits],
                          ['strength', game.strength],
                          ['counter', entity.fist?.counters?.length],
                          ['weak', s?.playerWeak],
                          ['vulnerable', s?.playerVulnerable],
                      ]
                    : [
                          ['weak', entity.weak],
                          ['vulnerable', entity.vulnerable],
                      ];
            return effects.filter((pair) => pair[1] > 0).map(([id, value]) => ({ id, value }));
        }
        function meter(parent, index) {
            const hero = index === 0;
            const shipped = !!parent.getChildByName('MaximumHP');
            const source = parent.getChildByName('banner-text1')?.getComponent('cc.Label');
            const warning = parent.getChildByName('CriticalWarning');
            const native = parent.children
                .filter(
                    (n) =>
                        [
                            'BattleArt-meter',
                            'BattleArt-blood',
                            'BattleArt-vitalShade',
                            'MaximumHP',
                            'HealthEdge',
                            'ArmorShield',
                            'battle-text3',
                            'battle-text5',
                            'banner-text1',
                            'CriticalWarning',
                        ].includes(n.name) || n.name.startsWith('EffectSlot')
                )
                .map((n) => {
                    const opacity =
                        n.getComponent('cc.UIOpacity') ?? n.addComponent('cc.UIOpacity');
                    return { opacity, original: opacity.opacity };
                });
            const root = node(parent, 'ReviewLife', 1, 1);
            root.active = false;
            const fog = image(root, 'TextContrast');
            const track = image(root, 'Setting');
            const blood = image(root, 'Pigment');
            const tip = image(root, 'Limit');
            setImage(blood, 'A/blood');
            blood.type = 3;
            blood.fillType = 0;
            blood.fillStart = 0;
            const name = label(root, 'EnemyName', 198, 31, nameFont);
            const current = label(root, 'CurrentHP', 72, 34);
            const total = label(root, 'MaximumHP', 66, 32);
            const shell = node(root, 'Defense', 43, 50);
            const shield = image(shell, 'DefensePlate');
            const value = label(shell, 'DefenseValue', 36, 31);
            const low = label(root, 'Warning', 139, 28, nameFont);
            inspectable(shell);
            const icons = [];
            function addIcon() {
                const base = node(root, 'EffectSlot' + icons.length, 39, 34);
                const art = image(base, 'Insignia');
                const qty = label(base, 'Stacks', 28, 26);
                inspectable(base);
                icons.push({ base, art, qty });
                return icons.at(-1);
            }
            function render(entity) {
                const active = variant !== '00' && entity != null && entity.hp > 0;
                for (const { opacity, original } of native) opacity.opacity = active ? 0 : original;
                root.active = active;
                if (!active) return;
                const t = kit.themes[variant];
                const zoom = shipped ? 1 : magnification();
                root.setScale(zoom, zoom, 1);
                root.setPosition(hero ? 123 * (zoom - 1) : 0, 0);
                const classic = variant === 'A',
                    slate = variant === 'B',
                    bare = variant.startsWith('C');
                const plain = !!t.line,
                    inline = variant === 'C3',
                    fine = variant === 'C2' || inline;
                const ratio = Math.max(0, Math.min(1, entity.hp / entity.max));
                const plateY = slate ? -1 : bare ? -1 : 0;
                const fillY = plateY + (slate ? -9.5 : 0);
                const py = bare ? (fine ? 16 : 18) : slate ? 4 : 0.5;
                const facing = hero ? 'guard' : 'armor';
                const effectCount = entity.effects.length;
                const hpSize = fine ? 21 : bare ? 22 : slate ? 21 : 20;
                const maxSize = fine ? 17 : bare ? 18 : slate ? 17 : 18;
                const mark = variant + '/';
                setImage(fog, 'haze', 0, bare ? 17 : 31);
                fog.node.active = bare || !hero;
                setImage(track, mark + 'track', 0, plateY);
                setImage(blood, mark + 'blood', 0, fillY);
                blood.fillRange = ratio;
                blood.node.active = ratio > 0;
                if (!plain)
                    setImage(tip, mark + 'edge', (ratio - 0.5) * size(blood.node).width, fillY);
                tip.node.active = !plain && ratio > 0 && ratio < 1;
                name.node.active = !hero;
                if (!hero) {
                    const n = source.string;
                    const w = bare ? 98 : 192;
                    size(name.node).setContentSize(w, 31);
                    words(
                        name,
                        n,
                        bare ? -36 : 0,
                        bare ? py : slate ? 32 : 31,
                        bare ? 19 : 20,
                        '#fff1d8',
                        bare ? 0 : 1,
                        plain ? 1.06 : 1.6
                    );
                }
                const numWidth = String(entity.hp).length * hpSize * 0.59;
                const maxWidth = String(entity.max).length * maxSize * 0.59 + 10;
                const start = bare && !hero ? 86 - maxWidth : (numWidth - maxWidth) / 2;
                words(
                    current,
                    entity.hp,
                    start - 36,
                    py,
                    hpSize,
                    hero && game.lowHealth ? '#ffbea8' : '#fff5e4',
                    2,
                    plain ? 0.97 : 1.32
                );
                words(
                    total,
                    '/\u2009' + entity.max,
                    start + 32.8,
                    py - 0.9,
                    maxSize,
                    slate || fine ? '#ded5c4' : '#f7e4ce',
                    0,
                    plain ? 0.95 : 1.22
                );
                const showDefense = entity.defense > 0 || (hero && classic);
                shell.active = showDefense;
                const rowCount = effectCount + Number(inline && showDefense);
                const spacing = Math.min(t.step, 195 / Math.max(1, rowCount));
                const slot = (i) =>
                    variant === 'C2'
                        ? -67 + i * spacing
                        : (i - (rowCount - 1) / 2) * spacing - (fine ? 0 : 2);
                if (showDefense) {
                    shell.effect = { id: facing, value: entity.defense };
                    const x = classic ? -102 : slate ? -107 : -106;
                    shell.setPosition(inline ? slot(0) : x, inline ? t.row : bare ? 8 : 0);
                    size(shell).setContentSize(inline ? 42 : 43, inline ? 36 : 50);
                    setImage(
                        shield,
                        mark + facing,
                        inline ? -7 : 0,
                        0,
                        inline ? 0.68 : hero ? 1 : 0.98
                    );
                    shield.color = color(entity.defense > 0 ? '#ffffff' : '#99949b');
                    words(
                        value,
                        entity.defense,
                        inline ? 11 : 0,
                        inline ? 0.3 : hero ? -0.5 : -1,
                        inline ? 18 : Math.min(hero ? 23 : 21, bare ? 19 : 24),
                        '#fff3db',
                        1,
                        plain ? 1.02 : 1.55
                    );
                }
                entity.effects.forEach((effect, i) => {
                    const { base, art, qty } = icons[i] ?? addIcon();
                    base.effect = effect;
                    base.active = true;
                    size(base).setContentSize(Math.min(44, spacing), 36);
                    const x = slot(i + Number(inline && showDefense));
                    base.setPosition(x, t.row);
                    setImage(
                        art,
                        mark + effect.id,
                        fine ? -7 : -2,
                        0,
                        plain ? (inline ? 0.92 : fine ? 1.01 : 1.16) : 1
                    );
                    const digits = effect.value > 9 ? 16 : fine ? 18 : 19;
                    words(
                        qty,
                        effect.value,
                        fine ? 11 : bare || ['weak', 'vulnerable'].includes(effect.id) ? 14 : 12,
                        fine ? 0.3 : -7,
                        digits,
                        '#fff4df',
                        1,
                        plain ? 1.16 : 1.8
                    );
                });
                for (let i = effectCount; i < icons.length; i++) icons[i].base.active = false;
                low.node.active = hero && game.lowHealth;
                if (low.node.active)
                    words(
                        low,
                        warning.getComponent('cc.Label').string,
                        0,
                        t.row - (rowCount ? 33 : 0),
                        17,
                        '#ffd9ba',
                        1,
                        1.55
                    );
            }
            function info() {
                const pos = (n) => [n.worldPosition.x, 900 - n.worldPosition.y];
                return {
                    name: parent.name,
                    anchor: pos(parent),
                    active: root.activeInHierarchy,
                    range: blood.fillRange,
                    count: current.string + total.string,
                    guard: shell.activeInHierarchy ? shell.effect : null,
                    effects: icons
                        .filter((t) => t.base.activeInHierarchy)
                        .map((t) => ({ ...t.base.effect, point: pos(t.base) })),
                    warning: low.node.activeInHierarchy,
                    original: native.map((i) => i.opacity.opacity),
                };
            }
            return { render, info };
        }
        const rows = identities.map((key, i) => {
            const anchor = screen.getChildByName(key);
            return anchor && meter(anchor, i);
        });
        function entities() {
            const b = game.battle;
            if (!b) return [];
            return [b, b, b.companions?.[0]].map((actor, i) =>
                !actor
                    ? null
                    : {
                          hp: i ? actor.hp : game.health,
                          max: i ? actor.maxHp : game.maxHealth,
                          defense: i ? actor.armor || 0 : actor.block,
                          effects: effectsFor(i, actor),
                      }
            );
        }
        const update = (force = false) => {
            if (!screen.activeInHierarchy || game.phase !== 'battle') {
                close();
                fingerprint = '';
                return;
            }
            if (!allowed() || !tipSource?.activeInHierarchy) close();
            const token = [
                variant,
                game.revision,
                game.battle.turn,
                game.health,
                director.ui.busy,
                innerWidth,
                innerHeight,
            ].join('.');
            if (!force && fingerprint === token) return;
            if (!force && director.ui.busy) return;
            fingerprint = token;
            close();
            const targets = entities();
            rows.forEach((row, i) => row?.render(targets[i]));
        };
        cc.director.on(cc.director.constructor.EVENT_AFTER_UPDATE, () => update());
        return {
            select(key) {
                variant = key;
                update(true);
            },
            inspect() {
                return {
                    effects: entities(),
                    meters: rows.filter(Boolean).map((t) => t.info()),
                    hint: pop.active ? title.string : null,
                };
            },
        };
    };
})(window.vitalsKit);
