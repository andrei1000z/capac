# Capac

Joc de cărți online pentru 2–8 prieteni, fiecare pe telefonul sau laptopul lui: **https://andrei1000z.github.io/capac/**

Pe raft sunt borcane închise. La rândul tău iei unul de la un capăt, din stânga sau din dreapta. În cele mai multe găsești o carte, dar câteva sunt stricate și sar în aer. Ultimul rămas la masă câștigă. Titlul se citește la fel din ambele capete, ca raftul.

## Cum se joacă

- **Cu prietenii:** apeși „Joacă cu prietenii” și trimiți linkul, arăți codul QR sau spui codul de pe borcane. Locurile goale pot fi luate de boți.
- **Singur:** trei boți, merge și fără net.

Regulile complete sunt în joc, la semnul de întrebare.

## Cum e făcut

Site static, fără server. Un telefon ține cărțile și trimite celorlalți doar ce au voie să vadă; dacă dispare, partida trece pe alt telefon. Mesajele merg criptate prin servere publice MQTT, mai multe deodată, ca să nu conteze dacă pică unul. E făcut pentru prieteni: cineva care umblă prin cod ar putea trișa.

| Fișier | Ce face |
| --- | --- |
| `src/engine.js` | regulile |
| `src/bot.js` | boții |
| `src/room.js`, `src/net.js` | masa online, reconectarea, mesajele |
| `src/table.js`, `src/motion.js` | masa de joc și mișcarea |
| `src/art.js`, `src/sound.js` | desenele și sunetele, făcute din cod |
| `src/text.js` | toate textele |

```bash
npm install
npm run build   # face joc.js, stil.css și index.html din src/
npm test        # mii de partide între boți, ca să verifice regulile
```

GitHub Pages servește direct ramura `main`, deci după `build` trebuie urcate și fișierele generate.

Fontul e [Gabarito](https://github.com/naipefoundry/gabarito) (OFL, vezi `fonts/OFL.txt`), codul QR e făcut cu [uqr](https://github.com/unjs/uqr) (MIT, vezi `licente.txt`).
