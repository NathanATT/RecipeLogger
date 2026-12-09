import axios from 'axios';
import type { 
  Ingredient, 
  Recipe, 
  Purchase, 
  RecipeCost,
  CreateRecipeFromTextPayload,
  PurchasesResponse,
  PurchaseQueryParams,
  AppSettings,
  IngredientCategory
} from '../types';

const API_URL = import.meta.env.VITE_API_URL || (import.meta.env.PROD ? '/api' : 'http://localhost:5000/api');

// --- Ingredient API Calls ---
export const getIngredients = () => axios.get<Ingredient[]>(`${API_URL}/ingredients`);
type IngredientInput = { name: string; description?: string; category?: IngredientCategory };
export const createIngredient = (ingredientData: IngredientInput) => 
  axios.post<Ingredient>(`${API_URL}/ingredients`, ingredientData);
export const updateIngredient = (id: string, ingredientData: IngredientInput) =>
  axios.put<Ingredient>(`${API_URL}/ingredients/${id}`, ingredientData);
export const deleteIngredient = (id: string) => 
  axios.delete(`${API_URL}/ingredients/${id}`);


// --- Recipe API Calls ---
export const getRecipes = () => axios.get<Recipe[]>(`${API_URL}/recipes`);
export const createRecipe = (recipeData: Omit<Recipe, '_id'>) => 
  axios.post<Recipe>(`${API_URL}/recipes`, recipeData);
export const getRecipeCost = (recipeId: string) => 
  axios.get<RecipeCost>(`${API_URL}/recipes/${recipeId}/cost`);
export const getRecipeById = (id: string) => axios.get<Recipe>(`${API_URL}/recipes/${id}`);
export const updateRecipe = (id: string, recipeData: CreateRecipeFromTextPayload) =>
  axios.put<Recipe>(`${API_URL}/recipes/${id}`, recipeData);
export const deleteRecipe = (id: string) =>
  axios.delete(`${API_URL}/recipes/${id}`);
export const createRecipeFromText = (data: CreateRecipeFromTextPayload) => 
  axios.post<Recipe>(`${API_URL}/recipes/from-text`, data);

// --- Purchase API Calls ---
export const logPurchase = (purchaseData: Purchase) => 
  axios.post(`${API_URL}/purchases`, purchaseData);
export const getPurchases = (params: PurchaseQueryParams) => 
  axios.get<PurchasesResponse>(`${API_URL}/purchases`, { params });

// --- Settings API Calls ---
export const getSettings = () => axios.get<AppSettings>(`${API_URL}/settings`);
export const updateSettings = (settingsData: Partial<AppSettings>) => 
  axios.put(`${API_URL}/settings`, settingsData);
