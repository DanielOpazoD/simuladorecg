import { describe, expect, it } from "vitest";
import { fromPreset, presetById } from "../src/presets/catalog";
import { contrastSets, PRACTICE_IDS, practiceQuestion } from "../src/ui/practice-feedback";
import { practicePanelHtml } from "../src/ui/practice-panel";
import { createPractice } from "../src/ui/practice-session";
import { nextPaperLead, paperTiming, readingMeaning } from "../src/ui/reading-guide";
import type { Layout } from "../src/render/ecg";

describe("Study without giving away the answer", () => {
  it.each(PRACTICE_IDS)("rotates shared contrast sets for %s", id => {
    const i = PRACTICE_IDS.indexOf(id);
    const sets = contrastSets.filter(set=>set.includes(id));
    expect(sets.length).toBeGreaterThan(1);
    for (const [n,set] of sets.entries()) {
      expect(new Set(set).size).toBe(4);
      const draw=[i,4*n+2];
      const first=practiceQuestion(draw);
      expect(first.choices[2]).toBe(id);
      expect(new Set(first.choices)).toEqual(new Set(set));
      const next=createPractice(draw,new Map([[id,first.choices]]));
      expect(next.preset.id).toBe(id);
      expect(next.choices.map(p=>p.id)).toContain(id);
      expect(new Set(next.choices.map(p=>p.id))).not.toEqual(new Set(set));
      for (const option of set) {
        const index=contrastSets.filter(row=>row.includes(option)).indexOf(set);
        const same=practiceQuestion([PRACTICE_IDS.indexOf(option),index*4]);
        expect(new Set(same.choices)).toEqual(new Set(set));
      }
    }
  });
  it("retains uncertainty above the fold and moves the calculation into details",()=>{
    const q=createPractice([PRACTICE_IDS.indexOf("inferior"),0]);
    q.answer="anterior";
    const html=practicePanelHtml(q,true,{
      leads:"II, III y aVF", cue:"Revisa el ST", limitations:["El ST no excluye oclusión."],
      observations:["Estimación"], method:["Margen de lectura de 0,02 mV"],
    });
    const [visible,more]=html.split('<details class="quiz-detail">');
    expect(visible).toContain("descenso recíproco");
    expect(visible).toContain("precordiales anteriores");
    expect(visible).toContain("no excluye");
    expect(visible).not.toContain("0,02 mV");
    expect(more).toContain("0,02 mV");
  });
});
describe("Reading a calibrated ECG",()=>{
  it("uses simultaneous timing for 12 × 1 even with the sequential preference",()=>{
    const {view}=fromPreset(presetById("anterior")!);
    expect(paperTiming({...view,format:"12x1",timing:"sequential"})).toBe("Simultáneo");
    expect(paperTiming({...view,format:"6x2",timing:"sequential"})).toBe("Secuencial");
    expect(paperTiming({...view,format:"3x4+1",timing:"simultaneous"})).toBe("Simultáneo");
    expect(readingMeaning(undefined,"Caso ajustado")).toBe("Caso ajustado");
  });
  it("uses the limb lead once the precordial segment is in view, ignoring the long strip",()=>{
    const paper={pxPerMm:4,segments:[
      {lead:"II",x:16,width:62.5},{lead:"V3",x:141,width:62.5},{lead:"II",x:16,width:250},
    ]} as Layout;
    expect(nextPaperLead(paper,["V3","II"],0,366)).toBe("V3");
    expect(nextPaperLead(paper,["V3","II"],552,366)).toBe("II");
  });
});
