import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import * as api from '../api/apiService';
import type { Recipe, RecipeCost } from '../types';
import './RecipeDetailsPage.css'; // New CSS file
import { LuArrowLeft, LuCalculator, LuUsers, LuChefHat, LuListChecks } from 'react-icons/lu';
import { formatNumberWithCommas } from '../utils/utilities';

const RecipeDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  
  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [baseCost, setBaseCost] = useState<RecipeCost | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // --- State for Scaling and Profit Calculation ---
  const [desiredServings, setDesiredServings] = useState<number>(0);
  const [sellingPrice, setSellingPrice] = useState<string>('');
  const [itemsSold, setItemsSold] = useState<string>('');

  useEffect(() => {
    if (!id) {
      setError("No recipe ID provided.");
      setIsLoading(false);
      return;
    }

    const loadRecipeData = async () => {
      try {
        setIsLoading(true);
        // Fetch both the recipe details and its base cost at once
        const [recipeRes, costRes] = await Promise.all([
          api.getRecipeById(id), 
          api.getRecipeCost(id)
        ]);
        
        setRecipe(recipeRes.data);
        setBaseCost(costRes.data);
        setDesiredServings(recipeRes.data.servings || 1); // Default to original servings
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

  // --- Calculation Logic ---
  const originalServings = recipe?.servings || 1;
  const scalingFactor = desiredServings / originalServings;

  const scaledCost = (baseCost?.totalCost || 0) * scalingFactor;
  
  const revenue = parseFloat(sellingPrice) * parseFloat(itemsSold);
  const totalProfit = revenue - scaledCost;
  const profitPerItem = totalProfit / parseFloat(itemsSold);
  const profitMargin = (totalProfit / revenue) * 100;
  // Can be added with more calculations if neccessary 

  if (isLoading) return <div className="loading-spinner">Loading recipe...</div>;
  if (error || !recipe) {
    return (
      <div className="page-container">
        <Link to="/" className="back-link"><LuArrowLeft /> Back to Recipes</Link>
        <div className="error-message">{error || 'Recipe not found.'}</div>
      </div>
    );
  }

  const costPerServing = desiredServings > 0 ? scaledCost / desiredServings : 0;
  const hasProfit = revenue > 0 && isFinite(revenue);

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
        {/* --- Left Column: Recipe and Scaling --- */}
        <section className="card card-padded">
          <div className="panel-heading">
            <h2 className="card-title"><LuListChecks /> Scaled Ingredients</h2>
            <div className="scaling-controls">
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
            {recipe.ingredientGroups.map((group, groupIndex) => (
              <details key={groupIndex} open className="ingredient-group">
                <summary className="group-header">{group.groupName}</summary>
                <ul className="scaled-ingredient-list">
                  {group.ingredients.map((ing, ingIndex) => (
                    <li key={ingIndex}>
                      <span className="ing-name">{ing.ingredientName}</span>
                      <span className="ing-amount mono">{(ing.amount * scalingFactor).toFixed(2)} {ing.unit}</span>
                    </li>
                  ))}
                </ul>
              </details>
            ))}
          </div>
        </section>

        {/* --- Right Column: Costing and Profit --- */}
        <section className="card card-padded">
          <h2 className="card-title"><LuCalculator /> Cost & Profit Calculator</h2>

          <div className="cost-tiles">
            <div className="cost-tile">
              <span>Base recipe cost</span>
              <strong>${(baseCost?.totalCost || 0).toFixed(2)}</strong>
              <small>for {originalServings} servings</small>
            </div>
            <div className="cost-tile highlight">
              <span>Scaled production cost</span>
              <strong>${scaledCost.toFixed(2)}</strong>
              <small>for {desiredServings} servings · ${costPerServing.toFixed(2)} each</small>
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="sellingPrice">Selling price (per item)</label>
              <input 
                id="sellingPrice"
                type="number"
                className="form-input"
                placeholder="e.g., 3.50"
                value={sellingPrice}
                onChange={(e) => setSellingPrice(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label htmlFor="itemsSold">Number of items to sell</label>
              <input 
                id="itemsSold"
                type="number"
                className="form-input"
                placeholder="e.g., 24"
                value={itemsSold}
                onChange={(e) => setItemsSold(e.target.value)}
              />
            </div>
          </div>

          {hasProfit ? (
            <div className="profit-results">
              <h4>Profit Analysis</h4>
              <div className="result-grid">
                <div><span>Total revenue</span><strong>${formatNumberWithCommas(revenue.toFixed(2))}</strong></div>
                <div><span>Total cost</span><strong>-${formatNumberWithCommas(scaledCost.toFixed(2))}</strong></div>
                <div><span>Net profit</span><strong className={totalProfit >= 0 ? 'positive' : 'negative'}>${formatNumberWithCommas(totalProfit.toFixed(2))}</strong></div>
                <div><span>Profit per item</span><strong>${formatNumberWithCommas(profitPerItem.toFixed(2))}</strong></div>
                <div className="span-2"><span>Profit margin</span><strong className={profitMargin >= 0 ? 'positive' : 'negative'}>{formatNumberWithCommas(profitMargin.toFixed(1))}%</strong></div>
              </div>
            </div>
          ) : (
            <p className="profit-hint">Enter a selling price and quantity to see revenue, profit and margin.</p>
          )}
        </section>
      </div>
    </div>
  );
};

export default RecipeDetailPage;