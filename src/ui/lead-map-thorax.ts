import type { Lead } from "../engine/types";

// Projected surface landmarks, viewed from the feet. V1–V6 are not all
// at one intercostal level. The sightline is illustrative, not a lead field.
const electrodes = [
  { lead: "V1", x: 174, y: 75, labelX: 161, labelY: 39 },
  { lead: "V2", x: 210, y: 75, labelX: 223, labelY: 39 },
  { lead: "V3", x: 247, y: 73, labelX: 275, labelY: 37 },
  { lead: "V4", x: 284, y: 81, labelX: 325, labelY: 54 },
  { lead: "V5", x: 327, y: 109, labelX: 369, labelY: 99 },
  { lead: "V6", x: 348, y: 169, labelX: 393, labelY: 169 },
] as const;

const tint = (color: string, amount: number) =>
  `color-mix(in srgb, ${color} ${amount}%, var(--surface))`;

function chestWall(): string {
  const ribs = `
    <path d="M86 100q-9 7-15 15m-13 22q-4 10-4 20m1 26q1 10 6 19m13 20q6 7 16 13m23 10q10 4 21 5"/>`;
  return `
    <path fill="${tint("#b69982", 12)}" stroke="${tint("#a9907d", 58)}" stroke-width="1.25"
      d="M192 76C170 76 148 68 118 76C62 87 36 122 36 171
      C35 231 81 267 133 272C155 274 173 270 192 270
      C211 270 229 274 251 272C303 267 349 231 348 171
      C348 122 322 87 266 76C236 68 214 76 192 76Z"/>
    <g fill="none" stroke-linecap="round">
      <g stroke="${tint("#aa9482", 42)}" stroke-width="8">
        ${ribs}<g transform="translate(384 0) scale(-1 1)">${ribs}</g>
      </g>
      <g stroke="var(--surface)" stroke-width="5.5">
        ${ribs}<g transform="translate(384 0) scale(-1 1)">${ribs}</g>
      </g>
    </g>
    <g stroke="${tint("#a18c7d", 64)}" fill="var(--surface)" stroke-linejoin="round">
      <rect x="180" y="84" width="24" height="9" rx="4"/>
      <path d="M178 219l-13 7q-4 7 4 6l11-1 8 9 1 13q3 6 6 0l1-13 8-9 11 1q8 1 4-6l-13-7Z"/>
      <circle cx="192" cy="229" r="5" fill="${tint("#a18c7d", 42)}"/>
      <rect x="175" y="199" width="34" height="24" rx="10"/>
      <rect x="180" y="204" width="24" height="14" rx="6" stroke="none" fill="${tint("#cdb397", 25)}"/>
    </g>`;
}

function lungs(): string {
  return `
    <g fill="${tint("#839fae", 34)}" stroke="${tint("#688696", 65)}">
      <path d="M160 97C122 84 77 111 67 151C56 198 92 231 131 238
        C161 244 168 223 168 206C168 189 143 186 143 153C143 122 182 105 160 97Z"/>
      <path d="M266 97C299 104 319 131 320 164C322 206 291 231 254 238
        C234 242 220 228 221 215C222 196 273 191 285 160C296 130 246 94 266 97Z"/>
    </g>
    <g fill="none" stroke="var(--surface)" stroke-linecap="round" stroke-linejoin="round" opacity=".8">
      <path stroke-width="3" d="M140 159Q122 163 116 184T117 220M129 165Q108 165 94 154
        M282 178Q280 193 261 208L243 217M277 191Q291 192 300 184"/>
      <path stroke-width="1.5" d="M94 154L87 144M106 161L96 175M118 180L94 193L89 202M114 202L131 211
        M122 164Q114 137 131 115M119 140L105 129M263 206L273 221M292 189L294 170L306 154M294 170L300 139"/>
    </g>`;
}

function heart(): string {
  return `
    <g fill="${tint("#dd8271", 69)}" stroke="${tint("#ad554b", 76)}" stroke-linejoin="round">
      <circle cx="221" cy="200" r="7" stroke-width="2"/>
      <path stroke-width="1.4" d="M150 156C148 130 174 105 205 103C236 100 285 137 279 158
        C275 174 239 192 213 191C197 190 194 180 185 181C166 184 151 172 150 156Z"/>
      <g fill="${tint("#efbcb0", 27)}" stroke-width="1">
        <path d="M156 157Q155 143 166 134Q178 145 192 157Q190 175 177 176Q158 177 156 157Z"/>
        <path d="M171 129C187 106 220 103 246 131Q217 123 202 158Q186 150 171 129Z"/>
        <path d="M217 157C226 133 250 136 264 152C255 168 230 176 217 157Z"/>
        <path d="M195 173L202 162Q214 177 235 177Q204 195 195 173Z"/>
      </g>
    </g>`;
}

export function thoraxSvg(selected: Lead): string {
  const active = electrodes.find(site => site.lead === selected);
  const sightline = active ? `M211 153L${active.x} ${active.y}` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" class="lm-figure" viewBox="0 0 420 320"
      role="group" aria-label="Proyección de las precordiales vista desde los pies. La derecha del paciente está a la izquierda de la imagen."
      text-anchor="middle">
    <g aria-hidden="true">
      ${chestWall()}${lungs()}${heart()}
      <g fill="var(--muted)" font-size="14" font-weight="500">
        <text x="192" y="14">Anterior</text><text x="192" y="302">Posterior</text>
        <text x="23" y="212">Der.</text><text x="361" y="212">Izq.</text>
      </g>
      ${active ? `<path d="${sightline}" stroke="var(--surface)" stroke-width="4"/>
        <path class="lm-sight" d="${sightline}" stroke="var(--accent)" stroke-width="2.5" stroke-dasharray="5 3"/>
        <circle cx="211" cy="153" r="4" fill="var(--accent)" stroke="var(--surface)" stroke-width="1.5"/>` : ""}
    </g>
    ${electrodes.map(({ lead, x, y, labelX, labelY }) => {
      const chosen = lead === selected;
      const stroke = chosen ? "var(--accent)" : "var(--muted)";
      return `<g data-map-lead="${lead}" role="button" tabindex="0" aria-label="${lead}" aria-pressed="${chosen}">
        <path d="M${x} ${y}L${labelX} ${labelY}" stroke="${stroke}" stroke-width="30" stroke-linecap="round" opacity="0"/>
        <circle cx="${labelX}" cy="${labelY}" r="23" opacity="0"/>
        <path d="M${x} ${y}L${labelX} ${labelY}" stroke="${stroke}" stroke-width="${chosen ? 2 : 1.25}"/>
        <circle class="lm-electrode" cx="${x}" cy="${y}" r="${chosen ? 7 : 4.5}" stroke="var(--surface)" stroke-width="2" fill="${stroke}"/>
        <circle cx="${labelX}" cy="${labelY}" r="17" fill="${chosen ? stroke : "var(--surface)"}" stroke="${chosen ? stroke : "var(--line)"}"/>
        <text x="${labelX}" y="${labelY + 5}" font-size="15" font-weight="650"
          fill="${chosen ? "var(--on-accent)" : "var(--ink)"}">${lead}</text>
      </g>`;
    }).join("")}
  </svg>`;
}
