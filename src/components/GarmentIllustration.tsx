import React, { useState } from 'react';
import { Scissors } from 'lucide-react';
import type { FashionConcept, TargetGarmentCategory } from '../types/studio';

interface StudioImageProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
  swatchHex?: string;
}

/**
 * Zero-Broken-Image resilient image wrapper with luxury travertine fallback.
 */
export const StudioImage: React.FC<StudioImageProps> = ({
  src,
  alt,
  className = 'w-full h-full object-cover',
  fallbackTitle,
  swatchHex = '#E5DFD5',
}) => {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#F2EDE6] text-[#5C564F] p-6 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <div
          className="w-10 h-10 border border-[#E5DFD5] mb-3 flex items-center justify-center"
          style={{ backgroundColor: swatchHex }}
        >
          <Scissors className="w-4 h-4 text-white mix-blend-difference" />
        </div>
        <span className="font-editorial text-lg text-[#141413]">{fallbackTitle || alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};

interface TechnicalFlatProps {
  concept: FashionConcept;
  view: 'front' | 'back' | 'side';
  targetCategory?: TargetGarmentCategory;
}

/**
 * Precision Haute-Couture Technical Flat SVG Visualizer reflecting the user's
 * ACTUAL garment fabric hex colors across Front, Back, and Side silhouette views.
 */
export const TechnicalFlatIllustration: React.FC<TechnicalFlatProps> = ({
  concept,
  view,
  targetCategory = 'dress',
}) => {
  const c1 = concept.paletteHexes?.[0] || '#243B5A';
  const c2 = concept.paletteHexes?.[1] || '#1C1C1E';
  const c3 = concept.paletteHexes?.[2] || '#F7F5F0';
  const c4 = concept.paletteHexes?.[3] || '#8E1F2A';

  const isJacketOrCoat = targetCategory === 'jacket' || targetCategory === 'coat';
  const isSkirt = targetCategory === 'skirt';
  const isTrousers = targetCategory === 'trousers';
  const isCorset = targetCategory === 'corset';
  const isTopOrShirt =
    targetCategory === 'shirt' || targetCategory === 'blouse' || targetCategory === 'top';
  const isTwoPiece = targetCategory === 'two_piece';
  const isAsymmetric = /asym|assim/i.test(`${concept.cutId} ${concept.cutLabel} ${concept.silhouette}`);
  const isWrap = /wrap|transpass/i.test(`${concept.cutId} ${concept.cutLabel}`);

  const totalHeightCm = (() => {
    const heights = concept.patternPieces
      .map((p) => p.heightCm)
      .filter((h): h is number => typeof h === 'number' && h > 0);
    if (heights.length === 0) return 96;
    const maxH = Math.max(...heights);
    return targetCategory === 'dress' || targetCategory === 'two_piece'
      ? Math.round(Math.min(138, maxH + 38))
      : Math.round(maxH);
  })();

  const safePatternId = concept.id.replace(/[^a-zA-Z0-9_-]/g, '');

  return (
    <svg
      viewBox="0 0 320 420"
      className="w-full h-full max-h-[380px] mx-auto"
      role="img"
      aria-label={`${concept.name} — ${view}`}
    >
      <defs>
        <pattern
          id={`twill-${safePatternId}`}
          width="6"
          height="6"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(35)"
        >
          <line x1="0" y1="0" x2="0" y2="6" stroke="rgba(255,255,255,0.12)" strokeWidth="1" />
        </pattern>
        <pattern
          id={`pleats-${safePatternId}`}
          width="10"
          height="10"
          patternUnits="userSpaceOnUse"
        >
          <line x1="5" y1="0" x2="5" y2="10" stroke="rgba(255,255,255,0.11)" strokeWidth="1" />
        </pattern>
      </defs>

      {/* Architectural studio drafting grid */}
      <rect x="0" y="0" width="320" height="420" fill="#FAF8F5" />
      <line x1="160" y1="16" x2="160" y2="404" stroke="#E5DFD5" strokeDasharray="3 4" strokeWidth="1" />
      <line x1="40" y1="162" x2="280" y2="162" stroke="#E5DFD5" strokeDasharray="2 4" strokeWidth="1" />
      <text x="20" y="28" fill="#8C7355" fontSize="9" fontFamily="IBM Plex Mono, monospace">
        {view.toUpperCase()} · {targetCategory.toUpperCase()}
      </text>
      <text x="228" y="28" fill="#5C564F" fontSize="9" fontFamily="IBM Plex Mono, monospace">
        SA 1.5 CM
      </text>

      {view === 'side' ? (
        <g transform="translate(10, 0)">
          <path
            d="M142 62 C158 62 174 72 176 92 L172 162 L134 162 L128 92 C130 74 134 62 142 62 Z"
            fill={c1}
            stroke="#141413"
            strokeWidth="1.4"
          />
          <path
            d="M142 62 C158 62 174 72 176 92 L172 162 L134 162 L128 92 C130 74 134 62 142 62 Z"
            fill={`url(#twill-${safePatternId})`}
          />
          <path d="M142 60 L176 74 L166 118 L148 92 Z" fill={c3} stroke="#141413" strokeWidth="1.2" />
          {!isCorset && !isTopOrShirt && (
            <>
              <path
                d={
                  isTrousers
                    ? 'M134 162 L172 162 L182 372 L126 372 Z'
                    : isAsymmetric
                      ? 'M134 162 L172 162 L212 372 L96 346 Z'
                      : 'M134 162 L172 162 L202 362 L106 362 Z'
                }
                fill={c2}
                stroke="#141413"
                strokeWidth="1.4"
              />
              <path
                d={
                  isTrousers
                    ? 'M134 162 L172 162 L182 372 L126 372 Z'
                    : isAsymmetric
                      ? 'M134 162 L172 162 L212 372 L96 346 Z'
                      : 'M134 162 L172 162 L202 362 L106 362 Z'
                }
                fill={`url(#pleats-${safePatternId})`}
              />
            </>
          )}
          <rect x="131" y="157" width="44" height="8" rx="3" fill={c4} stroke="#141413" strokeWidth="1" />
        </g>
      ) : isSkirt ? (
        <g>
          <rect x="114" y="88" width="92" height="18" fill={c1} stroke="#141413" strokeWidth="1.4" />
          <path
            d={
              isAsymmetric
                ? 'M114 106 L206 106 L256 352 L64 368 Z'
                : 'M114 106 L206 106 L246 356 L74 356 Z'
            }
            fill={c2}
            stroke="#141413"
            strokeWidth="1.4"
          />
          <path
            d={
              isAsymmetric
                ? 'M114 106 L206 106 L256 352 L64 368 Z'
                : 'M114 106 L206 106 L246 356 L74 356 Z'
            }
            fill={`url(#pleats-${safePatternId})`}
          />
          {isWrap && (
            <path d="M114 106 L186 106 L154 356 L86 356 Z" fill={c3} fillOpacity="0.35" stroke="#141413" strokeWidth="1" />
          )}
          <rect x="112" y="102" width="96" height="8" fill={c4} stroke="#141413" strokeWidth="1" />
        </g>
      ) : isTrousers ? (
        <g>
          <rect x="110" y="64" width="100" height="18" fill={c1} stroke="#141413" strokeWidth="1.4" />
          <path
            d="M110 82 L210 82 L226 376 L172 376 L160 198 L148 376 L94 376 Z"
            fill={c1}
            stroke="#141413"
            strokeWidth="1.4"
          />
          <path d="M104 268 L153 268 L148 376 L94 376 Z" fill={c2} stroke="#141413" strokeWidth="1.1" />
          <path d="M167 268 L216 268 L226 376 L172 376 Z" fill={c2} stroke="#141413" strokeWidth="1.1" />
          <rect x="108" y="79" width="104" height="7" fill={c4} stroke="#141413" strokeWidth="1" />
        </g>
      ) : isCorset ? (
        <g>
          <path
            d={
              view === 'front'
                ? 'M106 108 C126 128 148 124 160 112 C172 124 194 128 214 108 L222 184 L204 282 L160 302 L116 282 L98 184 Z'
                : 'M108 114 L212 114 L218 184 L204 282 L116 282 L102 184 Z'
            }
            fill={c1}
            stroke="#141413"
            strokeWidth="1.5"
          />
          <path
            d="M132 118 L138 292 M160 114 L160 300 M188 118 L182 292"
            stroke={c3}
            strokeWidth="1.4"
            strokeDasharray="3 2"
          />
          <path d="M106 112 L132 118 L138 290 L116 282 Z" fill={c2} fillOpacity="0.6" stroke="#141413" strokeWidth="1" />
          <path d="M214 112 L188 118 L182 290 L204 282 Z" fill={c2} fillOpacity="0.6" stroke="#141413" strokeWidth="1" />
          <rect x="112" y="274" width="96" height="8" fill={c4} stroke="#141413" strokeWidth="1" />
        </g>
      ) : isTopOrShirt ? (
        <g>
          <path
            d={
              targetCategory === 'top'
                ? 'M116 86 L204 86 L216 266 L104 266 Z'
                : 'M114 72 L206 72 L248 122 L260 250 L226 256 L208 144 L212 292 L108 292 L112 144 L94 256 L60 250 L72 122 Z'
            }
            fill={c1}
            stroke="#141413"
            strokeWidth="1.5"
          />
          <path
            d="M114 72 L206 72 L206 124 L114 124 Z"
            fill={c2}
            fillOpacity="0.65"
            stroke="#141413"
            strokeWidth="1"
          />
          {view === 'front' && (
            <>
              <path d="M138 72 L160 108 L182 72 Z" fill={c3} stroke="#141413" strokeWidth="1.2" />
              <line x1="160" y1="108" x2="160" y2="288" stroke={c4} strokeWidth="2" />
            </>
          )}
        </g>
      ) : isJacketOrCoat ? (
        <g>
          <path
            d={
              targetCategory === 'coat'
                ? 'M118 54 L202 54 L246 98 L262 248 L228 254 L208 134 L218 368 L102 368 L112 134 L92 254 L58 248 L74 98 Z'
                : 'M118 62 L202 62 L244 102 L262 248 L228 254 L208 134 L214 298 L106 298 L112 134 L92 254 L58 248 L76 102 Z'
            }
            fill={c1}
            stroke="#141413"
            strokeWidth="1.4"
          />
          <path
            d="M118 62 L160 162 L134 150 Z M202 62 L160 162 L186 150 Z"
            fill={c3}
            stroke="#141413"
            strokeWidth="1.2"
          />
          <rect x="58" y="236" width="35" height="14" fill={c4} stroke="#141413" strokeWidth="1" />
          <rect x="227" y="236" width="35" height="14" fill={c4} stroke="#141413" strokeWidth="1" />
        </g>
      ) : isTwoPiece ? (
        <g>
          {/* Upper structured top/vest */}
          <path
            d="M118 64 L202 64 L210 166 L110 166 Z"
            fill={c1}
            stroke="#141413"
            strokeWidth="1.4"
          />
          <path d="M138 64 L160 112 L182 64 Z" fill={c3} stroke="#141413" strokeWidth="1.2" />
          {/* Separate lower coordinated skirt/trouser block */}
          <rect x="114" y="180" width="92" height="14" fill={c4} stroke="#141413" strokeWidth="1.2" />
          <path
            d="M114 194 L206 194 L246 368 L74 368 Z"
            fill={c2}
            stroke="#141413"
            strokeWidth="1.4"
          />
          <path d="M114 194 L206 194 L246 368 L74 368 Z" fill={`url(#pleats-${safePatternId})`} />
        </g>
      ) : (
        <g>
          {/* Dress / Custom silhouette */}
          <path
            d={
              view === 'front'
                ? 'M122 60 C138 78 182 78 198 60 L206 108 L194 162 L126 162 L114 108 Z'
                : 'M122 66 L198 66 L204 112 L194 162 L126 162 L116 112 Z'
            }
            fill={c1}
            stroke="#141413"
            strokeWidth="1.5"
          />
          <path
            d={
              view === 'front'
                ? 'M122 60 C138 78 182 78 198 60 L206 108 L194 162 L126 162 L114 108 Z'
                : 'M122 66 L198 66 L204 112 L194 162 L126 162 L116 112 Z'
            }
            fill={`url(#twill-${safePatternId})`}
          />
          <path d="M140 72 L144 162" stroke="#FAF8F5" strokeOpacity="0.6" strokeDasharray="3 2" strokeWidth="1" />
          <path d="M180 72 L176 162" stroke="#FAF8F5" strokeOpacity="0.6" strokeDasharray="3 2" strokeWidth="1" />

          {view === 'front' ? (
            isWrap ? (
              <path d="M122 60 L196 162 L126 162 L114 108 Z" fill={c3} fillOpacity="0.45" stroke="#141413" strokeWidth="1.2" />
            ) : (
              <path
                d="M122 52 L142 56 L174 134 L128 96 Z"
                fill={c3}
                stroke="#141413"
                strokeWidth="1.3"
              />
            )
          ) : (
            <g>
              <line x1="160" y1="66" x2="160" y2="236" stroke="#FAF8F5" strokeWidth="1.5" strokeDasharray="2 2" />
              <rect x="157" y="66" width="6" height="9" fill="#8C7355" />
            </g>
          )}

          <path
            d={
              isAsymmetric
                ? 'M126 162 L194 162 L262 356 L168 386 L62 344 Z'
                : 'M126 162 L194 162 L248 368 L72 368 Z'
            }
            fill={c2}
            stroke="#141413"
            strokeWidth="1.5"
          />
          <path
            d={
              isAsymmetric
                ? 'M126 162 L194 162 L262 356 L168 386 L62 344 Z'
                : 'M126 162 L194 162 L248 368 L72 368 Z'
            }
            fill={`url(#pleats-${safePatternId})`}
          />
          <path
            d="M123 158 Q160 168 197 158 L195 168 Q160 178 125 168 Z"
            fill={c4}
            stroke="#141413"
            strokeWidth="1.1"
          />
        </g>
      )}

      {/* Dynamic Dimension Callouts */}
      <line x1="36" y1="60" x2="36" y2="384" stroke="#8C7355" strokeWidth="0.9" />
      <line x1="32" y1="60" x2="40" y2="60" stroke="#8C7355" strokeWidth="0.9" />
      <line x1="32" y1="384" x2="40" y2="384" stroke="#8C7355" strokeWidth="0.9" />
      <text x="16" y="232" fill="#5C564F" fontSize="9" fontFamily="IBM Plex Mono, monospace" transform="rotate(-90 16 232)">
        ~{totalHeightCm} CM · {concept.patternPieces.length} PCS
      </text>
    </svg>
  );
};
