// Focus only the gallery's current encounter cluster. The other public
// game URL retains the real opening camera and fog. No game state writes.
(function() {
    function ready(){
        const trial=window.terraceSigns;
        if(trial?.error)return;
        if(!trial?.ready)return requestAnimationFrame(ready);
        if(location.pathname.endsWith('summit.html'))trial.camera('clear');
        trial.cameraReady=true;
    }
    ready();
})();
