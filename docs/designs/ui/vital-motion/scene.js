// These test entry points only deal cards in a no-save battle. The HUD and commands are the exported game's.
(() => {
    const sample = new URLSearchParams(location.search).get('sample');
    if (
        !['aim', 'strike'].includes(sample) ||
        new URLSearchParams(location.search).get('save') !== 'off'
    )
        return;
    function ready() {
        const s = window.__emberUI?.snapshot();
        if (!s?.ready || s.phase !== 'battle' || s.busy || s.handMotion?.dealing)
            return requestAnimationFrame(ready);
        const d = cc.director.getScene().getComponentInChildren('GameDirector'),
            g = __survivalGame;
        const b = g.battle;
        function play(id) {
            const r = g.play(id, 0);
            if (!r.ok) throw Error(r.message);
        }
        function temporary(id, kind) {
            return { id, kind: 'suit_' + kind, temporary: true };
        }
        try {
            if (sample === 'aim') {
                b.hand.push(temporary('trial-expose', '62'));
                play('trial-expose');
            } else {
                if (!g.endTurn().ok) throw Error('turn 1');
                for (let i = 0; i < 2; i++) {
                    const id = 'trial-basic-' + i;
                    b.hand.push(temporary(id, 'b1'));
                    play(id);
                }
                if (!g.endTurn().ok) throw Error('turn 2');
                b.hand.splice(2, 0, temporary('trial-break', '06'));
            }
            d.refresh(true);
            window.trialDealt = sample;
        } catch (e) {
            window.trialError = e.message;
            console.error(e);
        }
    }
    ready();
})();
