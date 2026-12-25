# Capac

Joc de cărți online, de jucat cu fratele sau cu prietenii: **https://andrei1000z.github.io/capac/**

Trageți pe rând câte o carte din teanc. Cine trage bomba și n-are capac sare în aer. Ultimul rămas câștigă.

## Cum se joacă

- **Prima oară:** „Joacă cu prietenii”, apoi trimiți linkul, arăți codul QR sau spui codul de pe cărți.
- **De a doua oară:** pe ecranul de start apare „Joacă cu …” și intrați amândoi la aceeași masă, cu scorul păstrat. Nu mai trebuie alt link.
- **Singur:** cu trei boți, merge și fără net.

Merge de la 2 la 8 jucători. Regulile complete sunt în joc, la semnul de întrebare.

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
