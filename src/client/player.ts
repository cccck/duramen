const SPEEDS = [1, 1.25, 1.5, 0.85];
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

class WoodPlayer extends HTMLElement {
  connectedCallback() {
    const audio = this.querySelector('audio')!;
    const toggle = this.querySelector<HTMLButtonElement>('.player-toggle')!;
    const range = this.querySelector<HTMLInputElement>('input[type=range]')!;
    const now = this.querySelector('[data-now]')!;
    const speed = this.querySelector<HTMLButtonElement>('.player-speed')!;
    const error = this.querySelector<HTMLElement>('.player-error')!;
    const name = this.querySelector('.player-title')!.textContent!;
    let dragging = false;

    const show = (seconds: number) => {
      now.textContent = clock(seconds);
      range.setAttribute('aria-valuetext', clock(seconds));
      range.style.setProperty('--done', `${(100 * seconds) / Number(range.max)}%`);
    };
    toggle.addEventListener('click', () => {
      error.hidden = true;
      // After a failed load the file has to be asked for again; the place is kept.
      if (audio.error) { const at = audio.currentTime; audio.load(); audio.currentTime = at; }
      if (audio.paused) audio.play().catch((e) => { if (e.name !== 'AbortError') error.hidden = false; });
      else audio.pause();
    });
    audio.addEventListener('play', () => {
      document.querySelectorAll('audio').forEach((other) => { if (other !== audio) other.pause(); });
      this.classList.add('playing');
      toggle.setAttribute('aria-label', `${this.dataset.pause}: ${name}`);
    });
    for (const event of ['pause', 'ended']) {
      audio.addEventListener(event, () => {
        this.classList.remove('playing');
        toggle.setAttribute('aria-label', `${this.dataset.play}: ${name}`);
      });
    }
    audio.addEventListener('loadedmetadata', () => { if (Number.isFinite(audio.duration)) range.max = String(Math.round(audio.duration)); });
    audio.addEventListener('timeupdate', () => {
      if (dragging) return;
      range.value = String(audio.currentTime);
      show(audio.currentTime);
    });
    audio.addEventListener('error', () => { error.hidden = false; });
    range.addEventListener('input', () => { dragging = true; show(Number(range.value)); });
    // A knob let go where it was picked up sends no "change".
    const drop = () => { if (dragging) { audio.currentTime = Number(range.value); dragging = false; } };
    for (const event of ['change', 'pointerup', 'pointercancel', 'blur']) range.addEventListener(event, drop);
    speed.addEventListener('click', () => {
      audio.playbackRate = SPEEDS[(SPEEDS.indexOf(audio.playbackRate) + 1) % SPEEDS.length];
      speed.querySelector('[data-rate]')!.textContent = `${audio.playbackRate.toLocaleString(document.documentElement.lang)}×`;
    });
  }
}
if (!customElements.get('wood-player')) customElements.define('wood-player', WoodPlayer);
