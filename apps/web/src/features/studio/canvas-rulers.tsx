'use client';

export type CanvasMeasure = { width: number; height: number; originX: number; originY: number; scale: number };
export const rulerSize = 24;

export function CanvasRulers({ measure, unit }: { measure: CanvasMeasure; unit: 'cm' | 'in' }) {
  const major = unit === 'cm' ? 10 : 25.4;
  const minor = major / (unit === 'cm' ? 5 : 4);
  const labelEvery = Math.max(1, Math.ceil(30 / (major * measure.scale)));
  const ticks = (extent: number, origin: number, horizontal: boolean) => {
    const count = Math.floor(extent / minor);
    return Array.from({ length: count + 1 }, (_, i) => {
      const value = i * minor;
      const position = origin + value * measure.scale;
      const isMajor = i % (unit === 'cm' ? 5 : 4) === 0;
      const label = isMajor ? Math.round(value / major) : null;
      return <g key={i}>
        {horizontal ? <line x1={position} x2={position} y1={rulerSize} y2={rulerSize - (isMajor ? 9 : 4)} /> :
          <line y1={position} y2={position} x1={rulerSize} x2={rulerSize - (isMajor ? 9 : 4)} />}
        {label !== null && label % labelEvery === 0 && (horizontal ?
          <text x={position + 3} y="10">{label}</text> :
          <text transform={`translate(10 ${position - 3}) rotate(-90)`}>{label}</text>)}
      </g>;
    });
  };
  return <>
    <div className="ruler-corner" aria-hidden="true">{unit}</div>
    <svg className="canvas-ruler ruler-top" width={measure.width} height={rulerSize} aria-hidden="true">
      {ticks(520, measure.originX, true)}
    </svg>
    <svg className="canvas-ruler ruler-left" width={rulerSize} height={measure.height} aria-hidden="true">
      {ticks(510, measure.originY, false)}
    </svg>
  </>;
}
