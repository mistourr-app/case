const SVG_NS = 'http://www.w3.org/2000/svg';

/**
 * One default avatar for every suspect: a head and shoulders silhouette.
 * Roles stay as text in the Case File; there are no portraits.
 */
export const SUSPECT_AVATAR_MARKUP =
  '<circle cx="12" cy="7.8" r="3.6"/><path d="M4.4 20c.2-4.1 3.6-6.6 7.6-6.6s7.4 2.5 7.6 6.6H4.4Z"/>';

export function createSuspectAvatar(className = 'suspect-avatar') {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'currentColor');
  svg.setAttribute('stroke', 'none');
  svg.setAttribute('class', className);
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  svg.innerHTML = SUSPECT_AVATAR_MARKUP;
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
