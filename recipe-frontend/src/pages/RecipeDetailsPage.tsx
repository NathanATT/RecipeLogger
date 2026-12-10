import React, { useState, useEffect, useMemo } from 'react';
import { useParams, Link } from 'react-router-dom';
import * as api from '../api/apiService';
import type { Recipe, RecipeCost, IngredientCostLine, RecipeIngredient } from '../types';
import './RecipeDetailsPage.css';
import {
  LuArrowLeft,
  LuCalculator,
  LuUsers,
  LuChefHat,
  LuListChecks,
  LuPackage,
  LuRotateCcw,
  LuTriangleAlert,
} from 'react-icons/lu';
import {
  formatMoney,
  miscCostFor,
  sellingPriceFor,
  withPricingDefaults,
  MAX_PROFIT_MARGIN,
} from '../utils/pricing';

type Line = { ingredient: RecipeIngredient; cost?: IngredientCostLine };

const RecipeDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();

  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [baseCost, setBaseCost] = useState<RecipeCost | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [desiredServings, setDesiredServings] = useState<number>(0);
  const [pricing, setPricing] = useState(withPricingDefaults(null));
  const [profitMargin, setProfitMargin] = useState<number>(pricing.defaultProfitMargin);

  useEffect(() => {
    if (!id) {
      setError("No recipe ID provided.");
      setIsLoading(false);
      return;
    }

    const loadRecipeData = async () => {
      try {
        setIsLoading(true);
        const [recipeRes, costRes, settingsRes] = await Promise.all([
          api.getRecipeById(id),
          api.getRecipeCost(id),
          // Pricing still works on defaults if settings can't be read.
          api.getSettings().catch(() => null),
        ]);

        setRecipe(recipeRes.data);
        setBaseCost(costRes.data);
        setDesiredServings(recipeRes.data.servings || 1);
        const pricingSettings = withPricingDefaults(settingsRes?.data);
        setPricing(pricingSettings);
        setProfitMargin(pricingSettings.defaultProfitMargin);
        setError(null);
      } catch (err) {
        setError("Failed to load recipe details.");
        console.error(err);
      } finally {
        setIsLoading(false);
      }
    };

    loadRecipeData();
  }, [id]);

  // Line up each recipe line with its cost, and pull packaging out into its own list.
  const { groups, packaging } = useMemo(() => {
    const costByPosition = new Map(
      (baseCost?.ingredientCosts ?? []).map((c) => [`${c.groupIndex}-${c.index}`, c])
    );
    const groups: { groupName: string; lines: Line[] }[] = [];
    const packaging: Line[] = [];
    (recipe?.ingredientGroups ?? []).forEach((group, groupIndex) => {
      const lines: Line[] = [];
      group.ingredients.forEach((ingredient, index) => {
        const cost = costByPosition.get(`${groupIndex}-${index}`);
        if (cost?.category === 'packaging') packaging.push({ ingredient, cost });
        else lines.push({ ingredient, cost });
      });
      if (lines.length > 0) groups.push({ groupName: group.groupName, lines });
    });
    return { groups, packaging };
  }, [recipe, baseCost]);

  if (isLoading) return <div className="loading-spinner">Loading recipe...</div>;
  if (error || !recipe) {
    return (
      <div className="page-container">
        <Link to="/" className="back-link"><LuArrowLeft /> Back to Recipes</Link>
        <div className="error-message">{error || 'Recipe not found.'}</div>
      </div>
    );
  }

  // --- Calculation Logic (everything scales with the servings) ---
  const originalServings = recipe.servings || 1;
  const scalingFactor = desiredServings / originalServings;

  const ingredientCost = (baseCost?.ingredientTotal ?? 0) * scalingFactor;
  const packagingCost = (baseCost?.packagingTotal ?? 0) * scalingFactor;
  const miscCost = miscCostFor(ingredientCost, pricing.miscCostPercent);
  const totalCost = ingredientCost + miscCost + packagingCost;
  const costPerServing = desiredServings > 0 ? totalCost / desiredServings : 0;

  const pricePerServing = sellingPriceFor(costPerServing, profitMargin);
  const revenue = pricePerServing * desiredServings;
  const totalProfit = revenue - totalCost;
  const profitPerServing = desiredServings > 0 ? totalProfit / desiredServings : 0;

  const unconvertible = (baseCost?.ingredientCosts ?? []).filter((c) => c.unitError);
  const unpriced = (baseCost?.ingredientCosts ?? [])
    .filter((c) => !c.hasPrice && !c.unitError)
    .map((c) => c.name);

  const renderLine = ({ ingredient, cost }: Line, key: React.Key) => (
    <li key={key}>
      <span className="ing-name">{ingredient.ingredientName}</span>
      <span className="ing-amount mono">
        {+(ingredient.amount * scalingFactor).toFixed(2)} {ingredient.unit}
      </span>
      <span
        className={`ing-cost mono ${cost?.hasPrice ? '' : 'missing'}`}
        title={cost?.unitError}
      >
        {cost?.unitError ? 'Unknown unit' : cost?.hasPrice ? formatMoney(cost.cost * scalingFactor) : 'No price'}
      </span>
    </li>
  );

  return (
    <div className="page-container detail-page-container">
      <Link to="/" className="back-link"><LuArrowLeft /> Back to Recipes</Link>

      <header className="detail-header">
        <span className="icon-tile lg"><LuChefHat /></span>
        <div>
          <h1>{recipe.recipeName}</h1>
          <p className="page-subtitle">
            {recipe.description ? `${recipe.description} · ` : ''}
            <LuUsers className="inline-icon" /> {originalServings} servings
          </p>
        </div>
      </header>

      <div className="detail-grid">
        {/* --- Left Column: Ingredients and packaging with costs --- */}
        <section className="card card-padded">
          <div className="panel-heading">
            <h2 className="card-title"><LuListChecks /> Scaled Ingredients</h2>
            <div className="scaling-controls" data-tour="servings">
              <label htmlFor="servings">Servings</label>
              <input
                id="servings"
                type="number"
                min="1"
                className="form-input"
                value={desiredServings}
                onChange={(e) => setDesiredServings(parseInt(e.target.value, 10) || 0)}
              />
            </div>
          </div>

          <div className="ingredient-groups-list">
            {groups.map((group, groupIndex) => (
              <details key={groupIndex} open className="ingredient-group">
                <summary className="group-header">{group.groupName}</summary>
                <ul className="scaled-ingredient-list">
                  {group.lines.map((line, i) => renderLine(line, i))}
                </ul>
              </details>
            ))}
            {groups.length === 0 && <p className="profit-hint">No ingredients in this recipe yet.</p>}
          </div>
          <div className="subtotal-row">
            <span>Ingredients subtotal</span>
            <strong className="mono">{formatMoney(ingredientCost)}</strong>
          </div>

          <div className="packaging-section">
            <h3 className="section-title"><LuPackage /> Packaging</h3>
            {packaging.length > 0 ? (
              <>
                <ul className="scaled-ingredient-list">
                  {packaging.map((line, i) => renderLine(line, i))}
                </ul>
                <div className="subtotal-row">
                  <span>Packaging subtotal</span>
                  <strong className="mono">{formatMoney(packagingCost)}</strong>
                </div>
              </>
            ) : (
              <p className="profit-hint">
                No packaging yet. Edit the recipe and add a <code>- Packaging</code> section, e.g. <code>cardboard box 1 pcs</code>.
              </p>
            )}
          </div>
          {recipe.instructions && (
            <div className="recipe-instructions">
              <h3 className="section-title">Instructions</h3>
              <p>{recipe.instructions}</p>
            </div>
          )}
        </section>

        {/* --- Right Column: Price analysis --- */}
        <section className="card card-padded">
          <h2 className="card-title"><LuCalculator /> Price Analysis</h2>

          {unconvertible.length > 0 && (
            <div className="price-warning">
              <LuTriangleAlert />
              <span>
                {unconvertible.map((c) => `${c.name} (${c.unit})`).join(', ')}{' '}
                {unconvertible.length === 1 ? 'uses a unit' : 'use units'} that can't be turned into grams, so{' '}
                {unconvertible.length === 1 ? 'it counts' : 'they count'} as $0. Add the unit under Settings, then reload.
              </span>
            </div>
          )}

          {unpriced.length > 0 && (
            <div className="price-warning">
              <LuTriangleAlert />
              <span>
                No purchase logged yet for {unpriced.join(', ')}, so {unpriced.length === 1 ? 'it counts' : 'they count'} as $0.
              </span>
            </div>
          )}

          <table className="cost-breakdown">
            <caption>Cost for {desiredServings} servings</caption>
            <tbody>
              <tr>
                <th scope="row">Ingredients</th>
                <td className="mono">{formatMoney(ingredientCost)}</td>
              </tr>
              <tr>
                <th scope="row">
                  Misc cost <small>{pricing.miscCostPercent}% of ingredients</small>
                </th>
                <td className="mono">{formatMoney(miscCost)}</td>
              </tr>
              <tr>
                <th scope="row">Packaging</th>
                <td className="mono">{formatMoney(packagingCost)}</td>
              </tr>
            </tbody>
            <tfoot>
              <tr>
                <th scope="row">
                  Total cost <small>{formatMoney(costPerServing)} per serving</small>
                </th>
                <td className="mono">{formatMoney(totalCost)}</td>
              </tr>
            </tfoot>
          </table>

          <div className="margin-control" data-tour="margin-slider">
            <div className="margin-label-row">
              <label htmlFor="profitMargin">Profit margin</label>
              <strong>{profitMargin}%</strong>
            </div>
            <input
              id="profitMargin"
              type="range"
              min="0"
              max={MAX_PROFIT_MARGIN}
              step="1"
              value={profitMargin}
              onChange={(e) => setProfitMargin(Number(e.target.value))}
              style={{ '--fill': `${(profitMargin / MAX_PROFIT_MARGIN) * 100}%` } as React.CSSProperties}
            />
            <div className="margin-hint-row">
              <small>Share of the selling price kept as profit</small>
              {profitMargin !== pricing.defaultProfitMargin && (
                <button type="button" className="link-button" onClick={() => setProfitMargin(pricing.defaultProfitMargin)}>
                  <LuRotateCcw /> Reset to {pricing.defaultProfitMargin}%
                </button>
              )}
            </div>
          </div>

          <div className="cost-tiles">
            <div className="cost-tile highlight">
              <span>Selling price</span>
              <strong>{formatMoney(pricePerServing)}</strong>
              <small>per serving</small>
            </div>
            <div className="cost-tile">
              <span>Batch price</span>
              <strong>{formatMoney(revenue)}</strong>
              <small>for {desiredServings} servings</small>
            </div>
          </div>

          <div className="profit-results">
            <h4>Profit Analysis</h4>
            <div className="result-grid">
              <div><span>Total revenue</span><strong>{formatMoney(revenue)}</strong></div>
              <div><span>Total cost</span><strong>-{formatMoney(totalCost)}</strong></div>
              <div><span>Net profit</span><strong className={totalProfit >= 0 ? 'positive' : 'negative'}>{formatMoney(totalProfit)}</strong></div>
              <div><span>Profit per serving</span><strong>{formatMoney(profitPerServing)}</strong></div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};

export default RecipeDetailPage;
