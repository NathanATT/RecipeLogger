import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import type { IconType } from 'react-icons';
import {
  LuX,
  LuArrowLeft,
  LuArrowRight,
  LuCheck,
  LuUtensilsCrossed,
  LuLeaf,
  LuShoppingCart,
  LuChefHat,
  LuCalculator,
  LuSettings,
  LuFilter,
  LuPackagePlus,
  LuEye,
  LuUsers,
  LuGraduationCap,
} from 'react-icons/lu';
import * as api from '../api/apiService';
import './Tutorial.css';

/** Special route: the details page of the first recipe, looked up when the step opens. */
const FIRST_RECIPE = 'first-recipe';

interface TutorialStep {
  icon: IconType;
  /** Small label above the title, usually the page the step is about. */
  eyebrow: string;
  title: string;
  body: ReactNode;
  /** Page shown while this step is open. */
  route: string;
  /** `data-tour` value of the element to spotlight. Without one the card is centred. */
  target?: string;
  tone?: 'green' | 'orange';
  /**
   * Only show this step when the data it points at exists (or, for the `no*`
   * values, when it doesn't), so the tour works on an empty database too.
   */
  when?: 'hasIngredients' | 'hasRecipes' | 'noRecipes';
}

interface DataFlags {
  hasIngredients: boolean;
  hasRecipes: boolean;
}

const allSteps: TutorialStep[] = [
  {
    icon: LuUtensilsCrossed,
    eyebrow: 'Welcome',
    title: 'Welcome to RecipeLogger',
    route: '/',
    body: (
      <>
        <p>
          RecipeLogger works out what each recipe really costs from what you pay for your ingredients, then suggests a
          selling price.
        </p>
        <ol className="tutorial-flow">
          <li><strong>Ingredients</strong> list what you buy, including packaging.</li>
          <li><strong>Purchases</strong> record what you paid, so each ingredient gets a price.</li>
          <li><strong>Recipes</strong> combine them and show cost, price and profit.</li>
        </ol>
        <p className="tutorial-muted">
          We'll highlight what to click on each page. You can reopen this any time from Settings.
        </p>
      </>
    ),
  },
  {
    icon: LuLeaf,
    eyebrow: 'Ingredients',
    title: 'Add an ingredient',
    route: '/ingredients',
    target: 'add-ingredient',
    body: (
      <>
        <p>
          Click <strong>Add Ingredient</strong>, type a name, and choose its type: <strong>Ingredient</strong> for food,
          or <strong>Packaging</strong> for boxes, bags and labels.
        </p>
        <p className="tutorial-muted">
          No need to add everything now: any new name you use in a recipe is added here for you.
        </p>
      </>
    ),
  },
  {
    icon: LuFilter,
    eyebrow: 'Ingredients',
    title: 'Switch between ingredients and packaging',
    route: '/ingredients',
    target: 'category-tabs',
    body: (
      <p>
        Use these tabs to show everything, just ingredients, or just packaging. Ingredients are priced per gram and
        packaging per piece.
      </p>
    ),
  },
  {
    icon: LuPackagePlus,
    eyebrow: 'Ingredients',
    title: 'Log a price from any row',
    route: '/ingredients',
    target: 'row-log-purchase',
    tone: 'orange',
    when: 'hasIngredients',
    body: (
      <p>
        This button on each row logs a purchase for that item. Its price column then updates to the latest price you
        paid.
      </p>
    ),
  },
  {
    icon: LuShoppingCart,
    eyebrow: 'Purchases',
    title: 'Log what you buy',
    route: '/purchases',
    target: 'log-purchase',
    tone: 'orange',
    body: (
      <>
        <p>
          After shopping, click <strong>Log Purchase</strong> and enter the item, the total you paid, and the quantity,
          e.g. <em>$4.50 for 2 kg of flour</em>.
        </p>
        <ul className="tutorial-tips">
          <li>Packaging is logged by the piece (<code>pcs</code>), e.g. $12 for 50 boxes.</li>
          <li>Your latest purchase sets the price. Older ones stay below as history.</li>
        </ul>
      </>
    ),
  },
  {
    icon: LuChefHat,
    eyebrow: 'Recipes',
    title: 'Create a recipe',
    route: '/',
    target: 'new-recipe',
    body: (
      <>
        <p>
          Click <strong>New Recipe</strong>, add a name and servings, then list ingredients one per line as{' '}
          <code>name amount unit</code>. Start a section with a dash:
        </p>
        <pre className="tutorial-example" aria-label="Example ingredient list">
{`- Dough
flour 500 g
yeast 10 g

- Packaging
cardboard box 1 pcs`}
        </pre>
      </>
    ),
  },
  {
    icon: LuEye,
    eyebrow: 'Recipes',
    title: 'Open a recipe',
    route: '/',
    target: 'view-details',
    when: 'hasRecipes',
    body: (
      <p>
        Click <strong>View Details</strong> on any recipe to see what every line costs and what to sell it for.
      </p>
    ),
  },
  {
    icon: LuUsers,
    eyebrow: 'Recipe details',
    title: 'Scale the batch',
    route: FIRST_RECIPE,
    target: 'servings',
    when: 'hasRecipes',
    body: (
      <p>
        Change the servings to make a bigger or smaller batch. Amounts and costs update straight away. Lines marked{' '}
        <strong>No price</strong> need a purchase logged.
      </p>
    ),
  },
  {
    icon: LuCalculator,
    eyebrow: 'Recipe details',
    title: 'Set your profit margin',
    route: FIRST_RECIPE,
    target: 'margin-slider',
    tone: 'orange',
    when: 'hasRecipes',
    body: (
      <>
        <p>
          Drag the slider to choose how much of the price is profit. The selling price and profit per serving update as
          you drag.
        </p>
        <p className="tutorial-muted">
          Total cost is ingredients, plus a misc cost for overheads like gas and labour, plus packaging.
        </p>
      </>
    ),
  },
  {
    icon: LuCalculator,
    eyebrow: 'Recipe details',
    title: 'See costs and set your price',
    route: '/',
    when: 'noRecipes',
    body: (
      <>
        <p>
          Once you've saved a recipe, click <strong>View Details</strong> on it to see what every line costs.
        </p>
        <ul className="tutorial-tips">
          <li>Change the <strong>servings</strong> to scale the batch. Amounts and costs update straight away.</li>
          <li>Drag the <strong>profit margin</strong> slider to get a selling price and profit per serving.</li>
          <li>Lines marked <strong>No price</strong> need a purchase logged.</li>
        </ul>
      </>
    ),
  },
  {
    icon: LuSettings,
    eyebrow: 'Settings',
    title: 'Set your defaults',
    route: '/settings',
    target: 'pricing-settings',
    body: (
      <p>
        Choose the <strong>default profit margin</strong> every recipe starts at and the <strong>misc cost</strong>{' '}
        percentage. Below this you can add units like <code>cup</code> and how many grams they weigh.
      </p>
    ),
  },
  {
    icon: LuGraduationCap,
    eyebrow: 'Settings',
    title: "You're all set",
    route: '/settings',
    target: 'replay-tutorial',
    body: <p>Come back here and click <strong>Replay tutorial</strong> whenever you want a refresher.</p>,
  },
];

const visibleSteps = (flags: DataFlags | null) =>
  allSteps.filter((s) => {
    if (!s.when) return true;
    // Until we know what data exists, assume none: never point at something missing.
    if (s.when === 'hasIngredients') return !!flags?.hasIngredients;
    if (s.when === 'hasRecipes') return !!flags?.hasRecipes;
    return !flags?.hasRecipes;
  });

/** Which data the tour can point at. Errors count as "none". */
async function loadDataFlags(): Promise<DataFlags> {
  const [ingredients, recipes] = await Promise.allSettled([api.getIngredients(), api.getRecipes()]);
  return {
    hasIngredients: ingredients.status === 'fulfilled' && ingredients.value.data.length > 0,
    hasRecipes: recipes.status === 'fulfilled' && recipes.value.data.length > 0,
  };
}

type Rect = { top: number; left: number; width: number; height: number };

/** How long to wait for a page to render the highlighted element before centring the card instead. */
const TARGET_TIMEOUT_MS = 2500;
const SPOT_PADDING = 6;
const GAP = 14;
const EDGE = 12;

const sameRect = (a: Rect | null, b: Rect | null) =>
  a === b ||
  (!!a && !!b && Math.abs(a.top - b.top) < 0.5 && Math.abs(a.left - b.left) < 0.5 &&
    Math.abs(a.width - b.width) < 0.5 && Math.abs(a.height - b.height) < 0.5);

/** Where the card goes relative to the highlighted element: below, above, or pinned to the bottom. */
function placeCard(rect: Rect, card: { width: number; height: number }) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const left = Math.min(Math.max(rect.left + rect.width / 2 - card.width / 2, EDGE), vw - card.width - EDGE);
  const below = rect.top + rect.height + SPOT_PADDING + GAP;
  if (below + card.height + EDGE <= vh) return { top: below, left };
  const above = rect.top - SPOT_PADDING - GAP - card.height;
  if (above >= EDGE) return { top: above, left };
  return { top: vh - card.height - EDGE, left };
}

interface TutorialProps {
  onClose: () => void;
}

const Tutorial: React.FC<TutorialProps> = ({ onClose }) => {
  const [index, setIndex] = useState(0);
  const [flags, setFlags] = useState<DataFlags | null>(null);
  const [rect, setRect] = useState<Rect | null>(null);
  const [cardSize, setCardSize] = useState<{ width: number; height: number } | null>(null);
  const [targetMissing, setTargetMissing] = useState(false);
  const navigate = useNavigate();
  const cardRef = useRef<HTMLDivElement>(null);
  const firstRecipePath = useRef<string | null>(null);
  const steps = visibleSteps(flags);
  const current = Math.min(index, steps.length - 1);
  const step = steps[current];
  const isFirst = current === 0;
  const isLast = current === steps.length - 1;

  // Find out what data exists, and check again on each step in case some was just added.
  // When the list of steps changes, stay on the same step.
  const flagsRef = useRef<DataFlags | null>(null);
  useEffect(() => {
    let cancelled = false;
    loadDataFlags().then((next) => {
      const prev = flagsRef.current;
      if (cancelled || (prev && prev.hasIngredients === next.hasIngredients && prev.hasRecipes === next.hasRecipes)) {
        return;
      }
      const currentTitle = visibleSteps(prev)[index]?.title;
      flagsRef.current = next;
      if (next.hasRecipes !== prev?.hasRecipes) firstRecipePath.current = null;
      setFlags(next);
      const newIndex = visibleSteps(next).findIndex((s) => s.title === currentTitle);
      if (newIndex >= 0 && newIndex !== index) setIndex(newIndex);
    });
    return () => {
      cancelled = true;
    };
  }, [index]);

  // Show the page each step talks about.
  useEffect(() => {
    let cancelled = false;
    const go = async () => {
      let path = step.route;
      if (path === FIRST_RECIPE) {
        if (!firstRecipePath.current) {
          try {
            const { data } = await api.getRecipes();
            firstRecipePath.current = data.length ? `/recipe/${data[0]._id}` : '/';
          } catch {
            firstRecipePath.current = '/';
          }
        }
        path = firstRecipePath.current;
      }
      if (!cancelled) navigate(path);
    };
    go();
    return () => {
      cancelled = true;
    };
  }, [step.route, navigate]);

  // Follow the highlighted element every frame: it may appear late (pages load data),
  // move (scrolling, resizing) or never appear (e.g. no recipes yet).
  useEffect(() => {
    setRect(null);
    setTargetMissing(false);
    if (!step.target) return;

    const selector = `[data-tour="${step.target}"]`;
    const startedAt = performance.now();
    let scrolled = false;
    let last: Rect | null = null;
    let frame = 0;

    const tick = () => {
      const el = document.querySelector<HTMLElement>(selector);
      const box = el?.getBoundingClientRect();
      if (el && box && box.width > 0) {
        if (!scrolled) {
          scrolled = true;
          // Bring it into view inside any sideways-scrolling container (e.g. wide tables on phones),
          // then scroll the page so the card fits underneath it where possible.
          el.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'auto' });
          const placed = el.getBoundingClientRect();
          const header = document.querySelector('.top-nav')?.getBoundingClientRect().bottom ?? 0;
          const cardHeight = cardRef.current?.offsetHeight ?? 260;
          const fitsBelow = placed.bottom + SPOT_PADDING + GAP + cardHeight + EDGE <= window.innerHeight;
          if (placed.top < header + EDGE || !fitsBelow) {
            window.scrollBy({ top: placed.top - header - 24, behavior: 'auto' });
          }
          frame = requestAnimationFrame(tick);
          return;
        }
        const next = { top: box.top, left: box.left, width: box.width, height: box.height };
        if (!sameRect(last, next)) {
          last = next;
          setRect(next);
        }
      } else if (last) {
        last = null;
        setRect(null);
      } else if (performance.now() - startedAt > TARGET_TIMEOUT_MS) {
        setTargetMissing(true);
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [step.target, index]);

  // Measure the card so it can sit next to the highlight without going off screen.
  useEffect(() => {
    const card = cardRef.current;
    if (!card) return;
    const measure = () => {
      const next = { width: card.offsetWidth, height: card.offsetHeight };
      setCardSize((prev) => (prev && prev.width === next.width && prev.height === next.height ? prev : next));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(card);
    return () => observer.disconnect();
  }, []);

  // Keep keyboard focus on the card as it changes step.
  useEffect(() => {
    cardRef.current?.focus({ preventScroll: true });
  }, [index]);

  const stepCount = steps.length;
  const goTo = useCallback((i: number) => setIndex(Math.max(0, Math.min(stepCount - 1, i))), [stepCount]);

  const finish = useCallback(() => {
    onClose();
    navigate('/');
  }, [onClose, navigate]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight') setIndex((i) => Math.min(stepCount - 1, i + 1));
      else if (e.key === 'ArrowLeft') setIndex((i) => Math.max(0, i - 1));
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onClose, stepCount]);

  useEffect(() => {
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = overflow;
    };
  }, []);

  const spotlit = !!step.target && !!rect;
  const centred = !step.target || targetMissing;
  // While a page is still loading its highlighted element, keep the card out of sight.
  const waiting = !spotlit && !centred;
  const cardPosition = spotlit && rect && cardSize ? placeCard(rect, cardSize) : null;

  const Icon = step.icon;

  return (
    <div className={`tutorial-layer ${spotlit ? 'spotlit' : 'dimmed'}`}>
      {spotlit && rect && (
        <div
          className="tutorial-spotlight"
          aria-hidden="true"
          style={{
            top: rect.top - SPOT_PADDING,
            left: rect.left - SPOT_PADDING,
            width: rect.width + SPOT_PADDING * 2,
            height: rect.height + SPOT_PADDING * 2,
          }}
        />
      )}

      <div
        ref={cardRef}
        className={`tutorial-card ${cardPosition ? 'anchored' : 'centred'} ${waiting ? 'waiting' : ''}`}
        style={cardPosition ? { top: cardPosition.top, left: cardPosition.left } : undefined}
        role="dialog"
        aria-modal="true"
        aria-labelledby="tutorial-title"
        tabIndex={-1}
      >
        <button className="modal-close-button" onClick={onClose} aria-label="Close tutorial">
          <LuX />
        </button>

        <div className="tutorial-header">
          <span className={`tutorial-icon ${step.tone === 'orange' ? 'orange' : ''}`} aria-hidden="true">
            <Icon />
          </span>
          <div>
            <span className="tutorial-eyebrow">
              {step.eyebrow} · {current + 1} of {steps.length}
            </span>
            <h2 id="tutorial-title">{step.title}</h2>
          </div>
        </div>

        <div className="tutorial-body" key={index}>
          {step.body}
          {step.target && targetMissing && (
            <p className="tutorial-muted">
              {step.route === FIRST_RECIPE || step.target === 'view-details'
                ? 'Create a recipe first to see this part.'
                : "We couldn't find this on the page yet, but it works the same way."}
            </p>
          )}
        </div>

        <div className="tutorial-footer">
          <div className="tutorial-dots" role="tablist" aria-label="Tutorial steps">
            {steps.map((s, i) => (
              <button
                key={s.title}
                type="button"
                role="tab"
                aria-selected={i === current}
                aria-label={`Step ${i + 1}: ${s.title}`}
                className={i === current ? 'active' : ''}
                onClick={() => goTo(i)}
              />
            ))}
          </div>

          <div className="tutorial-actions">
            {isFirst ? (
              <button type="button" className="btn btn-ghost" onClick={onClose}>
                Skip
              </button>
            ) : (
              <button type="button" className="btn btn-outline" onClick={() => goTo(current - 1)}>
                <LuArrowLeft /> Back
              </button>
            )}
            {isLast ? (
              <button type="button" className="btn btn-primary" onClick={finish}>
                <LuCheck /> Start cooking
              </button>
            ) : (
              <button type="button" className="btn btn-primary" onClick={() => goTo(current + 1)}>
                {isFirst ? 'Show me around' : 'Next'} <LuArrowRight />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Tutorial;
