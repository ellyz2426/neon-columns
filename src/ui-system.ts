// UI system for Neon Columns VR
import {
  createSystem, PanelUI, PanelDocument, UIKitDocument, UIKit, eq, Entity,
} from '@iwsdk/core';
import { Vector3 } from '@iwsdk/core';
import {
  state, stats, achievements, startGame, saveSettings, on, emit, GameMode, Difficulty,
} from './game-system';

type PN = 'menu' | 'hud' | 'results' | 'pause' | 'settings' | 'stats' | 'achievements' | 'tutorial';

export class UISystem extends createSystem({
  menuP: { required: [PanelUI, PanelDocument], where: [eq(PanelUI, 'config', './ui/menu.json')] },
  hudP: { required: [PanelUI, PanelDocument], where: [eq(PanelUI, 'config', './ui/hud.json')] },
  resultsP: { required: [PanelUI, PanelDocument], where: [eq(PanelUI, 'config', './ui/results.json')] },
  pauseP: { required: [PanelUI, PanelDocument], where: [eq(PanelUI, 'config', './ui/pause.json')] },
  settingsP: { required: [PanelUI, PanelDocument], where: [eq(PanelUI, 'config', './ui/settings.json')] },
  statsP: { required: [PanelUI, PanelDocument], where: [eq(PanelUI, 'config', './ui/stats.json')] },
  achP: { required: [PanelUI, PanelDocument], where: [eq(PanelUI, 'config', './ui/achievements.json')] },
  tutP: { required: [PanelUI, PanelDocument], where: [eq(PanelUI, 'config', './ui/tutorial.json')] },
}) {
  private docs: Partial<Record<PN, UIKitDocument>> = {};
  private ents: Partial<Record<PN, Entity>> = {};
  private diff: Difficulty = 'medium';
  private achPage = 0;

  init() {
    const mk = (name: PN, cfg: string, pos: Vector3, vis: boolean) => {
      const e = this.world.createTransformEntity();
      e.object3D!.position.copy(pos);
      e.addComponent(PanelUI, { config: cfg });
      if (!vis) e.object3D!.visible = false;
      this.ents[name] = e;
    };
    mk('menu', './ui/menu.json', new Vector3(0, 0.5, -2.0), true);
    mk('hud', './ui/hud.json', new Vector3(-0.55, 0.5, -1.8), false);
    mk('results', './ui/results.json', new Vector3(0, 0.5, -1.9), false);
    mk('pause', './ui/pause.json', new Vector3(0, 0.5, -1.9), false);
    mk('settings', './ui/settings.json', new Vector3(0, 0.5, -1.9), false);
    mk('stats', './ui/stats.json', new Vector3(0, 0.5, -1.9), false);
    mk('achievements', './ui/achievements.json', new Vector3(0, 0.5, -1.9), false);
    mk('tutorial', './ui/tutorial.json', new Vector3(0, 0.5, -1.9), false);

    this.queries.menuP.subscribe('qualify', (e) => this.ready('menu', e));
    this.queries.hudP.subscribe('qualify', (e) => this.ready('hud', e));
    this.queries.resultsP.subscribe('qualify', (e) => this.ready('results', e));
    this.queries.pauseP.subscribe('qualify', (e) => this.ready('pause', e));
    this.queries.settingsP.subscribe('qualify', (e) => this.ready('settings', e));
    this.queries.statsP.subscribe('qualify', (e) => this.ready('stats', e));
    this.queries.achP.subscribe('qualify', (e) => this.ready('achievements', e));
    this.queries.tutP.subscribe('qualify', (e) => this.ready('tutorial', e));

    on('game_start', () => this.onStart());
    on('game_over', () => this.onOver());
    on('pause', () => this.show('pause'));
    on('unpause', () => this.hide('pause'));
  }

  private ready(name: PN, entity: Entity): void {
    const doc = entity.getValue(PanelDocument, 'document') as UIKitDocument | undefined;
    if (!doc) return;
    this.docs[name] = doc;
    if (name === 'menu') this.wireMenu(doc);
    else if (name === 'results') this.wireResults(doc);
    else if (name === 'pause') this.wirePause(doc);
    else if (name === 'settings') this.wireSettings(doc);
    else if (name === 'achievements') this.wireAch(doc);
    else if (name === 'tutorial') {
      const b = doc.getElementById('btn-close-tutorial') as UIKit.Text | undefined;
      b?.addEventListener('click', () => this.hide('tutorial'));
    }
    else if (name === 'stats') {
      const b = doc.getElementById('btn-close-stats') as UIKit.Text | undefined;
      b?.addEventListener('click', () => this.hide('stats'));
    }
    this.updateBest();
  }

  private wireMenu(doc: UIKitDocument): void {
    for (const m of ['classic','speed','zen','challenge'] as GameMode[]) {
      const b = doc.getElementById(`btn-${m}`) as UIKit.Text | undefined;
      b?.addEventListener('click', () => startGame(m, this.diff));
    }
    for (const d of ['easy','medium','hard'] as Difficulty[]) {
      const b = doc.getElementById(`diff-${d}`) as UIKit.Text | undefined;
      b?.addEventListener('click', () => { this.diff = d; this.updateDiffDisp(); });
    }
    const bs = doc.getElementById('btn-settings') as UIKit.Text | undefined;
    bs?.addEventListener('click', () => this.show('settings'));
    const bt = doc.getElementById('btn-stats') as UIKit.Text | undefined;
    bt?.addEventListener('click', () => { this.updateStats(); this.show('stats'); });
    const ba = doc.getElementById('btn-achievements') as UIKit.Text | undefined;
    ba?.addEventListener('click', () => { this.updateAch(); this.show('achievements'); });
    const bh = doc.getElementById('btn-tutorial') as UIKit.Text | undefined;
    bh?.addEventListener('click', () => this.show('tutorial'));
  }

  private wireResults(doc: UIKitDocument): void {
    (doc.getElementById('btn-retry') as UIKit.Text | undefined)?.addEventListener('click', () => { this.hide('results'); startGame(state.mode, state.difficulty); });
    (doc.getElementById('btn-menu') as UIKit.Text | undefined)?.addEventListener('click', () => { this.hide('results'); this.show('menu'); });
  }

  private wirePause(doc: UIKitDocument): void {
    (doc.getElementById('btn-resume') as UIKit.Text | undefined)?.addEventListener('click', () => { state.paused = false; emit('unpause'); });
    (doc.getElementById('btn-restart') as UIKit.Text | undefined)?.addEventListener('click', () => { this.hide('pause'); startGame(state.mode, state.difficulty); });
    (doc.getElementById('btn-quit') as UIKit.Text | undefined)?.addEventListener('click', () => { state.playing = false; state.paused = false; this.hide('pause'); this.show('menu'); });
  }

  private wireSettings(doc: UIKitDocument): void {
    const bs = doc.getElementById('btn-sound') as UIKit.Text | undefined;
    bs?.addEventListener('click', () => { state.soundEnabled = !state.soundEnabled; bs.setProperties({ text: state.soundEnabled ? 'ON' : 'OFF' }); saveSettings(); });
    const bm = doc.getElementById('btn-music') as UIKit.Text | undefined;
    bm?.addEventListener('click', () => { state.musicEnabled = !state.musicEnabled; bm.setProperties({ text: state.musicEnabled ? 'ON' : 'OFF' }); saveSettings(); });
    for (const s of ['cyan','green','magenta','gold']) {
      const b = doc.getElementById(`scheme-${s}`) as UIKit.Text | undefined;
      b?.addEventListener('click', () => { state.colorScheme = s; saveSettings(); });
    }
    (doc.getElementById('btn-close-settings') as UIKit.Text | undefined)?.addEventListener('click', () => this.hide('settings'));
  }

  private wireAch(doc: UIKitDocument): void {
    (doc.getElementById('btn-prev') as UIKit.Text | undefined)?.addEventListener('click', () => { if (this.achPage > 0) { this.achPage--; this.updateAch(); } });
    (doc.getElementById('btn-next') as UIKit.Text | undefined)?.addEventListener('click', () => { if (this.achPage < 1) { this.achPage++; this.updateAch(); } });
    (doc.getElementById('btn-close-ach') as UIKit.Text | undefined)?.addEventListener('click', () => this.hide('achievements'));
  }

  private show(n: PN): void { const e = this.ents[n]; if (e?.object3D) e.object3D.visible = true; }
  private hide(n: PN): void { const e = this.ents[n]; if (e?.object3D) e.object3D.visible = false; }

  private updateDiffDisp(): void {
    const doc = this.docs.menu; if (!doc) return;
    for (const d of ['easy','medium','hard'] as Difficulty[]) {
      const b = doc.getElementById(`diff-${d}`) as UIKit.Text | undefined;
      b?.setProperties({ color: d === this.diff ? '#00ffff' : '#888888', borderColor: d === this.diff ? '#00ffff' : '#333344' });
    }
  }

  private updateBest(): void {
    const el = this.docs.menu?.getElementById('best-score') as UIKit.Text | undefined;
    el?.setProperties({ text: `Best: ${stats.bestScore.toLocaleString()}` });
  }

  private updateStats(): void {
    const d = this.docs.stats; if (!d) return;
    const t = (id: string, text: string) => (d.getElementById(id) as UIKit.Text | undefined)?.setProperties({ text });
    t('s-played', String(stats.gamesPlayed)); t('s-best', stats.bestScore.toLocaleString());
    t('s-level', String(stats.bestLevel)); t('s-chain', String(stats.longestChain));
    t('s-gems', stats.totalGems.toLocaleString()); t('s-lines', stats.totalLines.toLocaleString());
    t('s-total', stats.totalScore.toLocaleString());
    t('s-classic', (stats.byMode.classic?.bestScore||0).toLocaleString());
    t('s-speed', (stats.byMode.speed?.bestScore||0).toLocaleString());
    t('s-zen', (stats.byMode.zen?.bestScore||0).toLocaleString());
    t('s-challenge', (stats.byMode.challenge?.bestScore||0).toLocaleString());
  }

  private updateAch(): void {
    const d = this.docs.achievements; if (!d) return;
    const u = achievements.filter(a => a.unlocked).length;
    (d.getElementById('progress') as UIKit.Text | undefined)?.setProperties({ text: `${u} / ${achievements.length} unlocked` });
    (d.getElementById('page-info') as UIKit.Text | undefined)?.setProperties({ text: `Page ${this.achPage+1} / 2` });
    const start = this.achPage * 10;
    for (let i = 0; i < 10; i++) {
      const a = achievements[start+i];
      const el = d.getElementById(`ach-${i}`) as UIKit.Text | undefined;
      if (el && a) el.setProperties({ text: `${a.unlocked?'*':'--'} ${a.name}: ${a.desc}`, color: a.unlocked ? '#ffcc00' : '#666688' });
      else if (el) el.setProperties({ text: '' });
    }
  }

  private updateResults(): void {
    const d = this.docs.results; if (!d) return;
    const t = (id: string, text: string) => (d.getElementById(id) as UIKit.Text | undefined)?.setProperties({ text });
    t('final-score', state.score.toLocaleString()); t('r-level', String(state.level));
    t('r-lines', String(state.linesCleared)); t('r-gems', String(state.totalGemsCleared));
    t('r-chain', String(state.maxCombo));
    const ratio = state.score / Math.max(1, state.level * 500);
    t('r-stars', ratio >= 2 ? '***' : ratio >= 1 ? '**' : '*');
  }

  private onStart(): void {
    for (const n of ['menu','results','settings','stats','achievements','tutorial','pause'] as PN[]) this.hide(n);
    this.show('hud');
  }

  private onOver(): void {
    this.hide('hud'); this.updateResults(); this.show('results'); this.updateBest();
  }

  private updateHUD(): void {
    const d = this.docs.hud; if (!d) return;
    const t = (id: string, text: string) => (d.getElementById(id) as UIKit.Text | undefined)?.setProperties({ text });
    t('score', state.score.toLocaleString()); t('level', String(state.level)); t('lines', String(state.linesCleared));
    const mn: Record<string,string> = { classic:'Classic', speed:'Speed', zen:'Zen', challenge:'Challenge' };
    const dn: Record<string,string> = { easy:'Easy', medium:'Medium', hard:'Hard' };
    t('mode-info', `${mn[state.mode]} - ${dn[state.difficulty]}`);
    if (state.mode === 'speed') {
      const r = Math.max(0, state.speedTimeLimit - state.elapsedTime);
      t('timer-info', `${Math.floor(r/60)}:${Math.floor(r%60).toString().padStart(2,'0')}`);
    } else if (state.mode === 'challenge') {
      t('timer-info', `Moves: ${state.challengeMovesLeft}`);
    } else {
      t('timer-info', `${Math.floor(state.elapsedTime/60)}:${Math.floor(state.elapsedTime%60).toString().padStart(2,'0')}`);
    }
    t('chain-info', state.chainCount > 1 ? `Chain x${state.chainCount}!` : '');
  }

  update() {
    if (state.playing && !state.paused && !state.gameOver) this.updateHUD();
  }
}
