import React from 'react';
import { BrowserRouter as Router, Routes, Route, NavLink, Link } from 'react-router-dom';
import { LuChefHat, LuLeaf, LuShoppingCart, LuSettings, LuUtensilsCrossed } from 'react-icons/lu';

import RecipesPage from './pages/RecipePage';
import IngredientsPage from './pages/IngredientsPage';
import SettingsPage from './pages/SettingsPage';
import RecipeDetailPage from './pages/RecipeDetailsPage';
import PurchasesPage from './pages/PurchasesPage';
import DemoBanner from './demo/DemoBanner';
import { isDemoMode } from './demo/demoAdapter';
import TutorialProvider from './tutorial/TutorialProvider';
import './App.css';
import './styles/forms.css';

const navItems = [
  { to: '/', label: 'Recipes', icon: LuChefHat, end: true },
  { to: '/ingredients', label: 'Ingredients', icon: LuLeaf, end: false },
  { to: '/purchases', label: 'Purchases', icon: LuShoppingCart, end: false },
  { to: '/settings', label: 'Settings', icon: LuSettings, end: false },
];

const App: React.FC = () => {
  return (
    <Router>
      <TutorialProvider>
        <div className="app-container">
          <header className="top-nav">
            <div className="top-nav-inner">
              <Link to="/" className="brand" aria-label="RecipeLogger home">
                <span className="brand-mark">
                  <LuUtensilsCrossed />
                </span>
                <span className="brand-name">
                  Recipe<span>Logger</span>
                </span>
              </Link>

              <nav aria-label="Main">
                <ul className="nav-links">
                  {navItems.map(({ to, label, icon: Icon, end }) => (
                    <li key={to}>
                      <NavLink to={to} end={end}>
                        <Icon className="nav-icon" />
                        <span>{label}</span>
                      </NavLink>
                    </li>
                  ))}
                </ul>
              </nav>

              <div className="nav-end">{isDemoMode && <DemoBanner />}</div>
            </div>
          </header>

          <main className="main-content">
            <Routes>
              <Route path="/" element={<RecipesPage />} />
              <Route path="/ingredients" element={<IngredientsPage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="/recipe/:id" element={<RecipeDetailPage />} />
              <Route path="/purchases" element={<PurchasesPage />} />
            </Routes>
          </main>
        </div>
      </TutorialProvider>
    </Router>
  );
};

export default App;
