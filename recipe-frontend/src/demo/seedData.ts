import type { DemoDB, DemoRecipe } from './demoAdapter';
import { applyPurchase, newId } from './demoAdapter';

const daysAgo = (n: number) => new Date(Date.now() - n * 24 * 60 * 60 * 1000).toISOString();

/** Sample data a demo visitor starts with. Prices come from the purchase log, like the real app. */
export function buildSeedData(): DemoDB {
  const ts = daysAgo(90);
  const db: DemoDB = {
    ingredients: [],
    recipes: [],
    purchases: [],
    settings: {
      _id: newId(),
      key: 'global',
      customToGramConversions: { cup: 250, tbsp: 15, tsp: 5 },
      defaultProfitMargin: 30,
      miscCostPercent: 30,
    },
  };

  const ingredientNames: [string, string, ('ingredient' | 'packaging')?][] = [
    ['all-purpose flour', 'Plain wheat flour'],
    ['granulated sugar', 'White sugar'],
    ['brown sugar', 'Light brown sugar'],
    ['unsalted butter', ''],
    ['eggs', 'Large eggs, about 50 g each'],
    ['whole milk', ''],
    ['baking powder', ''],
    ['salt', 'Fine sea salt'],
    ['vanilla extract', ''],
    ['chocolate chips', 'Semi-sweet'],
    ['cardboard box', 'Takeaway box, one per order', 'packaging'],
    ['paper bag', 'Small kraft bag', 'packaging'],
    ['cake box', '10-inch cake box with window', 'packaging'],
  ];
  const id: Record<string, string> = {};
  for (const [name, description, category = 'ingredient'] of ingredientNames) {
    const _id = newId();
    id[name] = _id;
    db.ingredients.push({
      _id,
      name,
      description: description || undefined,
      category,
      latestPricePerGram: 0,
      createdAt: ts,
      updatedAt: ts,
    });
  }

  // [ingredient, quantity, unit, price, days ago] — logged oldest first so the newest price wins.
  const purchases: [string, number, string, number, number][] = [
    ['all-purpose flour', 2.5, 'kg', 3.79, 75],
    ['unsalted butter', 1, 'lb', 4.49, 70],
    ['eggs', 600, 'g', 3.99, 60],
    ['granulated sugar', 2, 'kg', 3.29, 55],
    ['brown sugar', 2, 'lb', 2.99, 50],
    ['whole milk', 1000, 'g', 1.59, 40],
    ['baking powder', 8, 'oz', 2.49, 38],
    ['salt', 26, 'oz', 1.29, 35],
    ['vanilla extract', 2, 'oz', 7.99, 30],
    ['chocolate chips', 12, 'oz', 3.99, 25],
    ['unsalted butter', 1, 'lb', 4.99, 14],
    ['eggs', 600, 'g', 4.49, 10],
    ['all-purpose flour', 2.5, 'kg', 3.99, 5],
    ['whole milk', 1000, 'g', 1.69, 2],
    // Packaging is bought by the piece
    ['cardboard box', 50, 'pcs', 50, 20],
    ['paper bag', 100, 'pcs', 12, 20],
    ['cake box', 10, 'pcs', 15, 20],
  ];
  for (const [name, quantityPurchased, purchaseUnit, price, ago] of purchases) {
    applyPurchase(db, {
      ingredientId: id[name],
      quantityPurchased,
      purchaseUnit,
      price,
      purchaseDate: daysAgo(ago),
    });
  }

  const line = (name: string, amount: number, unit: string) => ({
    ingredientId: id[name],
    ingredientName: name,
    amount,
    unit,
  });
  const recipe = (
    recipeName: string,
    description: string,
    servings: number,
    ingredientGroups: DemoRecipe['ingredientGroups']
  ): DemoRecipe => ({ _id: newId(), recipeName, description, servings, ingredientGroups, createdAt: ts, updatedAt: ts });

  db.recipes.push(
    recipe('Classic Pancakes', 'Fluffy weekend pancakes', 4, [
      {
        groupName: 'Main',
        ingredients: [
          line('all-purpose flour', 190, 'g'),
          line('granulated sugar', 2, 'tbsp'),
          line('baking powder', 2, 'tsp'),
          line('salt', 0.5, 'tsp'),
          line('whole milk', 1.25, 'cup'),
          line('eggs', 50, 'g'),
          line('unsalted butter', 3, 'tbsp'),
        ],
      },
      { groupName: 'Packaging', ingredients: [line('cardboard box', 4, 'pcs')] },
    ]),
    recipe('Chocolate Chip Cookies', 'Chewy cookies, about 24 pieces', 24, [
      {
        groupName: 'Wet',
        ingredients: [
          line('unsalted butter', 227, 'g'),
          line('granulated sugar', 150, 'g'),
          line('brown sugar', 165, 'g'),
          line('eggs', 100, 'g'),
          line('vanilla extract', 2, 'tsp'),
        ],
      },
      {
        groupName: 'Dry',
        ingredients: [
          line('all-purpose flour', 280, 'g'),
          line('baking powder', 1, 'tsp'),
          line('salt', 1, 'tsp'),
        ],
      },
      { groupName: 'Mix-ins', ingredients: [line('chocolate chips', 340, 'g')] },
      { groupName: 'Packaging', ingredients: [line('paper bag', 4, 'pcs')] },
    ]),
    recipe('Vanilla Sponge Cake', 'Simple one-bowl sponge', 8, [
      {
        groupName: 'Main',
        ingredients: [
          line('all-purpose flour', 200, 'g'),
          line('granulated sugar', 200, 'g'),
          line('unsalted butter', 200, 'g'),
          line('eggs', 200, 'g'),
          line('baking powder', 2, 'tsp'),
          line('vanilla extract', 1, 'tsp'),
          line('whole milk', 2, 'tbsp'),
        ],
      },
      { groupName: 'Packaging', ingredients: [line('cake box', 1, 'pcs')] },
    ])
  );

  return db;
}
