'use client';

import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent, type RefObject } from 'react';
import { CanvasRulers, rulerSize, type CanvasMeasure } from './canvas-rulers';
import { availableZones, getZone, zones, type Design, type Layer, type ResizeHandle, type SnapGuides, type ZoneId } from './model';
import { buildTextShape, textStyle } from './typography';

const shirtPath = 'M 198 48 Q 220 41 232 43 Q 260 73 288 43 Q 300 41 322 48 L 382 66 Q 398 72 409 88 L 480 167 L 428 212 L 382 172 L 382 466 Q 260 482 138 466 L 138 172 L 92 212 L 40 167 L 111 88 Q 122 72 138 66 Z';

type Props = {
  design: Design;
  zoneId: ZoneId;
  selectedId: string | null;
  unit: 'cm' | 'in';
  grid: boolean;
  ruler: boolean;
  background: boolean;
  showSizes: boolean;
  guides: SnapGuides;
  zoom: number;
  resetView: number;
  svgRef: RefObject<SVGSVGElement | null>;
  onLayerDown: (event: PointerEvent<SVGGElement>, zone: ZoneId, layer: Layer) => void;
  onResizeDown: (event: PointerEvent<SVGRectElement>, zone: ZoneId, layer: Layer, handle: ResizeHandle) => void;
  onMove: (event: PointerEvent<SVGSVGElement>) => void;
  onUp: (event: PointerEvent<SVGSVGElement>) => void;
  onTextMeasure: (zone: ZoneId, layer: Layer, shape: { width: number; height: number }) => void;
};

function TextArtwork({ layer, zone, onMeasure }: {
  layer: Layer; zone: ZoneId; onMeasure: Props['onTextMeasure'];
}) {
  const key = JSON.stringify([layer.text, layer.textStyle]);
  const [result, setResult] = useState<{ key: string; paths: string[] } | null>(null);
  useEffect(() => {
    let active = true;
    void buildTextShape(layer).then(shape => {
      if (active) {
        setResult({ key, paths: shape.paths });
        onMeasure(zone, layer, shape);
      }
    }).catch(() => { if (active) setResult(null); });
    return () => { active = false; };
  }, [key, zone, onMeasure]); // Position and color do not affect glyph layout.
  const { x, y, width, height, color } = layer;
  if (!result || result.key !== key) return <text x={x} y={y + height * .82} fontSize={height}
    fontFamily="Arial, sans-serif" fontWeight="700" fill={color}>
    {layer.text ?? ''}
  </text>;
  return <g transform={`translate(${x} ${y}) scale(${height / 100})`} fill={color}
    stroke={layer.strokeWidth ? layer.strokeColor ?? '#171d1a' : 'none'}
    strokeWidth={(layer.strokeWidth ?? 0) * 100 / Math.max(height, .001)} strokeLinejoin="round" paintOrder="stroke">
    {result.paths.map((path, index) => <path key={index} d={path}/>)}
  </g>;
}

function Artwork({ layer, prefix, zone, onTextMeasure }: {
  layer: Layer; prefix: string; zone: ZoneId; onTextMeasure: Props['onTextMeasure'];
}) {
  const { x, y, width, height, color } = layer;
  if (layer.kind === 'image' && layer.imageSrc) return <image x={x} y={y} width={width} height={height}
    href={layer.imageSrc} preserveAspectRatio="xMidYMid meet"/>;
  if (layer.kind === 'text') {
    return <TextArtwork layer={layer} zone={zone} onMeasure={onTextMeasure}/>;
  }
  if (layer.kind === 'outline') return <g transform={`translate(${x} ${y}) scale(${width / (layer.outlineViewWidth ?? 100)} ${height / 100})`} fill={color}
    stroke={layer.strokeWidth ? layer.strokeColor ?? '#171d1a' : 'none'}
    strokeWidth={(layer.strokeWidth ?? 0) * 100 / Math.max(height, .001)} strokeLinejoin="round" paintOrder="stroke">
    {layer.outlinePaths?.map((path, index) => <path key={index} d={path}/>)}
  </g>;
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

function TransformControls({ layer, size, onDown }: {
  layer: Layer; size: number; onDown: (event: PointerEvent<SVGRectElement>, handle: ResizeHandle) => void;
}) {
  const { x, y, width, height } = layer;
  const handles: [ResizeHandle, number, number][] = [
    ['n', x + width / 2, y], ['e', x + width, y + height / 2],
    ['s', x + width / 2, y + height], ['w', x, y + height / 2],
    ['nw', x, y], ['ne', x + width, y], ['se', x + width, y + height], ['sw', x, y + height],
  ];
  return <g data-artwork-interaction="true">
    <rect x={x} y={y} width={width} height={height} fill="none" stroke="#bdf7de"
      strokeWidth="1.3" vectorEffect="non-scaling-stroke" pointerEvents="none"/>
    {handles.map(([handle, cx, cy]) => <g key={handle}>
      <rect x={cx - size} y={cy - size} width={size * 2} height={size * 2} fill="transparent"
        style={{ cursor: `${handle}-resize` }} onPointerDown={event => onDown(event, handle)} />
      <rect x={cx - size / 2} y={cy - size / 2} width={size} height={size}
        fill="#fff" stroke="#176a58" strokeWidth="1.5" vectorEffect="non-scaling-stroke" pointerEvents="none" />
    </g>)}
  </g>;
}

export function Canvas(props: Props) {
  const { design, zoneId, selectedId, unit, grid, ruler, background, zoom } = props;
  const active = getZone(zoneId, design);
  const viewport = useRef<HTMLDivElement>(null);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [panning, setPanning] = useState(false);
  const panDrag = useRef<{ pointer: number; x: number; y: number; originX: number; originY: number } | null>(null);
  const spaceDown = useRef(false);
  const hovered = useRef(false);
  const [measure, setMeasure] = useState<CanvasMeasure>({ width: 0, height: 0, originX: 0, originY: 0, scale: 1 });

  useEffect(() => {
    function keyDown(event: KeyboardEvent) {
      if (event.code !== 'Space' || (!hovered.current && document.activeElement !== viewport.current)) return;
      const target = event.target as HTMLElement;
      if (['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON'].includes(target.tagName)) return;
      event.preventDefault(); spaceDown.current = true;
    }
    function keyUp(event: KeyboardEvent) { if (event.code === 'Space') spaceDown.current = false; }
    function blur() { spaceDown.current = false; }
    window.addEventListener('keydown', keyDown); window.addEventListener('keyup', keyUp); window.addEventListener('blur', blur);
    return () => {
      window.removeEventListener('keydown', keyDown); window.removeEventListener('keyup', keyUp); window.removeEventListener('blur', blur);
    };
  }, []);
  useEffect(() => { if (zoom <= 100) setPan({ x: 0, y: 0 }); }, [zoom, props.resetView]);

  useLayoutEffect(() => {
    const element = viewport.current;
    const svg = props.svgRef.current;
    if (!element || !svg) return;
    const update = () => {
      const rect = element.getBoundingClientRect(), matrix = svg.getScreenCTM();
      if (!matrix || !rect.width || !rect.height) return;
      setMeasure({ width: rect.width, height: rect.height, originX: matrix.e - rect.left,
        originY: matrix.f - rect.top, scale: Math.abs(matrix.a) || 1 });
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element); observer.observe(svg);
    return () => observer.disconnect();
  }, [props.svgRef, pan, zoom, ruler]);

  function startPan(event: PointerEvent<HTMLDivElement>) {
    const target = event.target as Element;
    const overArtwork = !!target.closest('[data-artwork-interaction]');
    if (event.button !== 1 && !spaceDown.current && !(zoom > 100 && event.button === 0 && !overArtwork)) return;
    event.preventDefault(); event.stopPropagation();
    panDrag.current = { pointer: event.pointerId, x: event.clientX, y: event.clientY, originX: pan.x, originY: pan.y };
    event.currentTarget.setPointerCapture(event.pointerId);
    setPanning(true);
  }
  function movePan(event: PointerEvent<HTMLDivElement>) {
    const current = panDrag.current;
    if (!current || current.pointer !== event.pointerId) return;
    setPan({ x: current.originX + event.clientX - current.x, y: current.originY + event.clientY - current.y });
  }
  function endPan(event: PointerEvent<HTMLDivElement>) {
    if (panDrag.current?.pointer !== event.pointerId) return;
    panDrag.current = null; setPanning(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
  }
  const handleSize = 8 / measure.scale;
  return <div className={`canvas-stage ${ruler ? 'has-rulers' : ''}`}>
    <div ref={viewport} className={`canvas-viewport ${grid ? 'with-grid' : ''} ${panning ? 'is-panning' : ''} ${zoom > 100 ? 'can-pan' : ''}`}
      style={grid ? { backgroundSize: `${10 * measure.scale}px ${10 * measure.scale}px`,
        backgroundPosition: `${measure.originX}px ${measure.originY}px` } : undefined}
      onPointerEnter={() => { hovered.current = true; }} onPointerLeave={() => { hovered.current = false; }}
      onPointerDownCapture={startPan} onPointerMove={movePan} onPointerUp={endPan} onPointerCancel={endPan}
      tabIndex={0} role="region" aria-label="Canvas viewport">
    <div className="canvas-zoom" style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom / 100})` }}>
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
        {availableZones(design).map(zone => getZone(zone.id, design)).filter(zone => zone.view === active.view).map(zone =>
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
            {design.layers[zone.id].map(layer => <g key={layer.id} data-artwork-interaction="true"
              className="artwork-layer" onPointerDown={event => props.onLayerDown(event, zone.id, layer)}>
              <rect x={layer.x} y={layer.y} width={layer.width} height={layer.height} fill="transparent" />
              <Artwork layer={layer} prefix={`${zone.id}-${layer.id}`} zone={zone.id} onTextMeasure={props.onTextMeasure}/>
            </g>)}
            {zone.id === zoneId && props.guides.x !== undefined && <line x1={props.guides.x} x2={props.guides.x}
              y1={0} y2={zone.height} stroke="#ffb94f" strokeWidth="1" vectorEffect="non-scaling-stroke" pointerEvents="none"/>}
            {zone.id === zoneId && props.guides.y !== undefined && <line y1={props.guides.y} y2={props.guides.y}
              x1={0} x2={zone.width} stroke="#ffb94f" strokeWidth="1" vectorEffect="non-scaling-stroke" pointerEvents="none"/>}
            {zone.id === zoneId && props.showSizes && design.layers[zone.id].filter(layer => layer.id === selectedId).map(layer =>
              <g key={`size-${layer.id}`} pointerEvents="none">
                <text x={layer.x + layer.width / 2} y={layer.y + layer.height + 14 / measure.scale}
                  textAnchor="middle" fontSize={11 / measure.scale} fill="#fff" stroke="#193b32" strokeWidth={3 / measure.scale}
                  paintOrder="stroke">
                  {(layer.width / (unit === 'cm' ? 10 : 25.4)).toFixed(1)} × {(layer.height / (unit === 'cm' ? 10 : 25.4)).toFixed(1)} {unit}
                </text>
              </g>)}
            {zone.id === zoneId && design.layers[zone.id].filter(layer => layer.id === selectedId && !layer.locked).map(layer =>
              <TransformControls key={layer.id} layer={layer} size={handleSize}
                onDown={(event, handle) => props.onResizeDown(event, zone.id, layer, handle)}/>)}
          </g>)}
      </svg>
    </div>
    </div>
    {ruler && <CanvasRulers measure={measure} unit={unit}/>}
  </div>;
}
