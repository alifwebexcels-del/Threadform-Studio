import type { Design, Layer } from './model';
import { availableZones, getZone } from './model';

function PreviewLayer({ layer }: { layer: Layer }) {
  const { x, y, width, height, color } = layer;
  if (layer.kind === 'image' && layer.imageSrc) return <image href={layer.imageSrc} x={x} y={y} width={width} height={height}/>;
  if (layer.kind === 'text') return <text x={x} y={y + height * .8} fontSize={Math.min(height, layer.textStyle?.fontSize ?? 18)}
    fontWeight="700" fill={color}>{layer.text}</text>;
  if (layer.kind === 'outline') return <g transform={`translate(${x} ${y}) scale(${width / (layer.outlineViewWidth ?? 100)} ${height / 100})`} fill={color}>
    {layer.outlinePaths?.map((path, index) => <path key={index} d={path}/>)}</g>;
  if (layer.kind === 'rect') return <rect x={x} y={y} width={width} height={height} fill={color}/>;
  return <g transform={`translate(${x} ${y}) scale(${width / 100} ${height / 55})`} fill={color}>
    <circle cx="63" cy="12" r="8"/><path d="M2 48 34 6 49 26 60 12 98 48 83 48 60 25 49 38 34 19 12 48Z"/>
    <path d="M17 48 35 27 49 43 60 31 79 48Z"/>
  </g>;
}

export function DesignPreview({ design }: { design: Design }) {
  return <svg viewBox="0 0 520 510" role="img" aria-label={`${design.name} preview`}>
    <path d="M198 48 Q220 41 232 43 Q260 73 288 43 Q300 41 322 48 L382 66 Q398 72 409 88 L480 167 428 212 382 172 382 466 Q260 482 138 466 L138 172 92 212 40 167 111 88 Q122 72 138 66Z"
      fill={design.garmentColor} stroke="#182b2238" strokeWidth="3"/>
    <path d="M199 49 Q260 116 321 49" fill="none" stroke="#ffffff60" strokeWidth="5"/>
    {availableZones(design).filter(zone => getZone(zone.id, design).view === 'Front').map(zone => {
      const position = getZone(zone.id, design);
      return <g key={zone.id} transform={`translate(${position.x} ${position.y})`}>
        {design.layers[zone.id].map(layer => <PreviewLayer key={layer.id} layer={layer}/>)}
      </g>;
    })}
  </svg>;
}
