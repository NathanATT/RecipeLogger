/**
 * Demo mode: an in-browser stand-in for the Express/MongoDB backend.
 *
 * When VITE_DEMO_MODE=true, every axios request to /api/* is answered here
 * instead of going over the network. Data lives in localStorage, so each
 * visitor gets their own sandbox seeded with sample recipes.
 */
import axios, { AxiosError, AxiosHeaders } from 'axios';
import type { AxiosAdapter, AxiosResponse, InternalAxiosRequestConfig } from 'axios';
import convert from 'convert-units';
import { buildSeedData } from './seedData';

const STORAGE_KEY = 'recipeLogger.demo.v1';

// ---------- Stored document shapes ----------
export interface DemoIngredient {
  _id: string;
  name: string;
  description?: string;
  category: 'ingredient' | 'packaging';
  /** Price per gram for ingredients, price per piece for packaging. */
  latestPricePerGram: number;
  lastUpdated?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DemoRecipeIngredient {
  ingredientId: string;
  ingredientName: string;
  amount: number;
  unit: string;
}

export interface DemoRecipe {
  _id: string;
  recipeName: string;
  description?: string;
  instructions?: string;
  servings?: number;
  ingredientGroups: { groupName: string; ingredients: DemoRecipeIngredient[] }[];
  createdAt: string;
  updatedAt: string;
}

export interface DemoPurchase {
  _id: string;
  ingredientId: string;
  quantityPurchased: number;
  purchaseUnit: string;
  price: number;
  purchaseDate: string;
  createdAt: string;
  updatedAt: string;
}

export interface DemoDB {
  ingredients: DemoIngredient[];
  recipes: DemoRecipe[];
  purchases: DemoPurchase[];
  settings: {
    _id: string;
    key: 'global';
    customToGramConversions: Record<string, number>;
    defaultProfitMargin: number;
    miscCostPercent: number;
  };
}

const DEFAULT_PROFIT_MARGIN = 30;
const DEFAULT_MISC_COST_PERCENT = 30;

/** Upgrades data saved by older versions of the demo (no packaging, no pricing settings). */
function normalize(data: DemoDB): DemoDB {
  for (const ing of data.ingredients) {
    if (ing.category !== 'packaging') ing.category = 'ingredient';
  }
  if (!Number.isFinite(data.settings.defaultProfitMargin)) data.settings.defaultProfitMargin = DEFAULT_PROFIT_MARGIN;
  if (!Number.isFinite(data.settings.miscCostPercent)) data.settings.miscCostPercent = DEFAULT_MISC_COST_PERCENT;
  return data;
}

// ---------- Helpers ----------
class HttpError extends Error {
  status: number;
  body: Record<string, unknown>;
  constructor(status: number, body: Record<string, unknown>) {
    super(String(body.message ?? 'Request failed'));
    this.status = status;
    this.body = body;
  }
}

export const newId = (): string =>
  Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join('');

const nowIso = () => new Date().toISOString();

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

let db: DemoDB | null = null;

function load(): DemoDB {
  if (db) return db;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      db = normalize(JSON.parse(raw) as DemoDB);
      return db;
    }
  } catch {
    // fall through to a fresh seed
  }
  db = buildSeedData();
  save();
  return db;
}

function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch {
    // storage full or blocked: keep working in memory
  }
}

export function resetDemoData() {
  localStorage.removeItem(STORAGE_KEY);
  db = null;
  load();
}

export function convertToGrams(amount: number, unit: string, settings: DemoDB['settings']): number {
  const fromUnit = unit.toLowerCase();
  if (fromUnit === 'g' || fromUnit === 'gram') return amount;

  const custom = settings.customToGramConversions[fromUnit];
  if (custom) return amount * custom;

  try {
    return convert(amount).from(fromUnit as never).to('g');
  } catch {
    throw new Error(
      `Cannot convert from '${unit}' to grams. ` +
        `The unit is not a standard convertible unit and has no custom setting defined.`
    );
  }
}

/** Grams for ingredients; packaging amounts are counts of pieces whatever the unit. */
export function convertToPricingUnits(
  amount: number,
  unit: string,
  category: DemoIngredient['category'],
  settings: DemoDB['settings']
): number {
  if (category === 'packaging') return Number(amount);
  return convertToGrams(amount, unit, settings);
}

/** Mirrors the backend: log a purchase and refresh the ingredient's price per gram (or per piece). */
export function applyPurchase(data: DemoDB, input: Partial<DemoPurchase>): DemoPurchase {
  const { ingredientId, quantityPurchased, purchaseUnit, price } = input;
  if (!ingredientId || !quantityPurchased || !purchaseUnit || !price) {
    throw new HttpError(400, { message: 'Error logging purchase.', error: 'All fields are required' });
  }
  const ingredient = data.ingredients.find((i) => i._id === ingredientId);
  if (!ingredient) {
    throw new HttpError(404, { message: 'Error logging purchase.', error: 'Ingredient not found' });
  }

  let totalGrams: number;
  try {
    totalGrams = convertToPricingUnits(Number(quantityPurchased), purchaseUnit, ingredient.category, data.settings);
  } catch (e) {
    throw new HttpError(400, { message: 'Error logging purchase.', error: (e as Error).message });
  }
  const pricePerGram = Number(price) / totalGrams;
  if (!isFinite(pricePerGram)) {
    throw new HttpError(400, {
      message: 'Error logging purchase.',
      error: `Calculation resulted in an invalid number: ${pricePerGram}. Check inputs.`,
    });
  }

  const ts = nowIso();
  const purchase: DemoPurchase = {
    _id: newId(),
    ingredientId,
    quantityPurchased: Number(quantityPurchased),
    purchaseUnit,
    price: Number(price),
    purchaseDate: input.purchaseDate ? new Date(input.purchaseDate).toISOString() : ts,
    createdAt: ts,
    updatedAt: ts,
  };
  data.purchases.push(purchase);

  ingredient.latestPricePerGram = pricePerGram;
  ingredient.lastUpdated = purchase.purchaseDate;
  ingredient.updatedAt = ts;
  return purchase;
}

function findOrCreateIngredient(
  data: DemoDB,
  name: string,
  category: DemoIngredient['category'] = 'ingredient'
): DemoIngredient {
  const ingredientName = (name ?? '').trim();
  if (!ingredientName) throw new HttpError(400, { message: 'Ingredient name cannot be empty' });

  const re = new RegExp(`^${escapeRegExp(ingredientName)}$`, 'i');
  const existing = data.ingredients.find((i) => re.test(i.name));
  if (existing) return existing;

  const ts = nowIso();
  const created: DemoIngredient = {
    _id: newId(),
    name: ingredientName,
    category,
    latestPricePerGram: 0,
    createdAt: ts,
    updatedAt: ts,
  };
  data.ingredients.push(created);
  return created;
}

interface TextIngredient {
  name: string;
  amount?: number;
  unit?: string;
  isGroupHeader?: boolean;
}

function processTextIngredients(data: DemoDB, items: unknown): DemoRecipe['ingredientGroups'] {
  if (!Array.isArray(items)) throw new HttpError(400, { message: 'An ingredients array is required.' });

  const groups: DemoRecipe['ingredientGroups'] = [];
  let current: DemoRecipe['ingredientGroups'][number] | null = null;

  for (const item of items as TextIngredient[]) {
    if (item.isGroupHeader) {
      current = { groupName: item.name, ingredients: [] };
      groups.push(current);
      continue;
    }
    if (!current) {
      current = { groupName: 'Main', ingredients: [] };
      groups.push(current);
    }
    // New items listed under a "Packaging" section are created as packaging.
    const category = /^packag/i.test(current.groupName.trim()) ? 'packaging' : 'ingredient';
    const ing = findOrCreateIngredient(data, item.name, category);
    current.ingredients.push({
      ingredientId: ing._id,
      ingredientName: ing.name,
      amount: Number(item.amount),
      unit: item.unit ?? 'g',
    });
  }
  return groups;
}

function recipeFields(body: Record<string, unknown>) {
  const out: Partial<DemoRecipe> = {};
  if (typeof body.recipeName === 'string') out.recipeName = body.recipeName.trim();
  if (typeof body.description === 'string') out.description = body.description;
  if (typeof body.instructions === 'string') out.instructions = body.instructions;
  if (body.servings !== undefined && body.servings !== null && body.servings !== '') {
    out.servings = Number(body.servings);
  }
  return out;
}

// ---------- Route handlers ----------
type Query = Record<string, unknown>;

function handle(method: string, path: string, query: Query, body: Record<string, unknown>): [number, unknown] {
  const data = load();
  const seg = path.split('/').filter(Boolean); // e.g. ['recipes', '<id>', 'cost']
  const [resource, id, sub] = seg;

  // ----- Ingredients -----
  if (resource === 'ingredients') {
    if (!id && method === 'get') {
      return [200, [...data.ingredients].sort((a, b) => a.name.localeCompare(b.name))];
    }
    if (!id && method === 'post') {
      const name = typeof body.name === 'string' ? body.name.trim() : '';
      if (!name) throw new HttpError(400, { message: 'Error creating ingredient.', error: 'Name is required.' });
      if (data.ingredients.some((i) => i.name === name)) {
        throw new HttpError(409, {
          message: 'Error creating ingredient.',
          error: 'An ingredient with this name already exists.',
        });
      }
      const ts = nowIso();
      const ing: DemoIngredient = {
        _id: newId(),
        name,
        description: typeof body.description === 'string' ? body.description.trim() : undefined,
        category: body.category === 'packaging' ? 'packaging' : 'ingredient',
        latestPricePerGram: Number(body.latestPricePerGram) || 0,
        createdAt: ts,
        updatedAt: ts,
      };
      data.ingredients.push(ing);
      save();
      return [201, { message: 'Ingredient created successfully', data: ing }];
    }
    const ing = data.ingredients.find((i) => i._id === id);
    if (method === 'get') {
      if (!ing) throw new HttpError(500, { message: 'Error fetching ingredient.', error: 'Ingredient not found' });
      return [200, ing];
    }
    if (method === 'put') {
      if (!ing) throw new HttpError(404, { message: 'Error updating ingredient.', error: 'Ingredient not found' });
      if (typeof body.name === 'string') {
        const name = body.name.trim();
        if (data.ingredients.some((i) => i._id !== id && i.name === name)) {
          throw new HttpError(409, {
            message: 'Error updating ingredient.',
            error: 'An ingredient with this name already exists.',
          });
        }
        ing.name = name;
      }
      if (typeof body.description === 'string') ing.description = body.description.trim();
      if (body.category === 'packaging' || body.category === 'ingredient') ing.category = body.category;
      if (body.latestPricePerGram !== undefined) ing.latestPricePerGram = Number(body.latestPricePerGram) || 0;
      ing.updatedAt = nowIso();
      save();
      return [200, { message: 'Ingredient updated successfully', data: ing }];
    }
    if (method === 'delete') {
      const inUse = data.recipes.some((r) =>
        r.ingredientGroups.some((g) => g.ingredients.some((ri) => ri.ingredientId === id))
      );
      if (inUse) {
        throw new HttpError(500, {
          message: 'Error deleting ingredient.',
          error: 'Cannot delete ingredient as it is used in one or more recipes.',
        });
      }
      if (!ing) throw new HttpError(500, { message: 'Error deleting ingredient.', error: 'Ingredient not found' });
      data.ingredients = data.ingredients.filter((i) => i._id !== id);
      save();
      return [200, { message: 'Ingredient deleted successfully.' }];
    }
  }

  // ----- Recipes -----
  if (resource === 'recipes') {
    if (!id && method === 'get') {
      return [
        200,
        data.recipes.map(({ _id, recipeName, description, servings }) => ({ _id, recipeName, description, servings })),
      ];
    }
    if ((id === 'from-text' && method === 'post') || (!id && method === 'post')) {
      const fields = recipeFields(body);
      if (!fields.recipeName) throw new HttpError(400, { message: 'Recipe name is required.' });
      const groups =
        id === 'from-text'
          ? processTextIngredients(data, body.ingredients)
          : ((body.ingredientGroups as DemoRecipe['ingredientGroups']) ?? []);
      const ts = nowIso();
      const recipe: DemoRecipe = {
        _id: newId(),
        recipeName: fields.recipeName,
        description: fields.description,
        instructions: fields.instructions,
        servings: fields.servings,
        ingredientGroups: groups,
        createdAt: ts,
        updatedAt: ts,
      };
      data.recipes.push(recipe);
      save();
      return id === 'from-text' ? [201, recipe] : [201, { message: 'Recipe created successfully', data: recipe }];
    }

    const recipe = data.recipes.find((r) => r._id === id);
    if (sub === 'cost' && method === 'get') {
      if (!recipe) throw new HttpError(500, { message: 'Error calculating recipe cost.', error: 'Recipe not found.' });
      let ingredientTotal = 0;
      let packagingTotal = 0;
      const ingredientCosts: Record<string, unknown>[] = [];
      recipe.ingredientGroups.forEach((group, groupIndex) => {
        group.ingredients.forEach((ri, index) => {
          const master = data.ingredients.find((i) => i._id === ri.ingredientId);
          if (!master) {
            throw new HttpError(404, {
              message: 'Error calculating recipe cost.',
              error: `Data for ingredient '${ri.ingredientName}' not found.`,
            });
          }
          // An unknown unit costs the line at $0 instead of failing the whole recipe.
          let units = 0;
          let unitError: string | undefined;
          try {
            units = convertToPricingUnits(ri.amount, ri.unit, master.category, data.settings);
          } catch {
            unitError = `Unknown unit '${ri.unit}'. Add it under Settings > Unit conversions.`;
          }
          const pricePerUnit = master.latestPricePerGram || 0;
          const cost = unitError ? 0 : units * pricePerUnit;
          if (master.category === 'packaging') packagingTotal += cost;
          else ingredientTotal += cost;
          ingredientCosts.push({
            ingredientId: ri.ingredientId,
            name: ri.ingredientName,
            groupName: group.groupName,
            groupIndex,
            index,
            category: master.category,
            amount: ri.amount,
            unit: ri.unit,
            pricePerUnit,
            hasPrice: pricePerUnit > 0 && !unitError,
            unitError,
            cost,
          });
        });
      });
      return [
        200,
        {
          _id: recipe._id,
          recipeName: recipe.recipeName,
          servings: recipe.servings,
          ingredientTotal,
          packagingTotal,
          totalCost: ingredientTotal + packagingTotal,
          ingredientCosts,
        },
      ];
    }
    if (method === 'get') {
      if (!recipe) throw new HttpError(500, { message: 'Error fetching recipe.', error: 'Recipe not found' });
      return [200, recipe];
    }
    if (method === 'put') {
      if (!recipe) throw new HttpError(404, { message: 'Error updating recipe.', error: 'Recipe not found.' });
      const groups = processTextIngredients(data, body.ingredients);
      Object.assign(recipe, recipeFields(body), { ingredientGroups: groups, updatedAt: nowIso() });
      save();
      return [200, { message: 'Recipe updated successfully', data: recipe }];
    }
    if (method === 'delete') {
      if (!recipe) throw new HttpError(500, { message: 'Recipe not found' });
      data.recipes = data.recipes.filter((r) => r._id !== id);
      save();
      return [200, { message: 'Recipe deleted successfully' }];
    }
  }

  // ----- Purchases -----
  if (resource === 'purchases' && !id) {
    if (method === 'get') {
      const page = parseInt(String(query.page ?? 1), 10) || 1;
      const limit = parseInt(String(query.limit ?? 10), 10) || 10;
      const sortBy = String(query.sortBy || 'purchaseDate');
      const dir = query.order === 'asc' ? 1 : -1;
      const search = String(query.search ?? '').trim();

      const nameOf = (ingredientId: string) => data.ingredients.find((i) => i._id === ingredientId)?.name ?? '';

      let rows = [...data.purchases];
      if (search) {
        const re = new RegExp(escapeRegExp(search), 'i');
        rows = rows.filter((p) => re.test(nameOf(p.ingredientId)));
      }
      if (query.startDate) {
        const start = new Date(String(query.startDate)).getTime();
        rows = rows.filter((p) => new Date(p.purchaseDate).getTime() >= start);
      }
      if (query.endDate) {
        const end = new Date(String(query.endDate)).getTime();
        rows = rows.filter((p) => new Date(p.purchaseDate).getTime() <= end);
      }

      const keyOf = (p: DemoPurchase): string | number => {
        if (sortBy === 'ingredientId.name') return nameOf(p.ingredientId).toLowerCase();
        if (sortBy === 'purchaseDate') return new Date(p.purchaseDate).getTime();
        const v = (p as unknown as Record<string, unknown>)[sortBy];
        return typeof v === 'number' ? v : String(v ?? '');
      };
      rows.sort((a, b) => {
        const ka = keyOf(a);
        const kb = keyOf(b);
        return (ka < kb ? -1 : ka > kb ? 1 : 0) * dir;
      });

      const total = rows.length;
      const purchases = rows.slice((page - 1) * limit, page * limit).map((p) => {
        const ing = data.ingredients.find((i) => i._id === p.ingredientId);
        return { ...p, ingredientId: ing ? { _id: ing._id, name: ing.name } : null };
      });
      return [200, { purchases, totalPages: Math.ceil(total / limit), currentPage: page }];
    }
    if (method === 'post') {
      const purchase = applyPurchase(data, body as Partial<DemoPurchase>);
      save();
      return [201, { message: 'Purchase logged successfully', data: { purchase } }];
    }
  }

  // ----- Settings -----
  if (resource === 'settings' && !id) {
    if (method === 'get') return [200, data.settings];
    if (method === 'put') {
      const { customToGramConversions: conv, defaultProfitMargin, miscCostPercent } = body;
      const next = { ...data.settings };
      let changed = false;
      if (conv !== undefined) {
        if (!conv || typeof conv !== 'object') {
          throw new HttpError(400, {
            message: 'Invalid data format. `customToGramConversions` must be an object.',
          });
        }
        const cleaned: Record<string, number> = {};
        for (const [k, v] of Object.entries(conv as Record<string, unknown>)) {
          const n = Number(v);
          if (!isFinite(n)) throw new HttpError(400, { message: `Invalid conversion value for '${k}'.` });
          cleaned[k] = n;
        }
        next.customToGramConversions = cleaned;
        changed = true;
      }
      const percent = (value: unknown, name: string, max?: number) => {
        const n = Number(value);
        if (value === null || value === '' || !isFinite(n) || n < 0 || (max !== undefined && n > max)) {
          throw new HttpError(400, { message: `\`${name}\` must be a number between 0 and ${max ?? 'any positive value'}.` });
        }
        return n;
      };
      if (defaultProfitMargin !== undefined) {
        next.defaultProfitMargin = percent(defaultProfitMargin, 'defaultProfitMargin', 95);
        changed = true;
      }
      if (miscCostPercent !== undefined) {
        next.miscCostPercent = percent(miscCostPercent, 'miscCostPercent');
        changed = true;
      }
      if (!changed) throw new HttpError(400, { message: 'Nothing to update.' });
      data.settings = next;
      save();
      return [200, { message: 'Settings updated successfully.', settings: data.settings }];
    }
  }

  throw new HttpError(404, { message: `Demo mode: no handler for ${method.toUpperCase()} /api${path}` });
}

// ---------- Axios adapter ----------
const demoAdapter: AxiosAdapter = async (config: InternalAxiosRequestConfig) => {
  const fullUrl = axios.getUri(config);
  const url = new URL(fullUrl, window.location.origin);
  const apiIndex = url.pathname.indexOf('/api');
  const path = apiIndex >= 0 ? url.pathname.slice(apiIndex + 4) : url.pathname;

  const query: Query = Object.fromEntries(url.searchParams.entries());
  let body: Record<string, unknown> = {};
  if (typeof config.data === 'string' && config.data) {
    try {
      body = JSON.parse(config.data);
    } catch {
      body = {};
    }
  } else if (config.data && typeof config.data === 'object') {
    body = config.data as Record<string, unknown>;
  }

  const method = (config.method ?? 'get').toLowerCase();

  // Small delay so loading states behave like a real network call.
  await new Promise((r) => setTimeout(r, 120));

  let status: number;
  let responseData: unknown;
  try {
    [status, responseData] = handle(method, path, query, body);
  } catch (e) {
    if (e instanceof HttpError) {
      status = e.status;
      responseData = e.body;
    } else {
      status = 500;
      responseData = { message: 'Unexpected demo error.', error: (e as Error).message };
    }
  }

  // Return copies so callers can't mutate the stored data.
  const response: AxiosResponse = {
    data: JSON.parse(JSON.stringify(responseData)),
    status,
    statusText: String(status),
    headers: new AxiosHeaders({ 'content-type': 'application/json' }),
    config,
    request: {},
  };

  if (status >= 400) {
    throw new AxiosError(
      `Request failed with status code ${status}`,
      status >= 500 ? AxiosError.ERR_BAD_RESPONSE : AxiosError.ERR_BAD_REQUEST,
      config,
      {},
      response
    );
  }
  return response;
};

export const isDemoMode = import.meta.env.VITE_DEMO_MODE === 'true';

export function enableDemoMode() {
  axios.defaults.adapter = demoAdapter;
  load();
}
