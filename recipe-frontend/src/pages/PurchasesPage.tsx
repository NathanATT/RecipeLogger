import React, { useState, useEffect } from 'react';
import * as api from '../api/apiService';
import type { PurchasesResponse } from '../types'; 
import type { PurchaseQueryParams , Ingredient } from '../types'; 
import LogPurchaseModal from '../components/LogPurchaseModal';
import { useDebounce } from '../hooks/useDebounce';
import './PurchasesPage.css';
import { LuArrowUpDown, LuArrowUp, LuArrowDown, LuPlus, LuSearch, LuCalendar, LuShoppingCart, LuChevronLeft, LuChevronRight } from 'react-icons/lu';
import { formatNumberWithCommas, localDayBoundary } from '../utils/utilities';


const PurchasesPage: React.FC = () => {
  const [data, setData] = useState<PurchasesResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  
  // A single state object to manage all query parameters
  const [queryParams, setQueryParams] = useState<PurchaseQueryParams>({
    page: 1,
    limit: 10,
    sortBy: 'purchaseDate',
    order: 'desc',
    search: '',
    startDate: '',
    endDate: ''
  });

  const [isPurchaseModalOpen, setIsPurchaseModalOpen] = useState(false);
  const [allIngredients, setAllIngredients] = useState<Ingredient[]>([]); // To populate the dropdown

  // Debounce the search term to avoid too many API calls
  // This will wait for 500ms after the user stops typing before making the API call
  const debouncedSearchTerm = useDebounce(queryParams.search, 500); 


    useEffect(() => {
    const loadInitialData = async () => {
      try {
        setIsLoading(true);
        // Fetch everything concurrently for better performance
        const [ingredientsRes] = await Promise.all([
          api.getIngredients(),
        ]);
        
        setAllIngredients(ingredientsRes.data);
        // Convert the Set to a sorted array for the dropdown

      } catch (err) {
        setError("Failed to load initial page data.");
        console.error(err);
      } finally {
        setIsLoading(false);
      }
    };
    
    loadInitialData();
  }, []);
  
  useEffect(() => {
    const fetchPurchases = async () => {
      setIsLoading(true);
      setError(null);
      try {
        // Build the params object to send, removing empty strings for cleanliness
        const paramsToSend: PurchaseQueryParams = {
          page: queryParams.page,
          limit: queryParams.limit,
          sortBy: queryParams.sortBy,
          order: queryParams.order,
          search: debouncedSearchTerm,
          // Send whole local days, so the "To" date includes purchases made that day.
          startDate: queryParams.startDate ? localDayBoundary(queryParams.startDate, 'start') : '',
          endDate: queryParams.endDate ? localDayBoundary(queryParams.endDate, 'end') : ''
        };
        
        // Clean up the object to not send empty parameters to the API
        Object.keys(paramsToSend).forEach(key => {
          const typedKey = key as keyof PurchaseQueryParams;
          if (paramsToSend[typedKey] === '' || paramsToSend[typedKey] === undefined) {
            delete paramsToSend[typedKey];
          }
        });
        
        const response = await api.getPurchases(paramsToSend);
        setData(response.data);
      } catch (err) {
        setError("Failed to load purchases. Please try again.");
        console.error(err);
      } finally {
        setIsLoading(false);
      }
    };

    const fetchAllIngredients = async () => {
      try {
        const response = await api.getIngredients();
        setAllIngredients(response.data);
      } catch (err) {
        console.error("Failed to load ingredient list for modal.", err);
      }
    };

    fetchPurchases();
    if (allIngredients.length === 0) {
      fetchAllIngredients();
    }
  }, [
    debouncedSearchTerm, 
    queryParams.page, 
    queryParams.sortBy, 
    queryParams.order, 
    queryParams.startDate, 
    queryParams.endDate,
    queryParams.limit,
    allIngredients.length
  ]);

  const handleOpenPurchaseModal = () => {
    setError(null);
    setIsPurchaseModalOpen(true);
  };


  
  const refetchPurchases = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const params: PurchaseQueryParams = {
        ...queryParams,
        search: debouncedSearchTerm || undefined,
        startDate: queryParams.startDate ? localDayBoundary(queryParams.startDate, 'start') : undefined,
        endDate: queryParams.endDate ? localDayBoundary(queryParams.endDate, 'end') : undefined,
      };
      const response = await api.getPurchases(params);
      setData(response.data);
    } catch (err) {
      setError("Failed to load purchases. Please try again.");
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleFilterChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setQueryParams(prev => ({ ...prev, [name]: value, page: 1 }));
  };
  
  const handleSort = (column: string) => {
    setQueryParams(prev => ({
      ...prev,
      sortBy: column,
      order: prev.sortBy === column && prev.order === 'asc' ? 'desc' : 'asc',
      page: 1, 
    }));
  };
  
  const renderSortIcon = (column: string) => {
    if (queryParams.sortBy !== column) {
      return <LuArrowUpDown className="sort-icon" />;
    }
    if (queryParams.order === 'asc') {
      return <LuArrowUp className="sort-icon active" />;
    }
    return <LuArrowDown className="sort-icon active" />;
  };

return (
    <div className="page-container purchases-page-container">
      <header className="page-header">
        <div>
          <h1>Purchases</h1>
          <p className="page-subtitle">Track ingredient purchases and price history</p>
        </div>
        <button className="btn btn-primary" data-tour="log-purchase" onClick={handleOpenPurchaseModal}>
          <LuPlus /> Log Purchase
        </button>
      </header>

      <div className="card filter-card">
        <div className="search-field">
          <LuSearch />
          <input 
            id="search"
            type="text" 
            name="search"
            placeholder="Filter by ingredient..." 
            aria-label="Filter by ingredient"
            className="form-input"
            value={queryParams.search}
            onChange={handleFilterChange}
          />
        </div>
        <label className="date-field">
          <LuCalendar />
          <span>From</span>
          <input 
            id="startDate"
            type="date"
            name="startDate"
            className="form-input"
            value={queryParams.startDate}
            onChange={handleFilterChange}
          />
        </label>
        <label className="date-field">
          <LuCalendar />
          <span>To</span>
          <input 
            id="endDate"
            type="date"
            name="endDate"
            className="form-input"
            value={queryParams.endDate}
            onChange={handleFilterChange}
          />
        </label>
      </div>

      <div className="table-card">
        <div className="table-scroll">
          <table className="data-table purchases-table">
            <thead>
              <tr>
                <th data-sortable="true" onClick={() => handleSort('ingredientId.name')}>
                  <span className="th-content">Ingredient {renderSortIcon('ingredientId.name')}</span>
                </th>
                <th data-sortable="true" onClick={() => handleSort('price')}>
                  <span className="th-content">Price {renderSortIcon('price')}</span>
                </th>
                <th>Quantity</th>
                <th data-sortable="true" onClick={() => handleSort('purchaseDate')}>
                  <span className="th-content">Date {renderSortIcon('purchaseDate')}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr className="state-row">
                  <td colSpan={4}><div className="loading-spinner inline">Loading purchases...</div></td>
                </tr>
              ) : error ? (
                <tr className="state-row">
                  <td colSpan={4}>{error}</td>
                </tr>
              ) : data?.purchases.length === 0 ? (
                <tr className="state-row">
                  <td colSpan={4}>No purchases found matching your criteria.</td>
                </tr>
              ) : (
                data?.purchases.map(p => (
                  <tr key={p._id}>
                    <td>
                      <div className="cell-with-icon">
                        <span className="icon-tile orange"><LuShoppingCart /></span>
                        <span className="cell-title">{p.ingredientId?.name ?? 'Deleted ingredient'}</span>
                      </div>
                    </td>
                    <td className="mono cell-muted">${formatNumberWithCommas(p.price.toFixed(2))}</td>
                    <td className="cell-muted">{p.quantityPurchased} {p.purchaseUnit}</td>
                    <td className="cell-muted">{new Date(p.purchaseDate).toLocaleDateString()}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
      
      {/* Pagination Controls */}
      {data && data.totalPages > 1 && (
        <nav className="pagination" aria-label="Pagination">
          <button 
            className="btn btn-ghost btn-sm"
            onClick={() => setQueryParams(p => ({...p, page: (p.page ?? 1) - 1}))} 
            disabled={data.currentPage === 1 || isLoading}
          >
            <LuChevronLeft /> Previous
          </button>
          <span>Page {data.currentPage} of {data.totalPages || 1}</span>
          <button 
            className="btn btn-ghost btn-sm"
            onClick={() => setQueryParams(p => ({...p, page: (p.page ?? 1) + 1}))} 
            disabled={data.currentPage === data.totalPages || isLoading}
          >
            Next <LuChevronRight />
          </button>
        </nav>
      )}
      {/* Log Purchase Modal */}
      <LogPurchaseModal
        isOpen={isPurchaseModalOpen}
        onClose={() => setIsPurchaseModalOpen(false)}
        onSuccess={refetchPurchases} // The success callback refetches the purchase list
        allIngredients={allIngredients}
        // No initialIngredientId is passed, so the dropdown will be enabled
      />
    </div>
  );
};
export default PurchasesPage;