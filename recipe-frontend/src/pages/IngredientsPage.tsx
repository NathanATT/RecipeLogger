import React, { useState, useEffect, useMemo } from "react";
import type { FormEvent } from "react";
import * as api from "../api/apiService";
import type { Ingredient, IngredientCategory } from "../types";
import LogPurchaseModal from "../components/LogPurchaseModal";
import { apiErrorMessage } from "../utils/utilities";
import "./IngredientsPage.css";
import {
  LuPlus,
  LuX,
  LuPackagePlus,
  LuSave,
  LuPencil,
  LuTrash2,
  LuArrowUpDown,
  LuArrowUp,
  LuArrowDown,
  LuLeaf,
  LuSearch,
  LuPackage,
} from "react-icons/lu";

type CategoryFilter = "all" | IngredientCategory;
const categoryOf = (ing: Ingredient): IngredientCategory =>
  ing.category === "packaging" ? "packaging" : "ingredient";

type SortConfig = {
  key: keyof Ingredient;
  direction: "ascending" | "descending";
};

const IngredientsPage: React.FC = () => {
  // --- State ---
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [modalState, setModalState] = useState<{
    mode: "create" | "edit" | "purchase" | null;
    selectedIngredient: Ingredient | null;
  }>({ mode: null, selectedIngredient: null });

  // State for the Create/Edit form
  const [ingredientForm, setIngredientForm] = useState<{
    id: string;
    name: string;
    description: string;
    category: IngredientCategory;
  }>({
    id: "",
    name: "",
    description: "",
    category: "ingredient",
  });
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>("all");

  // State for search and sorting
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [sortConfig, setSortConfig] = useState<SortConfig>({
    key: "name",
    direction: "ascending",
  });

  // --- Data Fetching ---
  useEffect(() => {
    fetchIngredients();
  }, []);

  // Filtering and Sorting with useMemo
  const filteredAndSortedIngredients = useMemo(() => {
    let sortableIngredients = [...ingredients];

    // 1. Apply search filter (no change here)
    if (searchTerm) {
      sortableIngredients = sortableIngredients.filter((ingredient) =>
        ingredient.name.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }
    if (categoryFilter !== "all") {
      sortableIngredients = sortableIngredients.filter(
        (ingredient) => categoryOf(ingredient) === categoryFilter
      );
    }

    // 2. Apply sorting (THIS IS THE CORRECTED LOGIC)
    if (sortConfig.key) {
      sortableIngredients.sort((a, b) => {
        // Extract the values to be compared
        const aValue = a[sortConfig.key];
        const bValue = b[sortConfig.key];

        // Handle cases where values might be null or undefined
        if (aValue == null) return 1; // nulls/undefined to the end
        if (bValue == null) return -1; // nulls/undefined to the end

        // Now, perform the actual comparison on the guaranteed-to-exist values
        if (aValue < bValue) {
          return sortConfig.direction === "ascending" ? -1 : 1;
        }
        if (aValue > bValue) {
          return sortConfig.direction === "ascending" ? 1 : -1;
        }
        return 0; // Values are equal
      });
    }

    return sortableIngredients;
  }, [ingredients, searchTerm, sortConfig, categoryFilter]);

  const [purchaseModal, setPurchaseModal] = useState({
    isOpen: false,
    ingredientId: "", // To pre-select an ingredient
  });
  const fetchIngredients = async () => {
    try {
      setIsLoading(true);
      const response = await api.getIngredients();
      setIngredients(response.data);
      setError(null);
    } catch (err) {
      setError("Failed to load ingredients.");
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };
  useEffect(() => {
    fetchIngredients();
  }, []);

  // --- Sorting Handler ---
  const handleSort = (key: keyof Ingredient) => {
    let direction: "ascending" | "descending" = "ascending";
    // If clicking the same column, toggle the direction
    if (sortConfig.key === key && sortConfig.direction === "ascending") {
      direction = "descending";
    }
    setSortConfig({ key, direction });
  };

  const renderSortIcon = (key: keyof Ingredient) => {
    if (sortConfig.key !== key) {
      return <LuArrowUpDown className="sort-icon" />;
    }
    return sortConfig.direction === "ascending" ? (
      <LuArrowUp className="sort-icon active" />
    ) : (
      <LuArrowDown className="sort-icon active" />
    );
  };

  // --- Modal & Form Handlers ---
  const handleOpenPurchaseModal = (ingredient: Ingredient) => {
    setPurchaseModal({ isOpen: true, ingredientId: ingredient._id });
  };

  const handleClosePurchaseModal = () => {
    setPurchaseModal({ isOpen: false, ingredientId: "" });
  };

  const handleOpenModal = (
    mode: "create" | "edit" | "purchase",
    ingredient: Ingredient | null = null
  ) => {
    setError(null);
    setModalState({ mode, selectedIngredient: ingredient });

    if (mode === "edit" && ingredient) {
      setIngredientForm({
        id: ingredient._id,
        name: ingredient.name,
        description: ingredient.description || "",
        category: categoryOf(ingredient),
      });
    } else if (mode === "create") {
      setIngredientForm({
        id: "",
        name: "",
        description: "",
        category: categoryFilter === "packaging" ? "packaging" : "ingredient",
      });
    }
  };

  const handleCloseModals = () => {
    setModalState({ mode: null, selectedIngredient: null });
    setIngredientForm({ id: "", name: "", description: "", category: "ingredient" });
  };

  // --- API handlers ---
  const handleIngredientSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    try {
      if (modalState.mode === "edit") {
        await api.updateIngredient(ingredientForm.id, {
          name: ingredientForm.name,
          description: ingredientForm.description,
          category: ingredientForm.category,
        });
      } else {
        await api.createIngredient({
          name: ingredientForm.name,
          description: ingredientForm.description,
          category: ingredientForm.category,
        });
      }
      handleCloseModals();
      fetchIngredients();
    } catch (err) {
      setError(apiErrorMessage(err, "Failed to save ingredient."));
      console.error("Error saving ingredient:", err);
    }
  };

  const handleDeleteIngredient = async (ingredientId: string) => {
    if (
      window.confirm(
        "Are you sure you want to delete this ingredient? This action cannot be undone."
      )
    ) {
      try {
        await api.deleteIngredient(ingredientId);
        fetchIngredients();
      } catch (err) {
        alert(apiErrorMessage(err, "Failed to delete ingredient."));
        console.error("Error deleting ingredient:", err);
      }
    }
  };

  // --- Render Logic ---
  if (isLoading) return <div className="loading-spinner">Counting eggs...</div>;

  return (
    <div className="page-container ingredients-page-container">
      <header className="page-header">
        <div>
          <h1>Ingredients</h1>
          <p className="page-subtitle">Manage your ingredients and packaging, and track prices</p>
        </div>
        <button className="btn btn-primary" data-tour="add-ingredient" onClick={() => handleOpenModal("create")}>
          <LuPlus /> {categoryFilter === "packaging" ? "Add Packaging" : "Add Ingredient"}
        </button>
      </header>

      <div className="toolbar">
        <div className="search-field">
          <LuSearch />
          <input
            type="text"
            className="form-input"
            placeholder="Search ingredients..."
            aria-label="Search ingredients"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <div className="segmented" role="tablist" aria-label="Filter by type" data-tour="category-tabs">
          {([
            ["all", "All"],
            ["ingredient", "Ingredients"],
            ["packaging", "Packaging"],
          ] as [CategoryFilter, string][]).map(([value, label]) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={categoryFilter === value}
              className={categoryFilter === value ? "active" : ""}
              onClick={() => setCategoryFilter(value)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {error && !modalState.mode && (
        <div className="error-message page-error">{error}</div>
      )}

      <div className="table-card">
        <div className="table-scroll">
          <table className="data-table ingredients-table">
            <thead>
              <tr>
                <th data-sortable="true" onClick={() => handleSort("name")}>
                  <span className="th-content">Name {renderSortIcon("name")}</span>
                </th>
                <th data-sortable="true" onClick={() => handleSort("latestPricePerGram")}>
                  <span className="th-content">Price {renderSortIcon("latestPricePerGram")}</span>
                </th>
                <th data-sortable="true" onClick={() => handleSort("lastUpdated")}>
                  <span className="th-content">Last Updated {renderSortIcon("lastUpdated")}</span>
                </th>
                <th className="align-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredAndSortedIngredients.length === 0 ? (
                <tr className="state-row">
                  <td colSpan={4}>
                    {searchTerm ? "No ingredients match your search." : "No ingredients yet. Add your first one."}
                  </td>
                </tr>
              ) : (
                filteredAndSortedIngredients.map((ing, rowIndex) => (
                  <tr key={ing._id}>
                    <td>
                      <div className="cell-with-icon">
                        <span className={`icon-tile ${categoryOf(ing) === "packaging" ? "packaging" : ""}`}>
                          {categoryOf(ing) === "packaging" ? <LuPackage /> : <LuLeaf />}
                        </span>
                        <div>
                          <div className="cell-title">
                            {ing.name}
                            {categoryOf(ing) === "packaging" && <span className="category-badge">Packaging</span>}
                          </div>
                          {ing.description && <div className="cell-subtitle">{ing.description}</div>}
                        </div>
                      </div>
                    </td>
                    <td className="mono cell-muted">
                      {ing.latestPricePerGram > 0
                        ? categoryOf(ing) === "packaging"
                          ? `$${ing.latestPricePerGram.toFixed(2)} / pc`
                          : `$${ing.latestPricePerGram.toFixed(6)} / g`
                        : "—"}
                    </td>
                    <td className="cell-muted">
                      {ing.lastUpdated ? new Date(ing.lastUpdated).toLocaleDateString() : "—"}
                    </td>
                    <td>
                      <div className="cell-actions">
                        <button className="icon-button" data-tour={rowIndex === 0 ? "row-log-purchase" : undefined} onClick={() => handleOpenPurchaseModal(ing)} title="Log New Purchase" aria-label={`Log purchase of ${ing.name}`}>
                          <LuPackagePlus />
                        </button>
                        <button className="icon-button" onClick={() => handleOpenModal("edit", ing)} title="Edit Ingredient" aria-label={`Edit ${ing.name}`}>
                          <LuPencil />
                        </button>
                        <button className="icon-button delete" onClick={() => handleDeleteIngredient(ing._id)} title="Delete Ingredient" aria-label={`Delete ${ing.name}`}>
                          <LuTrash2 />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* --- Create/Edit Ingredient Modal --- */}
      {(modalState.mode === "create" || modalState.mode === "edit") && (
        <div className="modal-overlay">
          <div className="modal-content">
            <button className="modal-close-button" onClick={handleCloseModals} aria-label="Close">
              <LuX />
            </button>
            <h2>
              {modalState.mode === "edit"
                ? ingredientForm.category === "packaging" ? "Edit Packaging" : "Edit Ingredient"
                : ingredientForm.category === "packaging" ? "Add New Packaging" : "Add New Ingredient"}
            </h2>
            <form onSubmit={handleIngredientSubmit}>
              {error && (
                <div className="error-message form-feedback">{error}</div>
              )}
              <div className="form-group">
                <label htmlFor="category">Type</label>
                <select
                  id="category"
                  className="form-select"
                  value={ingredientForm.category}
                  onChange={(e) =>
                    setIngredientForm({
                      ...ingredientForm,
                      category: e.target.value as IngredientCategory,
                    })
                  }
                >
                  <option value="ingredient">Ingredient (priced per gram)</option>
                  <option value="packaging">Packaging (priced per piece)</option>
                </select>
              </div>
              <div className="form-group">
                <label htmlFor="name">Name</label>
                <input
                  id="name"
                  className="form-input"
                  type="text"
                  value={ingredientForm.name}
                  onChange={(e) =>
                    setIngredientForm({
                      ...ingredientForm,
                      name: e.target.value,
                    })
                  }
                  required
                />
              </div>
              <div className="form-group">
                <label htmlFor="description">Description (Optional)</label>
                <textarea
                  id="description"
                  className="form-textarea"
                  value={ingredientForm.description}
                  onChange={(e) =>
                    setIngredientForm({
                      ...ingredientForm,
                      description: e.target.value,
                    })
                  }
                />
              </div>
              <button type="submit" className="submit-button">
                <LuSave /> Save Changes
              </button>
            </form>
          </div>
        </div>
      )}
      {/* --- Log Purchase Modal --- */}
      <LogPurchaseModal
        isOpen={purchaseModal.isOpen}
        onClose={handleClosePurchaseModal}
        onSuccess={fetchIngredients} // The success callback refetches the ingredient list
        allIngredients={ingredients}
        initialIngredientId={purchaseModal.ingredientId}
      />
    </div>
  );
};

export default IngredientsPage;
