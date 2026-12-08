const SVG_NS = 'http://www.w3.org/2000/svg';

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
