'use strict';

// Exercise the native input path. Coordinates are browser pixels, including on a scaled canvas.
async function dragHandCard(page, touch, start, ...points) {
    if (!touch) {
        await page.mouse.move(...start);
        await page.mouse.down();
        for (const [x, y] of points) await page.mouse.move(x, y, { steps: 5 });
        await page.mouse.up();
        return;
    }
    const send = (type, [x, y]) =>
        touch.send('Input.dispatchTouchEvent', { type, touchPoints: [{ x, y }] });
    await send('touchStart', start);
    for (const point of points) await send('touchMove', point);
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

// Desktop encounter pilots select a target separately after a targeted card is clicked.
async function useHandCard(page, id, x, y) {
    const targeted = await page.evaluate((key) => {
        const game = window.__survivalGame;
        const card = game.battle.hand.find((c) => c.id === key);
        return game.suitPreview(card)?.target ?? game.content.cards[card.kind]?.effect.type === 'damage';
    }, id);
    if (targeted) await page.mouse.click(x, y);
    else await dragHandCard(page, null, [x, y], [x, page.viewportSize().height / 2]);
}

module.exports = { dragHandCard, useHandCard };
