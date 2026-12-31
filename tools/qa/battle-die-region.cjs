// Read the hit area itself, excluding the projected faces and their glow.
function dieRegion(){
    const d=cc.director.getScene().getComponentInChildren('GameDirector');
    const die=d.renderer.battleLayout.magician;
    const canvas=cc.game.canvas.getBoundingClientRect();
    const w=canvas.width/d.cardTooltip.windowWidth,h=canvas.height/d.cardTooltip.windowHeight;
    const bounds=node=>{
        const t=node.getComponent('cc.UITransform');
        return {
            x:canvas.left+canvas.width/2+(node.worldPosition.x-d.node.worldPosition.x)*w,
            y:canvas.top+canvas.height/2-(node.worldPosition.y-d.node.worldPosition.y)*h,
            width:t.width*node.worldScale.x*w,
            height:t.height*node.worldScale.y*h,
        };
    };
    const screen=d.scene.screens.battle;
    return {
        ...bounds(die.root),
        energy:bounds(screen.getChildByName('StaminaGauge').getChildByName('StaminaSeal')),
        pile:bounds(screen.getChildByName('drawPile')),
        end:bounds(screen.getChildByName('end-turn')),
    };
}

async function clickDie(page) {
    const {x,y}=await page.evaluate(dieRegion);
    await page.mouse.click(x,y);
}

module.exports={dieRegion,clickDie};
