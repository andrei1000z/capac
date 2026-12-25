/* Toate textele jocului. */
export const NAME = { capac: 'Capac', satul: 'Sunt sătul!', maiia: 'Mai ia, mamă!', lanterna: 'Lanternă', cutremur: 'Cutremur', ziua: 'E ziua mea!', banu: 'Ba nu!', costel: 'Costel', gogu: 'Gogu', nuti: 'Nuți', marcel: 'Marcel', bum: 'Bombă' };
export const TITLE = { ...NAME, satul: 'Sunt<br>sătul!', maiia: 'Mai ia,<br>mamă!', ziua: 'E ziua<br>mea!' };
const veg = 'Singur nu face nimic. Doi la fel fură o carte, trei la fel cer o carte anume, toți patru aduc înapoi o carte jucată.';
export const WHAT = {
  capac: 'Te scapă de bombă. O acoperi și o pui la loc în teanc, unde vrei tu.',
  satul: 'Îți termini tura fără să tragi carte.',
  maiia: 'Nu tragi nimic, iar următorul are două ture la rând.',
  lanterna: 'Te uiți la următoarele trei cărți din teanc.',
  cutremur: 'Amesteci teancul.',
  ziua: 'Alegi pe cineva și îți dă o carte. El alege care.',
  banu: 'Anulezi o carte abia jucată de altul. Merge și peste alt „Ba nu!”.',
  costel: veg, gogu: veg, nuti: veg, marcel: veg
};
export const COMBO = { doi: 'Iei o carte din mâna cuiva, fără să vezi care e.', trei: 'Ceri cuiva o carte anume. Dacă o are, ți-o dă.', patru: 'Iei înapoi orice carte jucată până acum.' };
export const COMBO_BTN = { doi: 'Doi', trei: 'Trei', patru: 'Toți patru' };

/* 1 → „o carte”, 5 → „5 cărți”, 28 → „28 de cărți” */
export const num = (n, one, many) => n === 1 ? one : `${n}${n > 0 && (n % 100 === 0 || n % 100 > 19) ? ' de' : ''} ${many}`;
const q = t => `„${NAME[t]}”`;
/* Murăturile au nume de oameni, deci „l-ai tras pe Costel”, „ai tras-o pe Nuți”, dar „ai tras «Lanternă»”. */
const who = (t, el, ea, card) => t === 'nuti' ? ea.replace('@', NAME[t]) : ['costel', 'gogu', 'marcel'].includes(t) ? el.replace('@', NAME[t]) : card.replace('@', q(t));
export const GIVE = t => who(t, 'Îl dai pe @?', 'O dai pe @?', 'Dai @?');

/* Ce s-a întâmplat, spus cu voce tare. n = cine joacă, t = celălalt, me/to = sunt eu? */
export const TELL = {
  turn: ({ n, me, e }) => me ? (e.due > 1 ? `Ai ${e.due} ture la rând.` : 'E rândul tău.') : e.due > 1 ? `${n} are ${e.due} ture la rând.` : `${n} e la rând.`,
  more: ({ n, me, e }) => me ? `Mai ai ${num(e.due, 'o tură', 'ture')}.` : `${n} mai are ${num(e.due, 'o tură', 'ture')}.`,
  take: ({ n, me, card }) => me ? (card ? who(card.t, 'L-ai tras pe @.', 'Ai tras-o pe @.', 'Ai tras @.') : '') : `${n} trage o carte.`,
  bum: ({ n, me }) => me ? 'Bomba!' : `${n} a tras bomba!`,
  lid: ({ n, me }) => me ? 'Ai pus capacul la timp.' : `${n} a pus capacul la timp.`,
  hide: ({ n, me }) => me ? 'Ai pus-o la loc.' : `${n} a pus bomba la loc, undeva în teanc.`,
  dead: ({ n, me }) => me ? 'Ai sărit în aer.' : `${n} a sărit în aer!`,
  nope: ({ n, me }) => me ? 'Ai zis „Ba nu!”.' : `${n}: „Ba nu!”`,
  stop: () => 'Cartea nu mai are efect.',
  quake: () => 'Teancul s-a amestecat.', peek: ({ n, me, e }) => me ? '' : `${n} se uită la ${num(e.n, 'următoarea carte', 'cărți')} din teanc.`,
  gift: ({ n, me, t, to, card }) => to && card ? who(card.t, `${n} ți l-a dat pe @.`, `${n} ți-a dat-o pe @.`, `${n} ți-a dat @.`) : me && card ? who(card.t, 'I l-ai dat pe @.', 'I-ai dat-o pe @.', 'I-ai dat @.') : `${t} primește o carte de la ${n}.`,
  steal: ({ n, me, t, to, card }) => me && card ? who(card.t, 'L-ai luat pe @.', 'Ai luat-o pe @.', 'Ai luat @.') : to && card ? who(card.t, `${n} ți l-a luat pe @.`, `${n} ți-a luat-o pe @.`, `${n} ți-a luat @.`) : `${n} a luat o carte de la ${t}.`,
  asked: ({ t, to, e }) => e.ok ? (to ? who(e.t, 'Îl ai pe @, trebuie să-l dai.', 'O ai pe @, trebuie s-o dai.', 'Ai @, trebuie s-o dai.') : who(e.t, `${t} îl are pe @.`, `${t} o are pe @.`, `${t} are @.`)) : (to ? who(e.t, 'Nu-l ai pe @.', 'N-o ai pe @.', 'N-ai @.') : who(e.t, `${t} nu-l are pe @.`, `${t} n-o are pe @.`, `${t} n-are @.`)),
  fetch: ({ n, me, e }) => me ? who(e.t, 'L-ai luat înapoi pe @.', 'Ai luat-o înapoi pe @.', 'Ai luat înapoi @.') : who(e.t, `${n} l-a luat înapoi pe @.`, `${n} a luat-o înapoi pe @.`, `${n} a luat înapoi @.`)
};
export const PLAY = {
  satul: ({ n, me }) => me ? 'Zici că ești sătul.' : `${n}: „Sunt sătul!”`,
  maiia: ({ n, me, t, to }) => me ? `${t} trebuie să facă două ture.` : to ? `${n}: „Mai ia, mamă!” Ai de făcut două ture.` : `${n}: „Mai ia, mamă!” ${t} are de făcut două ture.`,
  lanterna: ({ n, me }) => me ? 'Te uiți în teanc.' : `${n} vrea să se uite în teanc.`,
  cutremur: ({ n, me }) => me ? 'Amesteci teancul.' : `${n} vrea să amestece teancul.`,
  ziua: ({ n, me, t, to }) => me ? `Vrei un cadou de la ${t}.` : to ? `${n}: „E ziua mea!” Trebuie să-i dai o carte.` : `${n}: „E ziua mea!” Vrea o carte de la ${t}.`,
  doi: ({ n, me, t, to }) => me ? `Vrei o carte de la ${t}.` : to ? `${n} vrea să-ți ia o carte.` : `${n} vrea o carte de la ${t}.`,
  trei: ({ n, me, t, to, e }) => me ? who(e.name, `Îl ceri pe @ de la ${t}.`, `O ceri pe @ de la ${t}.`, `Ceri @ de la ${t}.`) : to ? who(e.name, `${n} ți-l cere pe @.`, `${n} ți-o cere pe @.`, `${n} îți cere @.`) : who(e.name, `${n} îl cere pe @ de la ${t}.`, `${n} o cere pe @ de la ${t}.`, `${n} cere @ de la ${t}.`),
  patru: ({ n, me, e }) => me ? who(e.name, 'Îl vrei înapoi pe @.', 'O vrei înapoi pe @.', 'Vrei înapoi @.') : who(e.name, `${n} îl vrea înapoi pe @.`, `${n} o vrea înapoi pe @.`, `${n} vrea înapoi @.`)
};
export const EMO = ['😂', '😱', '😡', '👏', '🤥', '❤️'];
