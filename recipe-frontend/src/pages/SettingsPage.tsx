import React, { useState, useEffect} from 'react';
import type { FormEvent } from 'react'
import * as api from '../api/apiService';
import './SettingsPage.css'; 
import { LuSave, LuPlus, LuTrash2, LuSettings, LuPercent, LuGraduationCap, LuPlay } from 'react-icons/lu';
import { useTutorial } from '../tutorial/TutorialContext';
import { withPricingDefaults, MAX_PROFIT_MARGIN } from '../utils/pricing';
import { clearValidUnitsCache } from '../services/validationService';
import { apiErrorMessage } from '../utils/utilities';

// Use a more convenient array format for state management in the UI
type ConversionRule = {
  unit: string;
  grams: number;
};

const SettingsPage: React.FC = () => {
  const [conversions, setConversions] = useState<ConversionRule[]>([]);
  const [defaultProfitMargin, setDefaultProfitMargin] = useState<string>('30');
  const [miscCostPercent, setMiscCostPercent] = useState<string>('30');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const { openTutorial } = useTutorial();

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        setIsLoading(true);
        const response = await api.getSettings();
        const settingsMap = response.data.customToGramConversions;
        
        // Convert the map from the API into an array 
        const settingsArray = Object.entries(settingsMap).map(([unit, grams]) => ({
          unit,
          grams,
        }));
        
        setConversions(settingsArray);
        const pricing = withPricingDefaults(response.data);
        setDefaultProfitMargin(String(pricing.defaultProfitMargin));
        setMiscCostPercent(String(pricing.miscCostPercent));
        setError(null);
      } catch (err) {
        setError("Failed to load settings.");
        console.error(err);
      } finally {
        setIsLoading(false);
      }
    };

    fetchSettings();
  }, []);

  const handleRuleChange = (index: number, field: 'unit' | 'grams', value: string) => {
    const updatedConversions = [...conversions];
    if (field === 'grams') {
      updatedConversions[index][field] = parseFloat(value) || 0;
    } else {
      updatedConversions[index][field] = value;
    }
    setConversions(updatedConversions);
  };

  const addConversionRule = () => {
    setConversions([...conversions, { unit: '', grams: 0 }]);
  };

  const removeConversionRule = (index: number) => {
    setConversions(conversions.filter((_, i) => i !== index));
  };

  const handleSaveChanges = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);

    // Convert the array of rules back into a map object for the API
    const conversionsMap: { [key: string]: number } = conversions.reduce((acc, rule) => {
      if (rule.unit.trim()) { // Only include rules with a unit name
        acc[rule.unit.trim().toLowerCase()] = rule.grams;
      }
      return acc;
    }, {} as { [key: string]: number });

    const margin = parseFloat(defaultProfitMargin);
    const misc = parseFloat(miscCostPercent);
    if (!isFinite(margin) || margin < 0 || margin > MAX_PROFIT_MARGIN) {
      setError(`Default profit margin must be between 0 and ${MAX_PROFIT_MARGIN}%.`);
      return;
    }
    if (!isFinite(misc) || misc < 0) {
      setError("Misc cost must be 0% or more.");
      return;
    }

    try {
      await api.updateSettings({
        customToGramConversions: conversionsMap,
        defaultProfitMargin: margin,
        miscCostPercent: misc,
      });
      clearValidUnitsCache();
      setSuccessMessage("Settings saved successfully!");
      setTimeout(() => setSuccessMessage(null), 3000);
    } catch (err) {
      setError(apiErrorMessage(err, "Failed to save settings. Please try again."));
      console.error(err);
    }
  };

  if (isLoading) return <div className="loading-spinner">Loading settings...</div>;

  return (
    <div className="page-container settings-page-container">
      <header className="page-header">
        <div>
          <h1>Settings</h1>
          <p className="page-subtitle">Pricing defaults and custom unit-to-gram conversions</p>
        </div>
      </header>

      <form className="settings-form" onSubmit={handleSaveChanges}>
      <section className="card card-padded settings-card">
        <h2 className="card-title"><LuPercent /> Pricing</h2>
        <p className="settings-description">
          Used in every recipe's price analysis. Misc cost covers overheads like gas, electricity and labour.
        </p>
        <div className="form-row" data-tour="pricing-settings">
          <div className="form-group">
            <label htmlFor="defaultProfitMargin">Default profit margin</label>
            <div className="input-with-suffix">
              <input
                id="defaultProfitMargin"
                type="number"
                min="0"
                max={MAX_PROFIT_MARGIN}
                step="0.5"
                className="form-input"
                value={defaultProfitMargin}
                onChange={(e) => setDefaultProfitMargin(e.target.value)}
                required
              />
              <span aria-hidden="true">%</span>
            </div>
            <p className="form-hint">Share of the selling price kept as profit. Each recipe's slider starts here.</p>
          </div>
          <div className="form-group">
            <label htmlFor="miscCostPercent">Misc cost</label>
            <div className="input-with-suffix">
              <input
                id="miscCostPercent"
                type="number"
                min="0"
                step="0.5"
                className="form-input"
                value={miscCostPercent}
                onChange={(e) => setMiscCostPercent(e.target.value)}
                required
              />
              <span aria-hidden="true">%</span>
            </div>
            <p className="form-hint">Added to every recipe as a % of its ingredient cost (packaging not included).</p>
          </div>
        </div>
      </section>

      <section className="card card-padded settings-card">
        <h2 className="card-title"><LuSettings /> Custom Conversions</h2>
        <p className="settings-description">
          Map custom units to their gram equivalent (e.g., "cup" of flour = 120g). These rules are used across all recipes for cost calculations.
        </p>

        <div className="settings-rules-list">
          {conversions.length === 0 && (
            <p className="settings-empty">No custom conversions yet. Add a rule to get started.</p>
          )}
          {conversions.map((rule, index) => (
            <div key={index} className="settings-rule-row">
              <input
                type="text"
                className="form-input" 
                placeholder="Unit name, e.g. cup"
                aria-label="Unit name"
                value={rule.unit}
                onChange={(e) => handleRuleChange(index, 'unit', e.target.value)}
                required
              />
              <span className="rule-equals" aria-hidden="true">=</span>
              <input
                type="number"
                step="0.01"
                className="form-input rule-grams" 
                placeholder="240"
                aria-label="Grams"
                value={rule.grams || ''}
                onChange={(e) => handleRuleChange(index, 'grams', e.target.value)}
                required
              />
              <span className="rule-unit" aria-hidden="true">g</span>
              <button
                type="button"
                className="icon-button delete"
                title="Remove rule"
                aria-label={`Remove ${rule.unit || 'rule'}`}
                onClick={() => removeConversionRule(index)}
              >
                <LuTrash2 />
              </button>
            </div>
          ))}
        </div>

        {error && <div className="error-message">{error}</div>}
        {successMessage && <div className="success-message">{successMessage}</div>}

        <div className="settings-actions">
          <button type="button" className="btn btn-ghost" onClick={addConversionRule}>
            <LuPlus /> Add Rule
          </button>
          <button type="submit" className="btn btn-primary">
            <LuSave /> Save Settings
          </button>
        </div>
      </section>
      </form>

      <section className="card card-padded settings-card tutorial-settings-card" data-tour="replay-tutorial">
        <h2 className="card-title"><LuGraduationCap /> Tutorial</h2>
        <div className="tutorial-settings-row">
          <p className="settings-description">
            A quick walkthrough of adding ingredients, logging purchases and creating recipes.
          </p>
          <button type="button" className="btn btn-soft" onClick={openTutorial}>
            <LuPlay /> Replay tutorial
          </button>
        </div>
      </section>
    </div>
  );
};

export default SettingsPage;