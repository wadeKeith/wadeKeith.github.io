'use strict';
function robot(a){
  const seed=idHue(a.id), awake=running(a);
  const antenna=[
    '<path d="M25 14V7" stroke="currentColor" stroke-width="2.5"/><circle class="beacon" cx="25" cy="5" r="3"/>',
    '<path d="M9 18 6 5 17 13M41 18 44 5 33 13"/><path d="m10 14-1-4 5 4m26 0 1-4-5 4" fill="#513340"/>',
    '<path d="M13 15V8H7V4m30 11V8h6V4" stroke="currentColor" stroke-width="2.4" fill="none"/><circle class="beacon" cx="7" cy="4" r="3"/><circle class="beacon" cx="43" cy="4" r="3"/>',
    '<path d="M17 14 24 3h6l-2 10" /><rect x="37" y="9" width="6" height="10" rx="2"/>'
  ][seed%4];
  const eyes=awake?[
    '<rect x="15" y="22" width="4" height="7" rx="2"/><rect x="31" y="22" width="4" height="7" rx="2"/>',
    '<path d="m14 24 4 3-4 3m22-6-4 3 4 3" stroke="currentColor" stroke-width="2.4" fill="none"/>',
    '<path d="M14 28q3-8 6 0m10 0q3-8 6 0" stroke="currentColor" stroke-width="2.4" fill="none"/>',
    '<circle cx="25" cy="26" r="6"/><circle cx="25" cy="26" r="3" fill="#0a1725"/><circle cx="27" cy="24" r="1.6" fill="#fff"/>'
  ][seed%4]:'<path d="M14 27h6m10 0h6" stroke="currentColor" stroke-width="2.5"/>';
  return `<svg aria-hidden="true" viewBox="0 0 50 64" class="bot ${awake?'awake':''}" fill="currentColor" style="--offset:-${seed*.49}s">
    <ellipse cx="25" cy="59" rx="19" ry="3.5" opacity=".12"/>
    <path d="M7 56h6m24 0h6" stroke="currentColor" opacity=".6"/>
    <g class="pilot">
      ${antenna}
      <rect x="2" y="21" width="46" height="12" rx="4" fill="#52708a"/>
      <path d="M17 44v11m16-11v11" stroke="#66809c" stroke-width="7"/>
      <rect x="11" y="52" width="11" height="5" rx="2"/><rect x="28" y="52" width="11" height="5" rx="2"/>
      <rect x="13" y="33" width="24" height="18" rx="7" fill="#98abc8"/>
      <rect x="14" y="36" width="22" height="13" rx="4"/><path d="M19 41h12v5H19z" fill="#182437"/>
      <path class="beacon" d="M21 43h5v1.8h-5z"/>
      <g class="hand"><rect x="5" y="37" width="7" height="12" rx="3"/></g>
      <g class="hand other"><rect x="38" y="37" width="7" height="12" rx="3"/></g>
      <rect x="5" y="12" rx="10" width="40" height="26"/>
      <rect x="6" y="13" rx="9" width="38" height="21" fill="#fff" opacity=".38"/>
      <rect x="9" y="17" rx="7" width="32" height="17" fill="#0b1727"/>
      <path d="M12 22q1-3 6-3h12" fill="none" stroke="#abc9ef" stroke-width="1.2" opacity=".28"/>
      <g class="eyes">${eyes}</g>
      <rect x="11" y="29" width="3" height="1.6" rx=".8" fill="#ff9696"/><rect x="36" y="29" width="3" height="1.6" rx=".8" fill="#ff9696"/>
    </g></svg>`;
}
