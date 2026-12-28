'use client';

import type { PointerEvent, RefObject } from 'react';
import { getZone, zones, type Design, type Layer, type ZoneId } from './model';

const shirtPath = 'M 198 48 Q 220 41 232 43 Q 260 73 288 43 Q 300 41 322 48 L 382 66 Q 398 72 409 88 L 480 167 L 428 212 L 382 172 L 382 466 Q 260 482 138 466 L 138 172 L 92 212 L 40 167 L 111 88 Q 122 72 138 66 Z';

type Props = {
  design: Design;
  zoneId: ZoneId;
  selectedId: string | null;
  unit: 'cm' | 'in';
  grid: boolean;
  ruler: boolean;
  background: boolean;
  zoom: number;
  svgRef: RefObject<SVGSVGElement | null>;
  onLayerDown: (event: PointerEvent<SVGGElement>, zone: ZoneId, layer: Layer) => void;
  onMove: (event: PointerEvent<SVGSVGElement>) => void;
  onUp: (event: PointerEvent<SVGSVGElement>) => void;
};

function Artwork({ layer, prefix }: { layer: Layer; prefix: string }) {
  const { x, y, width, height, color } = layer;
  if (layer.kind === 'text') {
    return <text x={x} y={y + height * 0.82} fontSize={height} fontWeight="800"
      fontFamily="Arial, Helvetica, sans-serif" textLength={width} lengthAdjust="spacingAndGlyphs" fill={color}>
      {layer.text || 'Text'}
    </text>;
  }
  if (layer.kind === 'rect') return <rect x={x} y={y} width={width} height={height} rx="1"
    fill={layer.gradient ? `url(#${prefix}-gradient)` : color} />;
  return <g transform={`translate(${x} ${y}) scale(${width / 100} ${height / 55})`}
    fill={layer.gradient ? `url(#${prefix}-gradient)` : color}>
    <circle cx="63" cy="12" r="8" />
    <path d="M 2 48 L 34 6 L 49 26 L 60 12 L 98 48 L 83 48 L 60 25 L 49 38 L 34 19 L 12 48 Z" />
    <path d="M 17 48 L 35 27 L 49 43 L 60 31 L 79 48 L 68 48 L 60 40 L 49 51 L 35 36 L 25 48 Z" opacity=".85" />
    <path d="M 2 54 H 98 V 55 H 2 Z" opacity=".8" />
  </g>;
}

export function Canvas(props: Props) {
  const { design, zoneId, selectedId, unit, grid, ruler, background, zoom } = props;
  const active = getZone(zoneId);
  return <div className={`canvas-stage ${grid ? 'with-grid' : ''}`}>
    <div className="canvas-zoom" style={{ transform: `scale(${zoom / 100})` }}>
      <svg ref={props.svgRef} viewBox="0 0 520 510" className="garment-canvas"
        onPointerMove={props.onMove} onPointerUp={props.onUp} onPointerCancel={props.onUp}
        aria-label={`${active.view} garment customization canvas`}>
        <defs>
          <path id="shirt-shape" d={shirtPath} />
          <clipPath id="shirt-clip"><use href="#shirt-shape" /></clipPath>
          <linearGradient id="fabric" x1="0" y1="0" x2="1" y2=".8">
            <stop offset="0" stopColor="#fff" stopOpacity=".22" />
            <stop offset=".28" stopColor="#fff" stopOpacity=".03" />
            <stop offset=".67" stopColor="#081b15" stopOpacity=".12" />
            <stop offset="1" stopColor="#081b15" stopOpacity=".29" />
          </linearGradient>
          <filter id="shirt-shadow" x="-30%" y="-20%" width="160%" height="150%">
            <feGaussianBlur stdDeviation="9" />
          </filter>
          {zones.flatMap(zone => design.layers[zone.id].filter(layer => layer.gradient).map(layer =>
            <linearGradient key={`gradient-${layer.id}`} id={`${zone.id}-${layer.id}-gradient`} x2="1" y2="1">
              <stop offset="0" stopColor={layer.color}/><stop offset="1" stopColor="#ffffff"/>
            </linearGradient>))}
        </defs>
        {ruler && <g className="svg-ruler" pointerEvents="none">
          <rect x="15" y="8" width="490" height="19" fill="#f6f6f1" opacity=".96" />
          <rect x="5" y="27" width="19" height="468" fill="#f6f6f1" opacity=".96" />
          {Array.from({ length: unit === 'cm' ? 50 : 20 }, (_, i) => {
            const x = 25 + i * (unit === 'cm' ? 10 : 25.4);
            return <g key={x}><path d={`M ${x} 27 v -${i % 2 === 0 ? 8 : 4}`} />
              {i % 2 === 0 && <text x={x + 2} y="16">{i}</text>}</g>;
          })}
          {Array.from({ length: unit === 'cm' ? 47 : 19 }, (_, i) => {
            const y = 32 + i * (unit === 'cm' ? 10 : 25.4);
            return <g key={y}><path d={`M 24 ${y} h -${i % 2 === 0 ? 8 : 4}`} />
              {i % 2 === 0 && <text transform={`translate(13 ${y + 2}) rotate(-90)`}>{i}</text>}</g>;
          })}
        </g>}
        {background && <g pointerEvents="none">
          <use href="#shirt-shape" fill="#172b22" opacity=".23" transform="translate(0 12)" filter="url(#shirt-shadow)" />
          <use href="#shirt-shape" fill={design.garmentColor} stroke="#172a22" strokeOpacity=".25" strokeWidth="1.5" />
          <g clipPath="url(#shirt-clip)">
            <use href="#shirt-shape" fill="url(#fabric)" />
            <path d="M 138 67 Q 159 110 138 172 M 382 67 Q 361 110 382 172 M 48 159 L 100 205 M 420 205 L 472 159 M 139 455 Q 260 470 381 455"
              fill="none" stroke="#122c22" strokeOpacity=".25" strokeWidth="2" />
            <path d="M 151 173 Q 158 225 146 299 M 369 173 Q 359 241 375 319 M 145 439 Q 160 413 152 385 M 375 440 Q 358 409 369 380"
              fill="none" stroke="#172d24" strokeOpacity=".13" strokeWidth="7" />
            <path d={active.view === 'Front' ? 'M 198 48 Q 260 119 322 48 L 306 44 Q 260 91 214 44 Z' :
              'M 198 48 Q 260 80 322 48 L 306 44 Q 260 66 214 44 Z'}
              fill="#102b21" opacity=".45" />
            <path d={active.view === 'Front' ? 'M 199 49 Q 260 116 321 49' : 'M 199 49 Q 260 78 321 49'}
              fill="none" stroke="#c4d3c7" strokeOpacity=".32" strokeWidth="2" />
          </g>
        </g>}
        {zones.filter(zone => zone.view === active.view).map(zone =>
          <g key={zone.id} transform={`translate(${zone.x} ${zone.y})`}>
            {zone.id === zoneId && <g pointerEvents="none">
              <rect width={zone.width} height={zone.height} rx="2" fill="#b3ebce" fillOpacity=".07"
                stroke="#bce9d0" strokeWidth="1.3" strokeDasharray="4 3" />
              <rect x={zone.bleed} y={zone.bleed} width={zone.width - zone.bleed * 2} height={zone.height - zone.bleed * 2}
                fill="none" stroke="#d3f2df" strokeOpacity=".35" strokeWidth=".8" />
              {[0, zone.width].flatMap(x => [0, zone.height].map(y =>
                <rect key={`${x}-${y}`} x={x - 2} y={y - 2} width="4" height="4" fill="#e4f5e9" />))}
              <text x="0" y="-7" fill={background ? '#d9efdf' : '#36634d'} fontSize="8" fontWeight="700" letterSpacing=".6">
                {zone.name.toUpperCase()}
              </text>
            </g>}
            {design.layers[zone.id].map(layer => <g key={layer.id}
              className="artwork-layer" onPointerDown={event => props.onLayerDown(event, zone.id, layer)}>
              <rect x={layer.x} y={layer.y} width={layer.width} height={layer.height} fill="transparent" />
              <Artwork layer={layer} prefix={`${zone.id}-${layer.id}`} />
              {zone.id === zoneId && selectedId === layer.id && <rect pointerEvents="none"
                x={layer.x} y={layer.y} width={layer.width} height={layer.height}
                fill="none" stroke="#f6f1df" strokeWidth="1" strokeDasharray="3 2" />}
            </g>)}
          </g>)}
      </svg>
    </div>
  </div>;
}
