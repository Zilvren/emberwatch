// Hand-drawn vector marks for the review, in local view boxes.
const symbols={
    skills:`<path d="M24 41V25L11 14m13 11 13-11M24 7v11M15 30l9 6 9-6"/>
    <path d="M24 3l4 6-4 6-4-6Z M10 9l4 5-4 5-4-5Zm28 0 4 5-4 5-4-5ZM24 36l3 5-3 4-3-4Z" fill="#152037"/>
    <path d="M13 25l3 4-3 4-3-4Zm22 0 3 4-3 4-3-4Z" fill="currentColor" stroke="none"/>`,
    journal:`<path d="M4 13q10-3 20 4 10-7 20-4v25q-11-3-20 3-9-6-20-3Zm20 4v24M8 17v17q8-.3 12 2M40 24v10q-8-.3-12 2"/>
    <path d="M28 28Q29 9 44 4l-3 9-4 2 2 1-3 5-6 4-2 4" fill="#1c2233"/><path d="M28 29 39 11M12 22l6 1.5M12 27l6 1.5"/>`,
    keeper:`<path d="M24 4l3 4-3 5-3-5ZM24 13v26m-9 3 9-4 9 4H15Zm-9-25q8-1 18-5 9 4 18 5M10 17 3 31h14Zm28 0-7 14h14ZM3 31q7 9 14 0m14 0q7 9 14 0"/>`,
    warehouse:`<path d="M5 39V18q0-8 9-8h20q9 0 9 8v21ZM5 23h38M16 10q-4 1-4 9v20m20-29q4 1 4 9v20M5 35h38"/>
    <path d="M19 20h10v8l-5 3-5-3Z" fill="#16223a"/><path d="M24 24v2"/>`,
    gate:`<path d="M6 42V13L24 3l18 10v29M13 37V16l11-6 11 6v21M6 37h36M3 42h42"/>
    <path d="M24 15l1.6 7.6L32 25l-6.4 1.4L24 34l-1.6-7.6L16 25l6.4-2.4Z" fill="currentColor" stroke="none"/>`,
    audio:'<path d="M5 18h8l11-10v32L13 30H5ZM31 18q6 6 0 12m6-18q12 12 0 24"/>',
    settings:`<path d="m20 4-1.4 5-5 2.5-5-1-4 7 3.5 4v5l-3.5 4 4 7 5-1 5 2.5 1.4 5h8l1.4-5 5-2.5 5 1 4-7-3.5-4v-5l3.5-4-4-7-5 1-5-2.5L28 4Z"/><circle cx="24" cy="24" r="7"/>`
};
function icon(name){
    return '<svg aria-hidden="true" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="'+(name==='settings'||name==='audio'?3:2.1)+'" stroke-linecap="round" stroke-linejoin="round">'+symbols[name]+'</svg>';
}
const compass=`<g fill="none" stroke="currentColor">
    <circle r="28" stroke-width="1.2"/><circle r="33" opacity=".6" stroke-dasharray="27 4 17 4"/>
    <path d="M-41 0H41M0-54V53M-22-22l44 44m0-44-44 44" opacity=".75"/>
    <path d="M0-40 6-7 22 0 6 7 0 40-6 7-22 0-6-7Z" fill="#111c33" stroke-width="1.6"/>
    <path d="M0-27V0H15L4 4 0 27V0H-15l11-4Z" fill="currentColor"/>
    <circle r="2" cy="-53" fill="currentColor"/><circle r="2" cy="53" fill="currentColor"/>
</g>`;
const title=`<svg class="title" viewBox="0 0 516 148" role="img" aria-label="The End">
    <defs>
      <linearGradient id="bone" x2="0" y2="1"><stop stop-color="#fff5d7"/><stop offset=".48" stop-color="#fff7e3"/><stop offset="1" stop-color="#d4b37f"/></linearGradient>
      <linearGradient id="thread"><stop stop-color="#d9b476" stop-opacity="0"/><stop offset=".45" stop-color="#ffe7ac"/><stop offset="1" stop-color="#d9b476" stop-opacity="0"/></linearGradient>
      <path id="E" d="M0 0H51L52 15H50Q48 4 38 4H16V33H34Q41 33 41 25H43V46H41Q41 37 34 37H16V65Q16 69 22 69H40Q49 69 54 56H56L52 73H0V71Q7 71 7 66V8Q7 2 0 2Z"/>
    </defs>
    <g transform="translate(2 34)" fill="url(#bone)">
      <path d="M0-5H70L71 14H69Q67 0 55 0H40V68Q40 75 50 75V77H20V75Q30 75 30 68V0H15Q3 0 1 14H-1Z"/>
      <path transform="translate(79)" d="M0 0H25V2Q17 2 17 9V33H55V9Q55 2 47 2V0H72V2Q64 2 64 9V64Q64 71 72 71V73H47V71Q55 71 55 64V37H17V64Q17 71 25 71V73H0V71Q8 71 8 64V9Q8 2 0 2Z"/>
      <use href="#E" x="159"/><use href="#E" x="296"/>
      <path transform="translate(358)" d="M0 0H16L64 57V10Q64 2 55 2V0H77V2Q69 2 69 10V76H67L12 11V63Q12 71 21 71V73H-1V71Q7 71 7 63V9Q6 2 0 2Z"/>
      <path transform="translate(440 -5)" fill-rule="evenodd" d="M0 0H29Q73 0 73 40Q73 82 30 82H0V80Q9 80 9 73V10Q9 2 0 2ZM19 5V70Q19 78 31 78Q62 78 62 41Q62 4 28 4Z"/>
    </g>
    <g transform="translate(257 70)" color="#efcc89">${compass}</g>
    <path d="M1 133H515" stroke="url(#thread)"/><path fill="#f5d497" d="M257 129l5 4-5 4-5-4Z"/>
</svg>`;
const arrow=`<svg class="arrow" aria-hidden="true" viewBox="0 0 56 20" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M0 10h51M39 2l14 8-14 8"/><path d="M28 6l6 4-6 4-6-4Z" fill="currentColor"/></svg>`;
const glint=`<svg class="glint" aria-hidden="true" viewBox="0 0 34 34"><path fill="#20263a" stroke="#f6d59b" stroke-width="1.4" d="M17 3 31 17 17 31 3 17Z"/><path fill="#ffe3a6" d="M17 6 19.5 14.5 28 17 19.5 19.5 17 28 14.5 19.5 6 17 14.5 14.5Z"/></svg>`;
