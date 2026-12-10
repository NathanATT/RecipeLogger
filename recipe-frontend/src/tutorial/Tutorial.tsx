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
} from 'react-icons/lu';
import './Tutorial.css';

interface TutorialStep {
  icon: IconType;
  /** Small label above the title, usually the page the step is about. */
  eyebrow: string;
  title: string;
  body: ReactNode;
  /** Page shown behind the card while this step is open. */
  route?: string;
  tone?: 'green' | 'orange';
}

const steps: TutorialStep[] = [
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
        <p className="tutorial-muted">This takes about a minute. You can reopen it any time from Settings.</p>
      </>
    ),
  },
  {
    icon: LuLeaf,
    eyebrow: 'Ingredients page',
    title: 'Add your ingredients and packaging',
    route: '/ingredients',
    body: (
      <>
        <p>
          Click <strong>Add Ingredient</strong> and give it a name. Set the type to <strong>Packaging</strong> for
          boxes, bags and labels, which are priced per piece instead of per gram.
        </p>
        <ul className="tutorial-tips">
          <li>Use the <strong>All / Ingredients / Packaging</strong> tabs and the search box to find items.</li>
          <li>The price column shows the latest price per gram, or per piece for packaging.</li>
          <li>You don't have to add everything up front: new names in a recipe are added here automatically.</li>
        </ul>
      </>
    ),
  },
  {
    icon: LuShoppingCart,
    eyebrow: 'Purchases page',
    title: 'Log what you buy',
    route: '/purchases',
    tone: 'orange',
    body: (
      <>
        <p>
          Each time you shop, click <strong>Log Purchase</strong> and enter the item, the total price paid, and the
          quantity and unit, for example <em>$4.50 for 2 kg of flour</em>.
        </p>
        <ul className="tutorial-tips">
          <li>Packaging is logged by the piece (<code>pcs</code>), e.g. $12 for 50 boxes.</li>
          <li>Your most recent purchase sets the ingredient's price, and older ones stay here as price history.</li>
          <li>You can also log a purchase straight from an ingredient's row on the Ingredients page.</li>
        </ul>
      </>
    ),
  },
  {
    icon: LuChefHat,
    eyebrow: 'Recipes page',
    title: 'Create a recipe',
    route: '/',
    body: (
      <>
        <p>
          Click <strong>New Recipe</strong>, add a name and servings, then type or paste the ingredients, one per line
          as <code>name amount unit</code>. Start a section with a dash, and put boxes and bags under{' '}
          <code>- Packaging</code>.
        </p>
        <pre className="tutorial-example" aria-label="Example ingredient list">
{`- Dough
flour 500 g
yeast 10 g

- Packaging
cardboard box 1 pcs`}
        </pre>
        <p className="tutorial-muted">
          The sidebar in the form lists the ingredient names and units the app already knows.
        </p>
      </>
    ),
  },
  {
    icon: LuCalculator,
    eyebrow: 'Recipe details',
    title: 'Check costs and set your price',
    route: '/',
    tone: 'orange',
    body: (
      <>
        <p>
          Open a recipe with <strong>View Details</strong> to see the cost of every line and the price analysis.
        </p>
        <ul className="tutorial-tips">
          <li>Change the servings to scale the whole batch up or down.</li>
          <li>
            Total cost is ingredients, plus a <strong>misc cost</strong> for overheads like gas and labour, plus
            packaging.
          </li>
          <li>
            Drag the <strong>profit margin</strong> slider to see the selling price and profit per serving update
            live.
          </li>
          <li>A warning lists any ingredient with no purchase logged yet, since it counts as $0.</li>
        </ul>
      </>
    ),
  },
  {
    icon: LuSettings,
    eyebrow: 'Settings page',
    title: 'Fine-tune your defaults',
    route: '/settings',
    body: (
      <>
        <ul className="tutorial-tips">
          <li>Set the <strong>default profit margin</strong> every recipe's slider starts at.</li>
          <li>Set the <strong>misc cost</strong> percentage added on top of ingredient cost.</li>
          <li>
            Add <strong>custom conversions</strong> for units like <code>cup</code> or <code>tbsp</code>, so the app
            knows how many grams they weigh.
          </li>
        </ul>
        <p className="tutorial-muted">
          You can replay this tutorial from the Tutorial card at the bottom of Settings.
        </p>
      </>
    ),
  },
];

interface TutorialProps {
  onClose: () => void;
}

const Tutorial: React.FC<TutorialProps> = ({ onClose }) => {
  const [index, setIndex] = useState(0);
  const navigate = useNavigate();
  const dialogRef = useRef<HTMLDivElement>(null);
  const step = steps[index];
  const isFirst = index === 0;
  const isLast = index === steps.length - 1;

  // Show the page each step talks about behind the card.
  useEffect(() => {
    if (step.route) navigate(step.route);
  }, [step.route, navigate]);

  // Keep keyboard focus on the dialog as it changes step.
  useEffect(() => {
    dialogRef.current?.focus();
  }, [index]);

  const goTo = useCallback((i: number) => setIndex(Math.max(0, Math.min(steps.length - 1, i))), []);

  const finish = useCallback(() => {
    onClose();
    navigate('/');
  }, [onClose, navigate]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight') setIndex((i) => Math.min(steps.length - 1, i + 1));
      else if (e.key === 'ArrowLeft') setIndex((i) => Math.max(0, i - 1));
    };
    document.addEventListener('keydown', onKeyDown);
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = overflow;
    };
  }, [onClose]);

  const Icon = step.icon;

  return (
    <div className="modal-overlay tutorial-overlay">
      <div
        ref={dialogRef}
        className="modal-content tutorial-card"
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
              {step.eyebrow} · Step {index + 1} of {steps.length}
            </span>
            <h2 id="tutorial-title">{step.title}</h2>
          </div>
        </div>

        <div className="tutorial-body" key={index}>
          {step.body}
        </div>

        <div className="tutorial-footer">
          <div className="tutorial-dots" role="tablist" aria-label="Tutorial steps">
            {steps.map((s, i) => (
              <button
                key={s.title}
                type="button"
                role="tab"
                aria-selected={i === index}
                aria-label={`Step ${i + 1}: ${s.title}`}
                className={i === index ? 'active' : ''}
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
              <button type="button" className="btn btn-outline" onClick={() => goTo(index - 1)}>
                <LuArrowLeft /> Back
              </button>
            )}
            {isLast ? (
              <button type="button" className="btn btn-primary" onClick={finish}>
                <LuCheck /> Start cooking
              </button>
            ) : (
              <button type="button" className="btn btn-primary" onClick={() => goTo(index + 1)}>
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
