import { PLAYER_COLORS } from './types';
import { sounds } from './audio';

export interface UIEventHandlers {
  onRestart: () => void;
  onNextLevel: () => void;
  onSelectLevel: (level: number) => void;
}

export class UIManager {
  private overlayContainer!: HTMLElement;
  private startPrompt!: HTMLElement;
  private hudContainer!: HTMLElement;
  private levelBadge!: HTMLElement;
  private levelNameTag!: HTMLElement;
  private prevLevelBtn!: HTMLButtonElement;
  private nextLevelBtn!: HTMLButtonElement;
  private soundButton!: HTMLElement;
  private restartButton!: HTMLElement;
  private progressBarContainer!: HTMLElement;
  private playerTrackPointers: HTMLElement[] = [];
  private endModal!: HTMLElement;
  private endTitle!: HTMLElement;
  private endSubtitle!: HTMLElement;
  private endRanksContainer!: HTMLElement;
  private endActionButton!: HTMLElement;

  private currentLevelNum: number = 1;
  private handlers: UIEventHandlers;

  constructor(handlers: UIEventHandlers) {
    this.handlers = handlers;
    this.createUI();
  }

  private createUI() {
    this.overlayContainer = document.createElement('div');
    this.overlayContainer.id = 'ui-root';
    this.overlayContainer.className = 'ui-interactive';

    // 1. Top HUD
    this.hudContainer = document.createElement('div');
    this.hudContainer.id = 'hud-container';

    // Level Selector Widget (with Prev/Next arrows)
    const levelWidget = document.createElement('div');
    levelWidget.id = 'level-widget';

    this.prevLevelBtn = document.createElement('button');
    this.prevLevelBtn.className = 'level-arrow-btn';
    this.prevLevelBtn.innerHTML = '◀';
    this.prevLevelBtn.title = 'Vorig level';
    this.prevLevelBtn.onclick = (e) => {
      e.stopPropagation();
      if (this.currentLevelNum > 1) {
        this.currentLevelNum--;
        this.handlers.onSelectLevel(this.currentLevelNum);
      }
    };

    this.levelBadge = document.createElement('div');
    this.levelBadge.id = 'level-badge';
    this.levelBadge.innerHTML = `
      <div class="level-badge-inner">
        <span class="level-label">LEVEL</span> <span id="level-num">1</span>
      </div>
      <span id="level-name-tag">Ladder Rush</span>
    `;

    this.nextLevelBtn = document.createElement('button');
    this.nextLevelBtn.className = 'level-arrow-btn';
    this.nextLevelBtn.innerHTML = '▶';
    this.nextLevelBtn.title = 'Volgend level';
    this.nextLevelBtn.onclick = (e) => {
      e.stopPropagation();
      this.currentLevelNum++;
      this.handlers.onSelectLevel(this.currentLevelNum);
    };

    levelWidget.appendChild(this.prevLevelBtn);
    levelWidget.appendChild(this.levelBadge);
    levelWidget.appendChild(this.nextLevelBtn);

    // Progress Bar Track
    this.progressBarContainer = document.createElement('div');
    this.progressBarContainer.id = 'progress-track-container';
    this.progressBarContainer.innerHTML = `
      <div class="track-bg">
        <div class="track-line"></div>
        <div class="track-flag">🏁</div>
      </div>
    `;

    // 4 Player Avatars on Progress Track
    for (let i = 0; i < 4; i++) {
      const pointer = document.createElement('div');
      pointer.className = 'track-pointer';
      pointer.style.backgroundColor = PLAYER_COLORS[i].css;
      pointer.innerHTML = i === 0 ? '👤' : '🤖';
      this.progressBarContainer.querySelector('.track-bg')!.appendChild(pointer);
      this.playerTrackPointers.push(pointer);
    }

    // Top Right Controls (Sound & Restart)
    const topControls = document.createElement('div');
    topControls.id = 'top-controls';

    this.soundButton = document.createElement('button');
    this.soundButton.id = 'btn-sound';
    this.soundButton.className = 'icon-btn';
    this.soundButton.title = 'Geluid aan/uit';
    this.soundButton.innerHTML = `🔊`;
    this.soundButton.onclick = (e) => {
      e.stopPropagation();
      const enabled = sounds.toggleMute();
      this.soundButton.innerHTML = enabled ? `🔊` : `🔇`;
    };

    this.restartButton = document.createElement('button');
    this.restartButton.id = 'btn-restart';
    this.restartButton.className = 'icon-btn';
    this.restartButton.title = 'Opnieuw beginnen';
    this.restartButton.innerHTML = `🔄`;
    this.restartButton.onclick = (e) => {
      e.stopPropagation();
      this.handlers.onRestart();
    };

    topControls.appendChild(this.soundButton);
    topControls.appendChild(this.restartButton);

    this.hudContainer.appendChild(levelWidget);
    this.hudContainer.appendChild(this.progressBarContainer);
    this.hudContainer.appendChild(topControls);
    this.overlayContainer.appendChild(this.hudContainer);

    // 2. Start Prompt (animated guide)
    this.startPrompt = document.createElement('div');
    this.startPrompt.id = 'start-prompt';
    this.startPrompt.innerHTML = `
      <div class="drag-guide">
        <div class="hand-icon">👆</div>
        <p class="guide-text">Sleep om te bewegen / WASD</p>
      </div>
    `;
    this.overlayContainer.appendChild(this.startPrompt);

    // 3. End Modal (Victory / Defeat)
    this.endModal = document.createElement('div');
    this.endModal.id = 'end-modal';
    this.endModal.style.display = 'none';
    this.endModal.innerHTML = `
      <div class="modal-card">
        <h1 id="end-title" class="victory-title">GEWONNEN!</h1>
        <p id="end-subtitle">Geweldige race!</p>
        <div id="end-ranks" class="ranks-container"></div>
        <button id="end-action-btn" class="action-btn">VOLGEND LEVEL</button>
      </div>
    `;
    this.overlayContainer.appendChild(this.endModal);

    document.body.appendChild(this.overlayContainer);

    this.endTitle = this.endModal.querySelector('#end-title')!;
    this.endSubtitle = this.endModal.querySelector('#end-subtitle')!;
    this.endRanksContainer = this.endModal.querySelector('#end-ranks')!;
    this.endActionButton = this.endModal.querySelector('#end-action-btn')!;

    this.endActionButton.onclick = (e) => {
      e.stopPropagation();
      this.hideEndModal();
      if (this.endActionButton.dataset.action === 'next') {
        this.handlers.onNextLevel();
      } else {
        this.handlers.onRestart();
      }
    };
  }

  public hideStartPrompt() {
    if (this.startPrompt.style.display !== 'none') {
      this.startPrompt.style.opacity = '0';
      setTimeout(() => {
        this.startPrompt.style.display = 'none';
      }, 300);
    }
  }

  public showStartPrompt() {
    this.startPrompt.style.display = 'flex';
    this.startPrompt.style.opacity = '1';
  }

  public setLevel(level: number, name?: string) {
    this.currentLevelNum = level;
    const el = document.getElementById('level-num');
    if (el) el.innerText = level.toString();
    const tag = document.getElementById('level-name-tag');
    if (tag && name) tag.innerText = name;
  }

  public updateTrackProgress(playerZPositions: number[], maxZ: number) {
    for (let i = 0; i < this.playerTrackPointers.length && i < playerZPositions.length; i++) {
      const z = playerZPositions[i];
      const progress = Math.min(Math.max(z / maxZ, 0), 1.0);
      const percent = progress * 100;
      this.playerTrackPointers[i].style.left = `${percent}%`;
    }
  }

  public showEndModal(isVictory: boolean, rankings: { id: number; name: string; color: string }[]) {
    this.endModal.style.display = 'flex';

    if (isVictory) {
      this.endTitle.innerText = '🏆 GEWONNEN! 🏆';
      this.endTitle.className = 'victory-title';
      this.endSubtitle.innerText = 'Je hebt als 1e de finish bereikt!';
      this.endActionButton.innerText = 'VOLGEND LEVEL ➔';
      this.endActionButton.className = 'action-btn victory-btn';
      this.endActionButton.dataset.action = 'next';
    } else {
      this.endTitle.innerText = 'VERLOREN!';
      this.endTitle.className = 'defeat-title';
      this.endSubtitle.innerText = 'Een tegenstander was je net voor!';
      this.endActionButton.innerText = 'OPNIEUW PROBEREN 🔄';
      this.endActionButton.className = 'action-btn defeat-btn';
      this.endActionButton.dataset.action = 'retry';
    }

    // Render podium rankings list
    this.endRanksContainer.innerHTML = '';
    const medals = ['🥇', '🥈', '🥉', '4️⃣'];
    rankings.forEach((r, idx) => {
      const row = document.createElement('div');
      row.className = `rank-row ${r.id === 0 ? 'rank-row-player' : ''}`;
      row.innerHTML = `
        <span class="rank-medal">${medals[idx]}</span>
        <span class="rank-dot" style="background-color: ${r.color}"></span>
        <span class="rank-name">${r.id === 0 ? 'Jij (Speler)' : r.name}</span>
        <span class="rank-pos">#${idx + 1}</span>
      `;
      this.endRanksContainer.appendChild(row);
    });
  }

  public hideEndModal() {
    this.endModal.style.display = 'none';
  }
}
