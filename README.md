# 🏃 Bridge Race 3D

Een 3D-remake van het hyper-casual mobiele spel **Bridge Race**, gebouwd met **Three.js**, **Vite** en **TypeScript**. Alle 3D-modellen, animaties en geluidseffecten worden 100% procedureel gegenereerd in code en via de **Web Audio API** — zonder externe assets.

🎮 **Speel direct**: [https://ngd6rjsh49-bot.github.io/bridge-race-3d/](https://ngd6rjsh49-bot.github.io/bridge-race-3d/)

---

## 🌟 Belangrijkste functionaliteiten

- **Volledig procedurele graphics**: Zwevende eilanden, water shaders met dynamische golven, geometrische stickman-mannequins, dynamische ladderbuizen en rungs.
- **Wiskundige Web Audio synthesizer**: Oplopende pickup-combo's, rhythmische trapklikken, metalen ladderrung-clangs, knockback-bonken en vrolijke fanfare.
- **Dynamische rugstapel (Physics sway)**: Realtime inertie en curve-doorbuiging van gedragen stenen bij sprinten en draaien.
- **Spannende levelmechanieken**:
  - **Traditionele trappen**: Vul traptreden met eigen blokken om platformen te overbruggen.
  - **Verticale klimladders**: Leg laddersporten en zie je personage omhoog klauteren met specifieke klim-animaties.
  - **Vermenigvuldigings- & Modifierpoorten**: Loop door poorten zoals `+6`, `-7`, `+4` of `-5` om direct blokken te winnen of verliezen.
  - **PvP Stun & Knockback**: Bots tegenstanders met minder blokken omver; hun blokken veranderen in neutrale grijze stenen die iedereen kan grijpen.
- **Slimme AI Tegenstanders**: Autonome bots die zelfstandig blokken verzamelen, trappen bouwen, ladders beklimmen en poorten tactisch benutten.
- **Level Switcher**: Schakel tussen 4 unieke levels (o.a. Ladder Rush, Double Ladders, Extreme Climber) via de interactieve UI (`◀ LEVEL ▶`).
- **Responsive besturing**: Touch/muis virtuele joystick én volledige desktopondersteuning (WASD / pijltjestoetsen).

---

## 🛠️ Lokale Installatie & Ontwikkeling

```bash
# Repository klonen
git clone https://github.com/ngd6rjsh49-bot/bridge-race-3d.git
cd bridge-race-3d

# Dependencies installeren
npm install

# Lokale dev-server starten
npm run dev

# Productie-bundel bouwen
npm run build
```
