import { useState } from 'react';
import { BackgroundRecipe, DesignRecipe } from '../recipe';
import { PRINT_DPI, PRODUCTS, wrapPx, type Product, type ProductId } from '../../../shared/products.ts';
import type { RenderStats } from '../render/renderWrap';
import { Tumbler3D } from './Tumbler3D';
import { FlatView } from './FlatView';
import { BackgroundPicker } from './BackgroundPicker';

/** The raw recipe JSON is for us, not customers: add ?debug to the URL (dev server only) to see it. */
const SHOW_RECIPE = import.meta.env.DEV && new URLSearchParams(location.search).has('debug');

interface Props {
  product: Product;
  onProductChange(id: ProductId): void;
  source: HTMLCanvasElement;
  version: number;
  recipe: DesignRecipe | null;
  palette: string[];
  stats: RenderStats;
  onDownload(): void;
  onOrder(): void;
  onBackgroundChange(bg: BackgroundRecipe): void;
}

function quality(ppi: number | null) {
  if (ppi === null) return null;
  const n = Math.round(ppi);
  if (ppi >= 200) return { level: 'good', label: `Sharp print (${n} ppi)` };
  if (ppi >= 130) return { level: 'ok', label: `OK print quality (${n} ppi)` };
  return { level: 'low', label: `Low resolution (${n} ppi): may print blurry, a larger original photo would help` };
}

export function PreviewPanel({ product, onProductChange, source, version, recipe, palette, stats, onDownload, onOrder, onBackgroundChange }: Props) {
  const [tab, setTab] = useState<'3d' | 'flat'>('3d');
  const [autoRotate, setAutoRotate] = useState(true);
  const [seamCheck, setSeamCheck] = useState(false);
  /** Phones show one of the two pickers at a time (desktop shows both; see styles.css). */
  const [tool, setTool] = useState<'tumbler' | 'colour'>('tumbler');
  const bg = recipe?.background ?? { style: 'solid' as const, colors: ['#ffffff'] };
  const q = quality(stats.photoPpi);
  const px = wrapPx(product);

  return (
    <section className={`preview tool-${tool}`}>
      <div className="preview-head">
        <div className="tabs" role="tablist">
          <button role="tab" aria-selected={tab === '3d'} className={tab === '3d' ? 'active' : ''} onClick={() => setTab('3d')}>
            3D preview
          </button>
          <button role="tab" aria-selected={tab === 'flat'} className={tab === 'flat' ? 'active' : ''} onClick={() => setTab('flat')}>
            Flat print
          </button>
        </div>
        {tab === '3d' ? (
          <label className="toggle">
            <input type="checkbox" checked={autoRotate} onChange={(e) => setAutoRotate(e.target.checked)} />
            Spin
          </label>
        ) : (
          <label className="toggle">
            <input type="checkbox" checked={seamCheck} onChange={(e) => setSeamCheck(e.target.checked)} />
            Check seam
          </label>
        )}
      </div>

      <div className="stage">
        {tab === '3d' ? (
          <Tumbler3D product={product} source={source} version={version} autoRotate={autoRotate} />
        ) : (
          <FlatView source={source} version={version} seamCheck={seamCheck} />
        )}
        {recipe && <div className="design-title">{recipe.title}</div>}
        {!recipe && <div className="stage-empty">Your design will appear on the tumbler here</div>}
        {tab === '3d' && <div className="stage-hint">Drag to turn<span className="hint-mouse"> · scroll to zoom</span></div>}
      </div>

      <div className="tool-tabs seg" role="tablist" aria-label="Customise">
        <button role="tab" aria-selected={tool === 'tumbler'} className={tool === 'tumbler' ? 'active' : ''} onClick={() => setTool('tumbler')}>
          <ProductIcon product={product} />
          {product.name}
        </button>
        <button role="tab" aria-selected={tool === 'colour'} className={tool === 'colour' ? 'active' : ''} onClick={() => setTool('colour')}>
          <span className="tool-dot" style={{ background: bg.colors.length > 1 ? `linear-gradient(${bg.colors.join(', ')})` : bg.colors[0] }} />
          Colour
        </button>
      </div>

      <div className="product-picker" role="radiogroup" aria-label="Tumbler">
        <span className="picker-label">Tumbler</span>
        {PRODUCTS.map((p) => (
          <button
            key={p.id}
            role="radio"
            aria-checked={p.id === product.id}
            className={`product-chip ${p.id === product.id ? 'active' : ''}`}
            title={p.blurb}
            onClick={() => onProductChange(p.id)}
          >
            <ProductIcon product={p} />
            {p.name}
          </button>
        ))}
      </div>

      <BackgroundPicker
        background={bg}
        palette={palette}
        onChange={onBackgroundChange}
      />

      <div className="preview-foot">
        <div className="foot-info">
          <div className="meta">
            <span>
              {product.name} · {product.wrap.widthIn} × {product.wrap.heightIn} in · {px.widthPx} × {px.heightPx} px · {PRINT_DPI} DPI
            </span>
            {q && <span className={`quality quality-${q.level}`}>{q.label}</span>}
          </div>
        </div>
        <div className="foot-actions">
          {/* Customers never get the full-res print file; this button is for development only. */}
          {import.meta.env.DEV && (
            <button className="secondary-btn" disabled={!recipe} onClick={onDownload} title="Development only">
              Download PNG (dev)
            </button>
          )}
          <button className="download-btn" disabled={!recipe} onClick={onOrder}>
            Order<span className="long-label"> this design</span>
          </button>
        </div>
      </div>

      {SHOW_RECIPE && recipe && (
        <details className="recipe-json">
          <summary>Design recipe (what the AI returned)</summary>
          <pre>{JSON.stringify(recipe, null, 2)}</pre>
        </details>
      )}
    </section>
  );
}

/** A tiny outline of the cup, drawn to scale so the sizes can be compared at a glance. */
function ProductIcon({ product }: { product: Product }) {
  const s = 2.2; // px per inch
  const w = (product.wrap.widthIn / Math.PI) * s;
  const h = product.wrap.heightIn * s;
  return (
    <svg width="34" height="26" viewBox="0 0 34 26" aria-hidden>
      <rect x={17 - w / 2} y={25 - h} width={w} height={h} rx="1.5" fill="currentColor" opacity="0.25" stroke="currentColor" />
      <rect x={17 - w / 2 - 0.5} y={25 - h - 2.5} width={w + 1} height="2.5" rx="1" fill="currentColor" />
      {product.handle && (
        <path d={`M ${17 + w / 2} ${25 - h * 0.8} h 3 a 2 2 0 0 1 2 2 v ${h * 0.4} a 2 2 0 0 1 -2 2 h -3`} fill="none" stroke="currentColor" strokeWidth="1.5" />
      )}
    </svg>
  );
}
