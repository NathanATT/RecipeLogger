import React, { useState, useEffect,} from 'react';

import * as api from '../api/apiService';
import type { Recipe, RecipeCost } from '../types';
import RecipeFormModal from '../components/RecipeFormModal';
import './RecipePage.css';
import { LuPlus, LuDollarSign, LuX, LuPencil, LuTrash2, LuEye, LuUsers, LuChefHat } from 'react-icons/lu';
import { Link } from 'react-router-dom';

interface ApiError {
  response?: {
    data?: {
      message?: string;
    };
  };
}

const RecipesPage: React.FC = () => {
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [modal, setModal] = useState<{
    mode: 'form' | 'cost' | null; 
    data: Recipe | RecipeCost | null;
  }>({ mode: null, data: null });


  
  // -------- Data Fetching --------
  useEffect(() => { loadData(); }, []);
  const loadData = async () => {
    try {
      setIsLoading(true);
      const [recipesRes] = await Promise.all([
        api.getRecipes(),
        api.getIngredients()
      ]);
      setRecipes(recipesRes.data);
      setError(null);
    } catch (err) {
      setError('Failed to load data. Please try again later.');
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };
  useEffect(() => { loadData(); }, []);

  // -------- Modal & Form Handlers --------
  const handleOpenFormModal = (recipe: Recipe | null = null) => {
    setModal({ mode: 'form', data: recipe });
  };

  const handleOpenCostModal = async (recipeId: string) => {
      const response = await api.getRecipeCost(recipeId);
      setModal({ mode: 'cost', data: response.data });
  };
  
  const handleCloseModal = () => {
    setModal({ mode: null, data: null });
  };
  

  const handleDeleteRecipe = async (recipeId: string) => {
    if (window.confirm("Are you sure you want to delete this recipe?")) {
      try {
        await api.deleteRecipe(recipeId);
        loadData();
      } catch (err) {
        const apiError = err as ApiError;
        alert(apiError.response?.data?.message || "Failed to delete recipe.");
      }
    }
  };

  const handleCalculateCost = async (recipeId: string) => {
    setError(null);
    try {
      //const response = await api.getRecipeCost(recipeId);
      handleOpenCostModal(recipeId);
    } catch (err) {
      const apiError = err as ApiError;
      setError(apiError.response?.data?.message || 'Failed to calculate recipe cost.');
    }
  };


  
  // Extra loading and errors
  if (isLoading) return <div className="loading-spinner">Loading recipes...</div>;
  if (error && !modal.mode) return <div className="error-message page-error">{error}</div>;

  const costData = modal.mode === 'cost' && modal.data && 'totalCost' in modal.data ? modal.data : null;

  return (
    <div className="page-container">
      <section className="recipes-hero">
        <div className="recipes-hero-text">
          <h1>Your Recipes</h1>
          <p>Create, manage, and cost your recipes with ease</p>
          <button className="btn btn-primary" data-tour="new-recipe" onClick={() => handleOpenFormModal()}>
            <LuPlus /> New Recipe
          </button>
        </div>
        <span className="hero-circle hero-circle-green" aria-hidden="true" />
        <span className="hero-circle hero-circle-orange" aria-hidden="true" />
      </section>

      {recipes.length === 0 ? (
        <div className="card empty-state">
          <span className="icon-tile lg"><LuChefHat /></span>
          <h3>No recipes yet</h3>
          <p>Paste an ingredient list to create your first recipe.</p>
        </div>
      ) : (
        <div className="recipe-grid">
          {recipes.map((recipe, index) => (
            <article key={recipe._id} className="recipe-card">
              <span className="icon-tile lg"><LuChefHat /></span>
              <h3>{recipe.recipeName}</h3>
              <p className="recipe-card-description">{recipe.description || 'No description provided.'}</p>
              {recipe.servings ? (
                <p className="recipe-card-meta"><LuUsers /> {recipe.servings} servings</p>
              ) : null}
              <div className="card-actions">
                <Link to={`/recipe/${recipe._id}`} className="btn btn-soft btn-sm" data-tour={index === 0 ? "view-details" : undefined}>
                  <LuEye /> View Details
                </Link>
                <div className="card-icon-actions">
                  <button className="icon-button" title="Edit" aria-label={`Edit ${recipe.recipeName}`} onClick={() => handleOpenFormModal(recipe)}><LuPencil /></button>
                  <button className="icon-button" title="Quick Cost" aria-label={`Quick cost for ${recipe.recipeName}`} onClick={() => handleCalculateCost(recipe._id)}><LuDollarSign /></button>
                  <button className="icon-button delete" title="Delete" aria-label={`Delete ${recipe.recipeName}`} onClick={() => handleDeleteRecipe(recipe._id)}><LuTrash2 /></button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* --- Create/Edit Recipe Modal --- */}
      <RecipeFormModal 
        isOpen={modal.mode === 'form'}
        onClose={handleCloseModal}
        onSuccess={loadData}
        initialRecipeData={modal.data as Recipe | null}
      />

      {/* --- Recipe Cost Modal --- */}
      {costData && (
        <div className="modal-overlay" onClick={handleCloseModal}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close-button" onClick={handleCloseModal} aria-label="Close"><LuX /></button>
            <h2>Cost for {costData.recipeName}</h2>
            <div className="cost-total">
              <span>Total cost</span>
              <strong>${costData.totalCost.toFixed(2)}</strong>
            </div>
            <ul className="cost-breakdown">
              {costData.ingredientCosts.map((item, index) => (
                <li key={index}>
                  <span>{item.name}</span>
                  <span>${item.cost.toFixed(2)}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
};

export default RecipesPage;