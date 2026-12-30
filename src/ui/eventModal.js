/**
 * TAHASTAN - Karanlık Fantezi Olay Seçim Kartı (Dokunmatik Modal)
 */

import { applyEventOutcome } from '../core/survival.js';
import { saveGameState } from '../core/storage.js';

export function createEventModal(state, { onStateChange }) {
  const modal = document.getElementById('event-modal');
  const elEyebrow = document.getElementById('event-eyebrow');
  const elTitle = document.getElementById('event-title');
  const elDesc = document.getElementById('event-desc');
  const elChoices = document.getElementById('event-choices');
  const elResult = document.getElementById('event-result');

  function open(eventData) {
    state.modalOpen = true;
    state.time.isWaitingToggle = false;
    state.time.isWaitingHold = false;

    elEyebrow.textContent = eventData.eyebrow || 'KARANLIK OLAY';
    elTitle.textContent = eventData.title;
    elDesc.textContent = eventData.description;
    elResult.classList.add('hidden');
    elResult.innerHTML = '';
    elChoices.classList.remove('hidden');

    elChoices.innerHTML = eventData.choices
      .map((choice, idx) => {
        const req = choice.requires || {};
        const lackingFood = req.food && state.food < req.food;
        const lackingGold = req.gold && state.gold < req.gold;
        const disabled = lackingFood || lackingGold;
        const reqNote = lackingFood
          ? `Yetersiz erzak (${req.food} gerekli)`
          : lackingGold
            ? `Yetersiz altın (${req.gold} gerekli)`
            : choice.hint || '';

        return `
          <button type="button" class="choice-card" data-choice-idx="${idx}" ${disabled ? 'disabled' : ''}>
            <strong>${choice.label}</strong>
            <span>${reqNote}</span>
          </button>
        `;
      })
      .join('');

    elChoices.querySelectorAll('[data-choice-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const choice = eventData.choices[Number(btn.dataset.choiceIdx)];
        resolveChoice(choice);
      });
    });

    modal.classList.remove('hidden');
  }

  function resolveChoice(choice) {
    const outcome = pickWeightedOutcome(choice.outcomes);
    const badges = applyEventOutcome(state, outcome);

    elChoices.classList.add('hidden');
    elResult.classList.remove('hidden');
    elResult.innerHTML = `
      <p class="event-outcome-text">${outcome.text}</p>
      <div class="outcome-badges">
        ${badges.map((b) => `<span class="tag">${b}</span>`).join('')}
      </div>
      <button type="button" id="btn-event-continue" class="primary-btn">Yola Devam Et</button>
    `;

    saveGameState(state);
    onStateChange?.();

    document.getElementById('btn-event-continue')?.addEventListener('click', close);
  }

  function close() {
    modal.classList.add('hidden');
    state.modalOpen = false;
    onStateChange?.();
  }

  return {
    open,
    close,
  };
}

function pickWeightedOutcome(outcomes) {
  const total = outcomes.reduce((sum, o) => sum + (o.weight || 1), 0);
  let r = Math.random() * total;
  for (const o of outcomes) {
    r -= o.weight || 1;
    if (r <= 0) return o;
  }
  return outcomes[0];
}
