// Five line drawings for the menu.
const DRAWN = {
  meetings: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 2.8v4M16 2.8v4"/>',
  hours: '<circle cx="12" cy="12" r="8.7"/><path d="M12 7v5.2l3.4 2"/>',
  visits: '<path d="M4 20.5V13M9.4 20.5V4M14.7 20.5v-6M20 20.5V8.5"/>',
  edit: '<path d="M4 20l1-4.4L16.4 4.2a2 2 0 0 1 2.8 0l.6.6a2 2 0 0 1 0 2.8L8.4 19z"/><path d="M14.3 6.4l3.3 3.3"/>',
  phone: '<rect x="6.5" y="2.8" width="11" height="18.4" rx="2.6"/><path d="M10.6 18.2h2.8"/>',
}
export function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('aria-hidden', 'true'); svg.innerHTML = DRAWN[name]
  return svg
}
