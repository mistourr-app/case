const SVG_NS = 'http://www.w3.org/2000/svg';

/**
 * Small role marks: doctor cross, gardener leaf, cook pot, driver wheel,
 * maid broom. Geometry only, no portraits.
 */
export const ROLE_ICON_MARKUP = Object.freeze({
  doctor: '<path d="M12 5v14M5 12h14"/>',
  gardener:
    '<path d="M5 19C5 11 11 5 19 5c0 8-6 14-14 14Z"/><path d="M5 19l8-8"/>',
  cook:
    '<path d="M5 10h14v5a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4Z"/><path d="M3 10h2M19 10h2M8 7h8M10 4h4"/>',
  driver:
    '<path d="M12 5a7 7 0 1 0 0 14a7 7 0 0 0 0-14Z"/><path d="M12 5v5M6 15l4-2M18 15l-4-2"/>',
  maid:
    '<path d="M15 4l5 5M4 20l6-6 4 4-6 6Z"/><path d="M12 8l4 4"/>',
});

export function roleIconMarkup(role) {
  return ROLE_ICON_MARKUP[role] || '<circle cx="12" cy="12" r="3"/>';
}

export function createRoleIcon(role, className = 'role-icon') {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.7');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('class', className);
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  svg.innerHTML = roleIconMarkup(role);
  return svg;
}

export function createSuspectMonogram(name, className = 'cell__monogram') {
  const span = document.createElement('span');
  span.className = className;
  span.textContent = (name || '?').charAt(0).toUpperCase();
  span.setAttribute('aria-hidden', 'true');
  return span;
}

export function createLockIcon(className = 'cell__lock') {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.6');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('class', className);
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');

  const body = document.createElementNS(SVG_NS, 'rect');
  body.setAttribute('x', '5');
  body.setAttribute('y', '10');
  body.setAttribute('width', '14');
  body.setAttribute('height', '10');
  svg.appendChild(body);

  const shackle = document.createElementNS(SVG_NS, 'path');
  shackle.setAttribute('d', 'M8 10V7a4 4 0 0 1 8 0v3');
  svg.appendChild(shackle);

  return svg;
}

export function createSearchIcon(className = 'cell__icon') {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('class', className);
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');

  const circle = document.createElementNS(SVG_NS, 'circle');
  circle.setAttribute('cx', '10.5');
  circle.setAttribute('cy', '10.5');
  circle.setAttribute('r', '6.25');
  svg.appendChild(circle);

  const line = document.createElementNS(SVG_NS, 'path');
  line.setAttribute('d', 'm15.4 15.4 5.1 5.1');
  svg.appendChild(line);

  return svg;
}
