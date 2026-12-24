/* Toate textele jocului. */
export const NAME = { capac: 'Capac', satul: 'Sunt sătul!', maiia: 'Mai ia, mamă!', lanterna: 'Lanternă', cutremur: 'Cutremur', ziua: 'E ziua mea!', banu: 'Ba nu!', costel: 'Costel', gogu: 'Gogu', nuti: 'Nuți', marcel: 'Marcel', bum: 'Stricat' };
export const TITLE = { ...NAME, satul: 'Sunt<br>sătul!', maiia: 'Mai ia,<br>mamă!', ziua: 'E ziua<br>mea!' };
const veg = 'Singur nu face nimic. Doi la fel fură o carte, trei la fel cer o carte anume, toți patru aduc înapoi o carte jucată.';
export const WHAT = {
  capac: 'Te scapă când dai de un borcan stricat. Îl închizi și îl ascunzi la loc pe raft.',
  satul: 'Nu mai iei borcan. Merge la rândul tău și când cineva îți zice „Mai ia, mamă!”.',
  maiia: 'Alegi pe cineva și un capăt al raftului. Ia el borcanul în locul tău.',
  lanterna: 'Vezi primele trei borcane dintr-un capăt. Apoi poți lipi o etichetă pe unul, cinstit sau nu.',
  cutremur: 'Amestecă toate borcanele de pe raft.',
  ziua: 'Fiecare îți dă câte o carte, pe care o alege el.',
  banu: 'Oprește o carte abia jucată de altcineva. Merge și peste alt „Ba nu!”.',
  costel: veg, gogu: veg, nuti: veg, marcel: veg
};
export const COMBO = { doi: 'Iei o carte din mâna cuiva, fără să vezi care e.', trei: 'Ceri cuiva o carte anume. Dacă o are, ți-o dă.', patru: 'Iei înapoi orice carte jucată până acum.' };
export const COMBO_BTN = { doi: 'Doi', trei: 'Trei', patru: 'Toți patru' };

/* 1 → „un borcan”, 5 → „5 borcane”, 28 → „28 de borcane” */
export const num = (n, one, many) => n === 1 ? one : `${n}${n > 0 && (n % 100 === 0 || n % 100 > 19) ? ' de' : ''} ${many}`;
export const side = s => s === 'L' ? 'stânga' : 'dreapta';
export const shelfText = (n, bad) => `${num(n, 'Un borcan', 'borcane')}, ${bad === 1 ? 'unul stricat' : bad + ' stricate'}`;
const q = t => `„${NAME[t]}”`;
/* Murăturile au nume de oameni, deci „l-ai găsit pe Costel”, „ai găsit-o pe Nuți”, dar „ai găsit «Lanternă»”. */
const who = (t, el, ea, card) => t === 'nuti' ? ea.replace('@', NAME[t]) : ['costel', 'gogu', 'marcel'].includes(t) ? el.replace('@', NAME[t]) : card.replace('@', q(t));
export const GIVE = t => who(t, 'Îl dai pe @?', 'O dai pe @?', 'Dai @?');

/* Ce s-a întâmplat, spus cu voce tare. n = numele celui care joacă, t = al celuilalt, me/to = sunt eu? */
export const TELL = {
  turn: ({ n, me }) => me ? 'E rândul tău.' : `${n} e la rând.`,
  take: ({ n, me, e, card }) => me ? (card ? who(card.t, 'L-ai găsit pe @.', 'Ai găsit-o pe @.', 'Ai găsit @.') : '') : `${n} ia un borcan din ${side(e.side)}.`,
  bum: ({ n, me }) => me ? 'Borcan stricat!' : `${n} a dat de un borcan stricat!`,
  lid: ({ n, me }) => me ? 'L-ai închis la timp.' : `${n} a pus capacul la timp.`,
  hide: ({ n, me }) => me ? 'L-ai ascuns.' : `${n} a ascuns borcanul la loc pe raft.`,
  dead: ({ n, me }) => me ? 'Ai sărit în aer.' : `${n} a sărit în aer!`,
  nope: ({ n, me }) => me ? 'Ai zis „Ba nu!”.' : `${n}: „Ba nu!”`,
  refuse: ({ n, me }) => me ? 'Ai zis „Sunt sătul!”.' : `${n}: „Sunt sătul!”`,
  stop: () => 'Cartea nu mai are efect.', full: ({ t, to }) => to ? 'Ai scăpat de borcan.' : `${t} a scăpat de borcan.`,
  quake: () => 'Borcanele s-au amestecat.', peek: ({ n, me, e }) => me ? '' : `${n} se uită în ${num(e.n, 'primul borcan', 'borcane')} din ${side(e.side)}.`,
  party: ({ n, me }) => me ? 'Fiecare îți alege un cadou.' : `${n} primește câte o carte de la fiecare.`,
  gift: ({ n, me, t, to, card }) => to && card ? who(card.t, `${n} ți l-a dat pe @.`, `${n} ți-a dat-o pe @.`, `${n} ți-a dat @.`) : me && card ? who(card.t, 'I l-ai dat pe @.', 'I-ai dat-o pe @.', 'I-ai dat @.') : `${t} primește o carte de la ${n}.`,
  steal: ({ n, me, t, to, card }) => me && card ? who(card.t, 'L-ai luat pe @.', 'Ai luat-o pe @.', 'Ai luat @.') : to && card ? who(card.t, `${n} ți l-a luat pe @.`, `${n} ți-a luat-o pe @.`, `${n} ți-a luat @.`) : `${n} a luat o carte de la ${t}.`,
  asked: ({ t, to, e }) => e.ok ? (to ? who(e.t, 'Îl ai pe @, trebuie să-l dai.', 'O ai pe @, trebuie s-o dai.', 'Ai @, trebuie s-o dai.') : who(e.t, `${t} îl are pe @.`, `${t} o are pe @.`, `${t} are @.`)) : (to ? who(e.t, 'Nu-l ai pe @.', 'N-o ai pe @.', 'N-ai @.') : who(e.t, `${t} nu-l are pe @.`, `${t} n-o are pe @.`, `${t} n-are @.`)),
  fetch: ({ n, me, e }) => me ? who(e.t, 'L-ai luat înapoi pe @.', 'Ai luat-o înapoi pe @.', 'Ai luat înapoi @.') : who(e.t, `${n} l-a luat înapoi pe @.`, `${n} a luat-o înapoi pe @.`, `${n} a luat înapoi @.`),
  label: ({ n, me, e }) => me ? 'Ai lipit eticheta.' : `${n} a lipit o etichetă: ${e.k}. O fi așa?`
};
export const PLAY = {
  satul: ({ n, me }) => me ? 'Zici că ești sătul.' : `${n}: „Sunt sătul!”`,
  maiia: ({ n, me, t, to, e }) => me ? `${t} trebuie să ia din ${side(e.side)}.` : to ? `${n}: „Mai ia, mamă!” Trebuie să iei din ${side(e.side)}.` : `${n}: „Mai ia, mamă!” ${t} trebuie să ia din ${side(e.side)}.`,
  lanterna: ({ n, me, e }) => me ? `Te uiți în borcanele din ${side(e.side)}.` : `${n} vrea să se uite în borcanele din ${side(e.side)}.`,
  cutremur: ({ n, me }) => me ? 'Zgâlțâi raftul.' : `${n} zgâlțâie raftul.`,
  ziua: ({ n, me }) => me ? 'Zici că e ziua ta.' : `${n}: „E ziua mea!”`,
  doi: ({ n, me, t, to }) => me ? `Vrei o carte de la ${t}.` : to ? `${n} vrea să-ți ia o carte.` : `${n} vrea o carte de la ${t}.`,
  trei: ({ n, me, t, to, e }) => me ? who(e.name, `Îl ceri pe @ de la ${t}.`, `O ceri pe @ de la ${t}.`, `Ceri @ de la ${t}.`) : to ? who(e.name, `${n} ți-l cere pe @.`, `${n} ți-o cere pe @.`, `${n} îți cere @.`) : who(e.name, `${n} îl cere pe @ de la ${t}.`, `${n} o cere pe @ de la ${t}.`, `${n} cere @ de la ${t}.`),
  patru: ({ n, me, e }) => me ? who(e.name, 'Îl vrei înapoi pe @.', 'O vrei înapoi pe @.', 'Vrei înapoi @.') : who(e.name, `${n} îl vrea înapoi pe @.`, `${n} o vrea înapoi pe @.`, `${n} vrea înapoi @.`)
};
export const EMO = ['😂', '😱', '😡', '👏', '🤥', '❤️'];
