(() => {
  'use strict';

  /* ================= DOM REFERENCES ================= */
  const lanyardStage = document.getElementById('lanyardStage');
  const idCard = document.getElementById('idCard');
  const dragHint = document.getElementById('dragHint');

  const topAnchorGroup = document.getElementById('topAnchorGroup');
  const claspGroup = document.getElementById('claspGroup');
  const strapPaths = [
    document.getElementById('strapShadow'),
    document.getElementById('strapEdge'),
    document.getElementById('strapBody'),
    document.getElementById('strapWeave'),
    document.getElementById('strapCircuitPrimary'),
    document.getElementById('strapCircuitSecondary')
  ].filter(Boolean);

  const viewBtn = document.getElementById('viewBtn');
  const contactBtn = document.getElementById('contactBtn');
  const contactModal = document.getElementById('contactModal');
  const closeModalBtn = document.getElementById('closeModalBtn');
  const copyEmailBtn = document.getElementById('copyEmailBtn');
  const emailAddressEl = document.getElementById('emailAddress');

  /* ================= NAVIGATION & MODAL ================= */
  if (viewBtn) {
    viewBtn.addEventListener('click', () => {
      window.location.href = 'Profile.html';
    });
  }

  let modalCloseTimer = null;
  let modalOpenRaf = null;

  function getModalFocusableElements() {
    if (!contactModal) return [];
    const selector = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
    return Array.from(contactModal.querySelectorAll(selector)).filter((el) => el.offsetParent !== null);
  }

  function openModal() {
    if (!contactModal) return;
    if (modalCloseTimer) {
      clearTimeout(modalCloseTimer);
      modalCloseTimer = null;
    }
    if (modalOpenRaf !== null) {
      cancelAnimationFrame(modalOpenRaf);
      modalOpenRaf = null;
    }
    contactModal.hidden = false;
    modalOpenRaf = requestAnimationFrame(() => {
      modalOpenRaf = null;
      contactModal.classList.add('is-open');
    });
    if (closeModalBtn) {
      closeModalBtn.focus();
    }
  }

  function closeModal() {
    if (!contactModal || contactModal.hidden) return;
    if (modalOpenRaf !== null) {
      cancelAnimationFrame(modalOpenRaf);
      modalOpenRaf = null;
    }
    contactModal.classList.remove('is-open');
    modalCloseTimer = setTimeout(() => {
      contactModal.hidden = true;
      modalCloseTimer = null;
    }, 240);
    if (contactBtn) {
      contactBtn.focus();
    }
  }

  if (contactBtn) {
    contactBtn.addEventListener('click', openModal);
  }

  if (closeModalBtn) {
    closeModalBtn.addEventListener('click', closeModal);
  }

  if (contactModal) {
    contactModal.addEventListener('click', (e) => {
      if (e.target === contactModal) {
        closeModal();
      }
    });
  }

  document.addEventListener('keydown', (e) => {
    if (!contactModal || contactModal.hidden) return;

    if (e.key === 'Escape') {
      closeModal();
      return;
    }

    if (e.key === 'Tab') {
      const focusable = getModalFocusableElements();
      if (focusable.length === 0) {
        e.preventDefault();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (e.shiftKey) {
        if (document.activeElement === first || !contactModal.contains(document.activeElement)) {
          e.preventDefault();
          last.focus();
        }
      } else if (document.activeElement === last || !contactModal.contains(document.activeElement)) {
        e.preventDefault();
        first.focus();
      }
    }
  });

  if (copyEmailBtn && emailAddressEl) {
    let copyResetTimer = null;
    copyEmailBtn.addEventListener('click', async () => {
      const emailText = emailAddressEl.textContent.trim();
      let copied = false;

      if (navigator.clipboard && window.isSecureContext) {
        try {
          await navigator.clipboard.writeText(emailText);
          copied = true;
        } catch {
          copied = false;
        }
      }

      if (!copied) {
        const tempInput = document.createElement('textarea');
        tempInput.value = emailText;
        tempInput.setAttribute('readonly', '');
        tempInput.style.position = 'fixed';
        tempInput.style.opacity = '0';
        document.body.appendChild(tempInput);
        tempInput.select();
        try {
          copied = document.execCommand('copy');
        } catch {
          copied = false;
        }
        document.body.removeChild(tempInput);
      }

      const labelSpan = copyEmailBtn.querySelector('span');
      if (labelSpan) {
        labelSpan.textContent = copied ? 'Copied!' : 'Select & Copy';
      }
      if (copyResetTimer) clearTimeout(copyResetTimer);
      copyResetTimer = setTimeout(() => {
        if (labelSpan) labelSpan.textContent = 'Copy';
      }, 1800);
    });
  }

  document.querySelectorAll('a[data-placeholder="true"]').forEach((link) => {
    if (link.getAttribute('href') === '#') {
      link.addEventListener('click', (e) => {
        e.preventDefault();
      });
    }
  });

  /* ================= LANYARD PHYSICS ENGINE ================= */
  if (!lanyardStage || !idCard) return;

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const state = {
    stageWidth: 500,
    stageHeight: 700,
    cardWidth: 272,
    anchorX: 250,
    anchorY: 0,
    restLength: 168,
    maxStretch: 232,
    clipX: 250,
    clipY: 168,
    vx: 0,
    vy: 0,
    angle: 0,
    angVel: 0,
    tiltX: 0,
    tiltY: 0,
    isDragging: false,
    activePointerId: null,
    dragOffsetX: 0,
    dragOffsetY: 0,
    lastPointerTime: 0,
    hasGrabbed: false
  };

  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  function measureStage(isInitial = false) {
    const rect = lanyardStage.getBoundingClientRect();
    const prevAnchorX = state.anchorX;

    state.stageWidth = Math.max(280, rect.width || 500);
    state.stageHeight = Math.max(460, rect.height || window.innerHeight || 680);
    state.cardWidth = idCard.offsetWidth || 272;

    state.anchorX = state.stageWidth * 0.5;
    state.anchorY = 0;
    state.restLength = Math.max(110, Math.min(200, state.stageHeight * 0.24));
    state.maxStretch = state.restLength * 1.38;

    if (isInitial) {
      if (prefersReducedMotion) {
        state.clipX = state.anchorX;
        state.clipY = state.restLength;
        state.vx = 0;
        state.vy = 0;
        state.angle = 0;
      } else {
        // Subtle initial sway impulse so hanging physics is immediately noticeable
        state.clipX = state.anchorX + 34;
        state.clipY = state.restLength - 6;
        state.vx = -3.8;
        state.vy = 0.6;
        state.angle = -0.16;
        state.angVel = 0.015;
      }
    } else {
      // Preserve relative horizontal offset when container resizes
      state.clipX += state.anchorX - prevAnchorX;
      state.clipY = clamp(state.clipY, 24, state.maxStretch);
    }
  }

  function hideDragHint() {
    if (state.hasGrabbed) return;
    state.hasGrabbed = true;
    if (dragHint) {
      dragHint.classList.add('is-hidden');
    }
  }

  function constrainDraggedPoint(rawX, rawY) {
    const clampedY = Math.max(24, rawY);
    const dx = rawX - state.anchorX;
    const dy = clampedY - state.anchorY;
    const dist = Math.hypot(dx, dy);

    if (dist <= state.restLength || dist === 0) {
      return { x: rawX, y: clampedY };
    }

    // Smooth elastic resistance beyond restLength, strictly bounded by maxStretch
    const extraRoom = state.maxStretch - state.restLength;
    const over = dist - state.restLength;
    const dampedOver = extraRoom * (1 - Math.exp(-over / Math.max(1, extraRoom)));
    const newDist = Math.min(state.maxStretch, state.restLength + dampedOver);
    const scale = newDist / dist;

    return {
      x: state.anchorX + dx * scale,
      y: Math.max(24, state.anchorY + dy * scale)
    };
  }

  idCard.addEventListener('pointerdown', (e) => {
    if (state.isDragging) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.preventDefault();

    hideDragHint();
    const rect = lanyardStage.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;

    state.isDragging = true;
    state.activePointerId = e.pointerId;
    state.dragOffsetX = px - state.clipX;
    state.dragOffsetY = py - state.clipY;
    state.vx = 0;
    state.vy = 0;
    state.lastPointerTime = performance.now();

    idCard.classList.add('is-dragging');
    try {
      idCard.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture is unsupported
    }
  });

  idCard.addEventListener('pointermove', (e) => {
    if (!state.isDragging || e.pointerId !== state.activePointerId) return;

    const now = performance.now();
    const dtMs = Math.max(4, Math.min(48, now - state.lastPointerTime));
    state.lastPointerTime = now;

    const rect = lanyardStage.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;

    const target = constrainDraggedPoint(px - state.dragOffsetX, py - state.dragOffsetY);
    const stepFactor = 16.6667 / dtMs;
    const instVx = (target.x - state.clipX) * stepFactor;
    const instVy = (target.y - state.clipY) * stepFactor;

    state.vx = clamp(state.vx * 0.45 + instVx * 0.55, -28, 28);
    state.vy = clamp(state.vy * 0.45 + instVy * 0.55, -24, 24);
    state.clipX = target.x;
    state.clipY = target.y;
  });

  function clearDragState(pointerId = state.activePointerId) {
    if (!state.isDragging) return;
    state.isDragging = false;
    state.activePointerId = null;
    idCard.classList.remove('is-dragging');
    if (pointerId !== null && pointerId !== undefined) {
      try {
        if (idCard.hasPointerCapture(pointerId)) {
          idCard.releasePointerCapture(pointerId);
        }
      } catch {
        // Ignore if already released
      }
    }
  }

  function releaseCard(e) {
    if (!state.isDragging || e.pointerId !== state.activePointerId) return;
    clearDragState(e.pointerId);
  }

  idCard.addEventListener('pointerup', releaseCard);
  idCard.addEventListener('pointercancel', releaseCard);
  idCard.addEventListener('lostpointercapture', releaseCard);
  window.addEventListener('pointerup', releaseCard);
  window.addEventListener('pointercancel', releaseCard);
  window.addEventListener('blur', () => clearDragState());

  // Keyboard nudge accessibility
  idCard.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      hideDragHint();
      state.vx -= 7.5;
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      hideDragHint();
      state.vx += 7.5;
    } else if (e.key === 'ArrowDown' || e.key === ' ') {
      e.preventDefault();
      hideDragHint();
      state.vy += 6;
      state.vx += (Math.random() - 0.5) * 6;
    }
  });

  function stepPhysics(step) {
    if (state.isDragging) {
      const strapAngle = Math.atan2(state.anchorX - state.clipX, Math.max(24, state.clipY - state.anchorY));
      const dragTorque = clamp(state.vx * 0.018, -0.35, 0.35);
      const targetAngle = clamp(strapAngle + dragTorque, -0.95, 0.95);
      state.angle += (targetAngle - state.angle) * Math.min(1, 0.25 * step);
      state.angVel = 0;

      const targetTiltY = clamp((state.clipX - state.anchorX) * 0.04 + state.vx * 0.45, -12, 12);
      const targetTiltX = clamp((state.restLength - state.clipY) * 0.04 - state.vy * 0.35, -10, 10);
      state.tiltY += (targetTiltY - state.tiltY) * Math.min(1, 0.22 * step);
      state.tiltX += (targetTiltX - state.tiltX) * Math.min(1, 0.22 * step);
      return;
    }

    if (prefersReducedMotion) {
      state.clipX = state.anchorX;
      state.clipY = state.restLength;
      state.vx = 0;
      state.vy = 0;
      state.angle = 0;
      state.angVel = 0;
      state.tiltX = 0;
      state.tiltY = 0;
      return;
    }

    // Gravity
    state.vy += 0.65 * step;

    // Air damping
    const airDrag = Math.pow(0.985, step);
    state.vx *= airDrag;
    state.vy *= airDrag;

    // Integrate clip position
    state.clipX += state.vx * step;
    state.clipY += state.vy * step;

    // Keep card below top mount
    if (state.clipY < 24) {
      state.clipY = 24;
      if (state.vy < 0) state.vy *= -0.25;
    }

    // Strap tension spring when distance exceeds restLength
    const dx = state.clipX - state.anchorX;
    const dy = state.clipY - state.anchorY;
    const dist = Math.hypot(dx, dy);

    if (dist > state.restLength && dist > 0.0001) {
      const nx = dx / dist;
      const ny = dy / dist;
      const stretch = dist - state.restLength;
      const radialVel = state.vx * nx + state.vy * ny;

      const springForce = stretch * 0.28;
      const radialDamping = radialVel * 0.22;
      const pull = (springForce + radialDamping) * step;

      state.vx -= pull * nx;
      state.vy -= pull * ny;

      // Hard safety bound so strap never detaches or exceeds maxStretch
      if (dist > state.maxStretch) {
        state.clipX = state.anchorX + nx * state.maxStretch;
        state.clipY = Math.max(24, state.anchorY + ny * state.maxStretch);
        if (radialVel > 0) {
          state.vx -= radialVel * nx;
          state.vy -= radialVel * ny;
        }
      }
    }

    // Angular spring aligning badge with hanging strap + subtle inertial swing
    const strapAngle = Math.atan2(state.anchorX - state.clipX, Math.max(24, state.clipY - state.anchorY));
    const inertiaOffset = clamp(-state.vx * 0.012, -0.24, 0.24);
    const targetAngle = clamp(strapAngle + inertiaOffset, -1.05, 1.05);

    state.angVel += (targetAngle - state.angle) * 0.14 * step;
    state.angVel *= Math.pow(0.89, step);
    state.angle = clamp(state.angle + state.angVel * step, -1.1, 1.1);

    // Subtle 3D perspective settle
    const targetTiltY = clamp(state.vx * 0.35, -10, 10);
    const targetTiltX = clamp(-state.vy * 0.22, -8, 8);
    state.tiltY += (targetTiltY - state.tiltY) * Math.min(1, 0.14 * step);
    state.tiltX += (targetTiltX - state.tiltX) * Math.min(1, 0.14 * step);
  }

  function render() {
    const angleDeg = state.angle * (180 / Math.PI);
    const tx = state.clipX - state.cardWidth * 0.5;
    const ty = state.clipY;

    idCard.style.transform =
      `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) ` +
      `rotate(${angleDeg.toFixed(2)}deg) ` +
      `perspective(900px) rotateY(${state.tiltY.toFixed(2)}deg) rotateX(${state.tiltX.toFixed(2)}deg)`;

    // Position top anchor mount at (anchorX, 0)
    if (topAnchorGroup) {
      topAnchorGroup.setAttribute('transform', `translate(${state.anchorX.toFixed(2)}, 0)`);
    }

    // Position clasp hardware at (clipX, clipY) rotated with card
    if (claspGroup) {
      claspGroup.setAttribute(
        'transform',
        `translate(${state.clipX.toFixed(2)}, ${state.clipY.toFixed(2)}) rotate(${angleDeg.toFixed(2)})`
      );
    }

    // Strap enters top of clasp collar cleanly regardless of card angle
    const endX = state.clipX + 16 * Math.sin(state.angle);
    const endY = state.clipY - 16 * Math.cos(state.angle);
    const startX = state.anchorX;
    const startY = -8;

    const dx = endX - startX;
    const dy = endY - startY;
    const dist = Math.hypot(dx, dy);
    const slack = Math.max(0, 1 - dist / Math.max(1, state.restLength));

    const midX = (startX + endX) * 0.5;
    const midY = (startY + endY) * 0.5;
    const bowDir = state.clipX >= state.anchorX ? 1 : -1;
    const ctrlX = midX + bowDir * slack * 42 - state.vx * 0.75;
    const ctrlY = midY + slack * 34;

    const pathD = `M ${startX.toFixed(2)} ${startY.toFixed(2)} Q ${ctrlX.toFixed(2)} ${ctrlY.toFixed(2)} ${endX.toFixed(2)} ${endY.toFixed(2)}`;
    for (let i = 0; i < strapPaths.length; i += 1) {
      strapPaths[i].setAttribute('d', pathD);
    }
  }

  let lastFrameTime = performance.now();

  function animate(now) {
    const deltaMs = now - lastFrameTime;
    lastFrameTime = now;
    const step = clamp(deltaMs, 1, 32) / 16.6667;

    stepPhysics(step);
    render();

    requestAnimationFrame(animate);
  }

  measureStage(true);
  render();
  requestAnimationFrame(animate);

  window.addEventListener('resize', () => {
    measureStage(false);
    render();
  });
})();
