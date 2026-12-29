import { echoSpace, type EchoSlice } from "./echo-space";

// In-plane centre and half-extents in mm. The frame covers the intersected
// chambers on Rodero's external surface, including the RV in A4C and PSAX.
const frames = {
  A4C:  [-18,  25, 66, 76],
  A2C:  [  0,  25, 55, 76],
  PLAX: [ 25, -17, 76, 66],
  PSAX: [-12, -16, 63, 62],
};

// Constant orthographic half-field so sweeping a plane never moves the camera.
export const sliceField = 108;
export const cornerRadius = 8;

// Adjust the initial coronary camera once for all four planes. Resolve
// a grazing direction into its in-plane tangent and its normal, keeping
// the original side and aiming for at least 28% projected sheet area.
export function sliceView({yaw,pitch}:{yaw:number;pitch:number}) {
  let x=Math.sin(yaw)*Math.cos(pitch), y=-Math.cos(yaw)*Math.cos(pitch), z=Math.sin(pitch);
  for (const view of ["A4C","A2C","PLAX","PSAX"] as const) {
    const [a,b,c]=echoSpace({view,offset:0}).normal;
    const dot=x*a+y*b+z*c;
    if (Math.abs(dot)>=.28) continue;
    const normal=dot<0?-.28:.28, tangent=Math.sqrt((1-normal*normal)/(1-dot*dot));
    x=(x-dot*a)*tangent+normal*a;
    y=(y-dot*b)*tangent+normal*b;
    z=(z-dot*c)*tangent+normal*c;
  }
  return {yaw:Math.atan2(x,-y),pitch:Math.asin(z)};
}

export function heartSlice(slice: EchoSlice) {
  const { center, right, down, normal } = echoSpace(slice);
  const [x, y, width, height] = frames[slice.view];
  return {
    center: center.map((p, i) => p + x*right[i] + y*down[i]),
    basis: new Float32Array([...right, ...down, ...normal]),
    half: [width, height],
  };
}
